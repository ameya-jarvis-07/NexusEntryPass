// Supabase Edge Function: create-visitor-pass
// Issues exactly ONE cryptographically secure visitor pass per external participant.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CreatePassPayload {
  participant_id: string;
  registration_id: string;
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

    const payload: CreatePassPayload = await req.json();
    const { participant_id, registration_id } = payload;

    if (!participant_id || !registration_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "INVALID_INPUT", message: "Missing participant or registration identifier." },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Verify participant exists and is EXTERNAL
    const { data: participant, error: partErr } = await supabase
      .from("participants")
      .select("id, name, email, college, year, branch, participant_type")
      .eq("id", participant_id)
      .single();

    if (partErr || !participant) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "PARTICIPANT_NOT_FOUND", message: "Participant not found." },
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (participant.participant_type === "INTERNAL") {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_PARTICIPANT",
            message: "Internal participants do not require a visitor pass. Use your college ID card.",
          },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Verify that at least one valid registration exists for this participant
    const { data: registrations, error: regErr } = await supabase
      .from("registrations")
      .select(`
        registration_id,
        status,
        events (
          id,
          name,
          code,
          event_start
        )
      `)
      .eq("participant_id", participant_id)
      .eq("status", "CONFIRMED");

    if (regErr || !registrations || registrations.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "NO_ACTIVE_REGISTRATION",
            message: "A visitor pass requires at least one active, confirmed event registration.",
          },
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const eventsList = registrations.map((r: any) => ({
      registration_id: r.registration_id,
      name: r.events?.name || "College Event",
      code: r.events?.code || "EVT",
      event_start: r.events?.event_start || null,
    }));

    // 3. Generate a 256-bit cryptographically secure opaque token (never contains PII)
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    const randomHex = Array.from(randomBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    const opaqueToken = `ep_${participant_id.substring(0, 8)}_${randomHex}`;
    const tokenHash = await sha256Hash(opaqueToken);

    // 4. Query existing visitor pass (Strict 1 Participant = 1 Pass)
    const { data: existingPass } = await supabase
      .from("visitor_passes")
      .select("*")
      .eq("participant_id", participant_id)
      .single();

    if (existingPass) {
      // If already checked in, do not re-enable/reset hash, return existing status
      if (existingPass.checked_in) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              visitor_pass_id: existingPass.visitor_pass_id,
              qr_token: null, // Token not returned if already checked in
              status: existingPass.status,
              checked_in: true,
              checked_in_at: existingPass.checked_in_at,
              gate: existingPass.gate,
              participant: {
                name: participant.name,
                college: participant.college,
                year: participant.year,
                branch: participant.branch,
              },
              events: eventsList,
              message: "Visitor pass was already generated and checked in at the gate.",
            },
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update with new secure token hash so participant can access active pass
      await supabase
        .from("visitor_passes")
        .update({
          qr_token_hash: tokenHash,
        })
        .eq("id", existingPass.id);

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            visitor_pass_id: existingPass.visitor_pass_id,
            qr_token: opaqueToken,
            status: existingPass.status,
            checked_in: false,
            participant: {
              name: participant.name,
              college: participant.college,
              year: participant.year,
              branch: participant.branch,
            },
            events: eventsList,
            message: "Existing visitor pass retrieved successfully.",
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Create new visitor pass with human-readable ID: VIS-{YY}-{SEQ}
    const currentYear = new Date().getFullYear().toString().slice(-2);
    const passSeq = Math.floor(100000 + Math.random() * 900000).toString();
    const visitorPassId = `VIS-${currentYear}-${passSeq}`;

    const { data: newPass, error: createPassErr } = await supabase
      .from("visitor_passes")
      .insert({
        visitor_pass_id: visitorPassId,
        participant_id: participant.id,
        qr_token_hash: tokenHash,
        status: "ACTIVE",
        checked_in: false,
      })
      .select("*")
      .single();

    if (createPassErr || !newPass) {
      throw new Error(`Failed to generate visitor pass: ${createPassErr?.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          visitor_pass_id: newPass.visitor_pass_id,
          qr_token: opaqueToken,
          status: newPass.status,
          checked_in: false,
          participant: {
            name: participant.name,
            college: participant.college,
            year: participant.year,
            branch: participant.branch,
          },
          events: eventsList,
          message: "Visitor pass generated successfully.",
        },
      }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const err = error as Error;
    return new Response(
      JSON.stringify({
        success: false,
        error: { code: "SERVER_ERROR", message: err.message || "Internal server error" },
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
