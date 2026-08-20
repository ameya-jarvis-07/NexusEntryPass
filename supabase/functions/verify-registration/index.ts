// Supabase Edge Function: verify-registration
// Verifies external participant registration and returns authorized details or internal notice.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface VerifyPayload {
  registration_id: string;
  identifier: string; // Email or Phone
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

    const payload: VerifyPayload = await req.json();
    const regId = payload.registration_id?.trim().toUpperCase();
    const identifier = payload.identifier?.trim().toLowerCase();

    if (!regId || !identifier) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "INVALID_INPUT", message: "Please provide both Registration ID and Email/Phone." },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Look up registration by registration_id
    const { data: reg, error: regErr } = await supabase
      .from("registrations")
      .select("id, registration_id, status, participant_id, event_id")
      .eq("registration_id", regId)
      .single();

    if (regErr || !reg) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "REGISTRATION_NOT_FOUND",
            message: "Registration ID not found. If you recently registered via Google Forms, synchronization may take a few moments. Please try again shortly.",
          },
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (reg.status !== "CONFIRMED") {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "REGISTRATION_INACTIVE",
            message: `This registration is currently ${reg.status}. Please contact event organizers.`,
          },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Fetch participant
    const { data: participant, error: partErr } = await supabase
      .from("participants")
      .select("id, name, email, phone, college, year, branch, participant_type")
      .eq("id", reg.participant_id)
      .single();

    if (partErr || !participant) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "PARTICIPANT_NOT_FOUND", message: "Participant record could not be found." },
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Verify identifier (email or phone)
    const emailMatch = participant.email.toLowerCase() === identifier;
    const phoneMatch = participant.phone && participant.phone.replace(/\D/g, "") === identifier.replace(/\D/g, "");

    if (!emailMatch && !phoneMatch) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "IDENTIFIER_MISMATCH",
            message: "The provided Email/Phone does not match the registration record.",
          },
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Check participant type: INTERNAL vs EXTERNAL
    if (participant.participant_type === "INTERNAL") {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            participant_type: "INTERNAL",
            name: participant.name,
            college: participant.college,
            message: "Internal participant — visitor pass not required. Please present your college ID at the entry gate.",
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. For EXTERNAL participant: fetch all registered events
    const { data: allRegs } = await supabase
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
      .eq("participant_id", participant.id)
      .eq("status", "CONFIRMED");

    const events = (allRegs || []).map((r: any) => ({
      registration_id: r.registration_id,
      name: r.events?.name || "College Event",
      code: r.events?.code || "EVT",
      event_start: r.events?.event_start || null,
    }));

    // 6. Check if visitor pass already exists
    const { data: pass } = await supabase
      .from("visitor_passes")
      .select("id, visitor_pass_id, status, checked_in, checked_in_at, gate")
      .eq("participant_id", participant.id)
      .single();

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          participant_type: "EXTERNAL",
          participant_id: participant.id,
          name: participant.name,
          college: participant.college,
          year: participant.year,
          branch: participant.branch,
          events: events,
          pass: pass
            ? {
                visitor_pass_id: pass.visitor_pass_id,
                status: pass.status,
                checked_in: pass.checked_in,
                checked_in_at: pass.checked_in_at,
                gate: pass.gate,
              }
            : null,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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
