// Supabase Edge Function: sync-registration
// Synchronizes registration submissions from Google Forms / Google Apps Script into Supabase.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SyncPayload {
  name: string;
  email: string;
  phone?: string;
  college: string;
  year?: string;
  branch?: string;
  participant_type?: "INTERNAL" | "EXTERNAL";
  event_code: string;
  event_name?: string;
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

    // Verify webhook secret if configured
    const webhookSecret = Deno.env.get("GOOGLE_APPS_SCRIPT_SECRET");
    if (webhookSecret) {
      const providedSecret = req.headers.get("x-webhook-secret");
      if (providedSecret !== webhookSecret) {
        return new Response(
          JSON.stringify({
            success: false,
            error: { code: "UNAUTHORIZED", message: "Invalid webhook secret." },
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const payload: SyncPayload = await req.json();

    // 1. Validate required fields
    if (!payload.name || !payload.email || !payload.college || !payload.event_code) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "VALIDATION_FAILED", message: "Missing required registration fields." },
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const email = payload.email.trim().toLowerCase();
    const eventCode = payload.event_code.trim().toUpperCase();
    const participantType = payload.participant_type || 
      (payload.college.toLowerCase().includes("host") ? "INTERNAL" : "EXTERNAL");

    // 2. Find or create event
    let eventId: string;
    const { data: existingEvent, error: eventFetchErr } = await supabase
      .from("events")
      .select("id")
      .eq("code", eventCode)
      .single();

    if (eventFetchErr || !existingEvent) {
      // Create event if not found
      const { data: newEvent, error: eventInsertErr } = await supabase
        .from("events")
        .insert({
          name: payload.event_name || `${eventCode} Event`,
          code: eventCode,
          status: "ACTIVE",
        })
        .select("id")
        .single();

      if (eventInsertErr || !newEvent) {
        throw new Error(`Failed to create event: ${eventInsertErr?.message}`);
      }
      eventId = newEvent.id;
    } else {
      eventId = existingEvent.id;
    }

    // 3. Upsert participant
    let participantId: string;
    const { data: existingParticipant } = await supabase
      .from("participants")
      .select("id, participant_type")
      .ilike("email", email)
      .single();

    if (existingParticipant) {
      participantId = existingParticipant.id;
      // Update details if needed
      await supabase
        .from("participants")
        .update({
          name: payload.name.trim(),
          phone: payload.phone?.trim() || null,
          college: payload.college.trim(),
          year: payload.year?.trim() || null,
          branch: payload.branch?.trim() || null,
        })
        .eq("id", participantId);
    } else {
      const { data: newParticipant, error: partInsertErr } = await supabase
        .from("participants")
        .insert({
          name: payload.name.trim(),
          email: email,
          phone: payload.phone?.trim() || null,
          college: payload.college.trim(),
          year: payload.year?.trim() || null,
          branch: payload.branch?.trim() || null,
          participant_type: participantType,
        })
        .select("id")
        .single();

      if (partInsertErr || !newParticipant) {
        throw new Error(`Failed to create participant: ${partInsertErr?.message}`);
      }
      participantId = newParticipant.id;
    }

    // 4. Check existing registration for this participant and event
    const { data: existingReg } = await supabase
      .from("registrations")
      .select("registration_id, status")
      .eq("participant_id", participantId)
      .eq("event_id", eventId)
      .single();

    if (existingReg) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            registration_id: existingReg.registration_id,
            participant_id: participantId,
            event_code: eventCode,
            status: existingReg.status,
            message: "Existing registration updated.",
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Generate unique sequence-based Registration ID
    // Format: REG-26-{EVENT_CODE}-{SEQ}
    const currentYear = new Date().getFullYear().toString().slice(-2);
    const randomSuffix = Math.floor(100000 + Math.random() * 900000).toString();
    const registrationId = `REG-${currentYear}-${eventCode}-${randomSuffix}`;

    const { data: newReg, error: regInsertErr } = await supabase
      .from("registrations")
      .insert({
        registration_id: registrationId,
        participant_id: participantId,
        event_id: eventId,
        status: "CONFIRMED",
      })
      .select("registration_id, status")
      .single();

    if (regInsertErr || !newReg) {
      throw new Error(`Failed to create registration: ${regInsertErr?.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          registration_id: newReg.registration_id,
          participant_id: participantId,
          event_code: eventCode,
          status: newReg.status,
          message: "Registration created successfully.",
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
