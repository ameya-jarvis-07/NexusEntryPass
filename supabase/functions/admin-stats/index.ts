// Supabase Edge Function: admin-stats
// Provides aggregated real-time security, pass generation, and entry gate metrics for Admin Dashboard.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Admin authorization required." },
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1. Verify caller is an active ADMIN
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await authClient.auth.getUser();

    if (authErr || !user) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "INVALID_SESSION", message: "Invalid admin session." },
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: volunteer, error: volErr } = await supabaseAdmin
      .from("volunteers")
      .select("role, active")
      .eq("user_id", user.id)
      .single();

    if (volErr || !volunteer || !volunteer.active || volunteer.role !== "ADMIN") {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "FORBIDDEN", message: "Only administrators can access dashboard analytics." },
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse filters from URL
    const url = new URL(req.url);
    const filterEvent = url.searchParams.get("event");
    const filterGate = url.searchParams.get("gate");
    const filterCollege = url.searchParams.get("college");
    const filterType = url.searchParams.get("participant_type");

    // 2. Query High-Level KPI Summary
    const { count: totalRegistrations } = await supabaseAdmin
      .from("registrations")
      .select("*", { count: "exact", head: true });

    const { count: externalParticipants } = await supabaseAdmin
      .from("participants")
      .select("*", { count: "exact", head: true })
      .eq("participant_type", "EXTERNAL");

    const { count: internalParticipants } = await supabaseAdmin
      .from("participants")
      .select("*", { count: "exact", head: true })
      .eq("participant_type", "INTERNAL");

    const { count: passesGenerated } = await supabaseAdmin
      .from("visitor_passes")
      .select("*", { count: "exact", head: true });

    const { count: checkedInCount } = await supabaseAdmin
      .from("visitor_passes")
      .select("*", { count: "exact", head: true })
      .eq("checked_in", true);

    const remainingPasses = Math.max(0, (passesGenerated || 0) - (checkedInCount || 0));

    const { count: invalidScans } = await supabaseAdmin
      .from("entry_logs")
      .select("*", { count: "exact", head: true })
      .eq("result", "INVALID_QR");

    const { count: duplicateScans } = await supabaseAdmin
      .from("entry_logs")
      .select("*", { count: "exact", head: true })
      .eq("result", "ALREADY_USED");

    // 3. Query Registrations by Event
    const { data: eventsData } = await supabaseAdmin
      .from("events")
      .select(`
        id,
        name,
        code,
        registrations (count)
      `);

    const registrationsByEvent = (eventsData || []).map((e: any) => ({
      event_name: e.name,
      event_code: e.code,
      count: e.registrations?.[0]?.count || 0,
    }));

    // 4. Query Check-ins by Gate
    const { data: gateLogs } = await supabaseAdmin
      .from("entry_logs")
      .select("gate, result")
      .eq("result", "APPROVED");

    const gateDistributionMap: Record<string, number> = {};
    (gateLogs || []).forEach((log: any) => {
      const g = log.gate || "Main Gate";
      gateDistributionMap[g] = (gateDistributionMap[g] || 0) + 1;
    });

    const checkinsByGate = Object.entries(gateDistributionMap).map(([gate, count]) => ({
      gate,
      count,
    }));

    // 5. Query Participants by College
    const { data: collegeParticipants } = await supabaseAdmin
      .from("participants")
      .select("college, participant_type");

    const collegeMap: Record<string, { total: number; external: number; internal: number }> = {};
    (collegeParticipants || []).forEach((p: any) => {
      const c = p.college || "Unknown College";
      if (!collegeMap[c]) collegeMap[c] = { total: 0, external: 0, internal: 0 };
      collegeMap[c].total += 1;
      if (p.participant_type === "EXTERNAL") collegeMap[c].external += 1;
      else collegeMap[c].internal += 1;
    });

    const participantsByCollege = Object.entries(collegeMap)
      .map(([college, stats]) => ({
        college,
        ...stats,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    // 6. Query Check-ins over time (grouped in hourly buckets)
    const { data: approvedLogs } = await supabaseAdmin
      .from("entry_logs")
      .select("scanned_at")
      .eq("result", "APPROVED")
      .order("scanned_at", { ascending: true });

    const timelineMap: Record<string, number> = {};
    (approvedLogs || []).forEach((log: any) => {
      const date = new Date(log.scanned_at);
      const hourKey = `${date.getHours().toString().padStart(2, "0")}:00`;
      timelineMap[hourKey] = (timelineMap[hourKey] || 0) + 1;
    });

    const checkinsOverTime = Object.entries(timelineMap).map(([time, count]) => ({
      time,
      count,
    }));

    // 7. Query Recent Audit Logs (Filtered)
    let logsQuery = supabaseAdmin
      .from("entry_logs")
      .select(`
        id,
        gate,
        result,
        scanned_at,
        visitor_passes (
          visitor_pass_id,
          participants (
            name,
            college,
            year,
            participant_type
          )
        ),
        volunteers (
          name,
          role
        )
      `)
      .order("scanned_at", { ascending: false })
      .limit(50);

    if (filterGate) {
      logsQuery = logsQuery.eq("gate", filterGate);
    }

    const { data: rawLogs } = await logsQuery;

    const recentLogs = (rawLogs || []).map((l: any) => ({
      id: l.id,
      gate: l.gate || "Main Gate",
      result: l.result,
      scanned_at: l.scanned_at,
      visitor_pass_id: l.visitor_passes?.visitor_pass_id || "N/A",
      participant_name: l.visitor_passes?.participants?.name || "Unverified",
      participant_college: l.visitor_passes?.participants?.college || "N/A",
      participant_type: l.visitor_passes?.participants?.participant_type || "N/A",
      scanned_by: l.volunteers?.name || "System",
    })).filter((l: any) => {
      if (filterCollege && !l.participant_college.toLowerCase().includes(filterCollege.toLowerCase())) {
        return false;
      }
      if (filterType && l.participant_type !== filterType) {
        return false;
      }
      return true;
    });

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          summary: {
            total_registrations: totalRegistrations || 0,
            external_participants: externalParticipants || 0,
            internal_participants: internalParticipants || 0,
            visitor_passes_generated: passesGenerated || 0,
            checked_in: checkedInCount || 0,
            remaining: remainingPasses,
            invalid_scans: invalidScans || 0,
            duplicate_scans: duplicateScans || 0,
          },
          charts: {
            checkins_over_time: checkinsOverTime,
            checkins_by_gate: checkinsByGate,
            registrations_by_event: registrationsByEvent,
            participants_by_college: participantsByCollege,
          },
          recent_logs: recentLogs,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const err = error as Error;
    return new Response(
      JSON.stringify({
        success: false,
        error: { code: "SERVER_ERROR", message: err.message || "Internal server error." },
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
