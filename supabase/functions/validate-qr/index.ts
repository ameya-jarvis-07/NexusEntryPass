// Supabase Edge Function: validate-qr
// Authenticates volunteer, hashes opaque QR token, and executes atomic gate check-in RPC.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ValidateQRRequestBody {
  qr_token: string;
  gate?: string;
}

// SHA-256 hash helper
async function sha256Hash(text: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "METHOD_NOT_ALLOWED", message: "Only POST method is allowed." },
        }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          success: false,
          result: "UNAUTHORIZED",
          error: { code: "UNAUTHORIZED", message: "Authentication required for gate check-in." },
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Create client to verify volunteer JWT
    const supabaseAuthClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabaseAuthClient.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({
          success: false,
          result: "UNAUTHORIZED",
          error: { code: "INVALID_SESSION", message: "Volunteer session is invalid or expired." },
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload: ValidateQRRequestBody = await req.json();
    const rawQrToken = payload.qr_token?.trim();
    const gate = payload.gate?.trim() || "Main Gate";

    if (!rawQrToken || rawQrToken.length < 16) {
      return new Response(
        JSON.stringify({
          success: false,
          result: "INVALID_QR",
          error: { code: "MALFORMED_TOKEN", message: "Malformed or invalid QR token format." },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Hash the opaque token with SHA-256
    const tokenHash = await sha256Hash(rawQrToken);

    // Call authoritative atomic check-in RPC function using service role
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const { data: rpcResult, error: rpcErr } = await supabaseAdmin.rpc("checkin_visitor_pass", {
      p_qr_token_hash: tokenHash,
      p_volunteer_user_id: user.id,
      p_gate: gate,
    });

    if (rpcErr) {
      return new Response(
        JSON.stringify({
          success: false,
          result: "INVALID_QR",
          error: { code: "CHECKIN_FAILED", message: "Unable to process check-in." },
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify(rpcResult),
      {
        status: rpcResult.success ? 200 : (rpcResult.result === "UNAUTHORIZED" ? 403 : 200),
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const err = error as Error;
    return new Response(
      JSON.stringify({
        success: false,
        result: "INVALID_QR",
        error: { code: "SERVER_ERROR", message: err.message || "Internal server error during verification." },
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
