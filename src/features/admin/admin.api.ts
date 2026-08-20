import { callEdgeFunction } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import type { ApiResponse } from '../../types/database';
import type { AdminDashboardData } from './admin.types';

export interface AdminStatsFilters {
  event?: string;
  gate?: string;
  college?: string;
  participant_type?: string;
}

export async function fetchAdminStats(
  filters: AdminStatsFilters = {}
): Promise<ApiResponse<AdminDashboardData>> {
  // Construct query string
  const params = new URLSearchParams();
  if (filters.event) params.append('event', filters.event);
  if (filters.gate) params.append('gate', filters.gate);
  if (filters.college) params.append('college', filters.college);
  if (filters.participant_type) params.append('participant_type', filters.participant_type);

  const queryStr = params.toString() ? `?${params.toString()}` : '';

  // 1. Try Edge Function first
  const edgeRes = await callEdgeFunction<AdminDashboardData>(`admin-stats${queryStr}`, {
    method: 'GET',
  });

  if (edgeRes.success && edgeRes.data) {
    return edgeRes;
  }

  // 2. Direct Database Fallback
  try {
    const { count: totalRegs } = await supabase.from('registrations').select('*', { count: 'exact', head: true });
    const { count: extCount } = await supabase.from('participants').select('*', { count: 'exact', head: true }).eq('participant_type', 'EXTERNAL');
    const { count: intCount } = await supabase.from('participants').select('*', { count: 'exact', head: true }).eq('participant_type', 'INTERNAL');
    const { count: passesCount } = await supabase.from('visitor_passes').select('*', { count: 'exact', head: true });
    const { count: checkedInCount } = await supabase.from('visitor_passes').select('*', { count: 'exact', head: true }).eq('checked_in', true);
    const { count: invalidCount } = await supabase.from('entry_logs').select('*', { count: 'exact', head: true }).eq('result', 'INVALID_QR');
    const { count: dupCount } = await supabase.from('entry_logs').select('*', { count: 'exact', head: true }).eq('result', 'ALREADY_USED');

    const { data: eventsData } = await supabase.from('events').select('id, name, code, registrations(count)');
    interface EventWithCount {
      name: string;
      code: string;
      registrations?: Array<{ count: number }>;
    }
    const registrationsByEvent = (eventsData as unknown as EventWithCount[] || []).map((e) => ({
      event_name: e.name,
      event_code: e.code,
      count: e.registrations?.[0]?.count || 0,
    }));

    const { data: gateLogs } = await supabase.from('entry_logs').select('gate, result').eq('result', 'APPROVED');
    const gateMap: Record<string, number> = {};
    (gateLogs || []).forEach((log) => {
      const g = log.gate || 'Main Gate';
      gateMap[g] = (gateMap[g] || 0) + 1;
    });
    const checkinsByGate = Object.entries(gateMap).map(([gate, count]) => ({ gate, count }));

    const { data: approvedLogs } = await supabase.from('entry_logs').select('scanned_at').eq('result', 'APPROVED').order('scanned_at', { ascending: true });
    const timelineMap: Record<string, number> = {};
    (approvedLogs || []).forEach((log) => {
      const d = new Date(log.scanned_at);
      const h = `${d.getHours().toString().padStart(2, '0')}:00`;
      timelineMap[h] = (timelineMap[h] || 0) + 1;
    });
    const checkinsOverTime = Object.entries(timelineMap).map(([time, count]) => ({ time, count }));

    const { data: participants } = await supabase.from('participants').select('college, participant_type');
    const collegeMap: Record<string, { total: number; external: number; internal: number }> = {};
    (participants || []).forEach((p) => {
      const c = p.college || 'Unknown';
      if (!collegeMap[c]) collegeMap[c] = { total: 0, external: 0, internal: 0 };
      collegeMap[c].total += 1;
      if (p.participant_type === 'EXTERNAL') collegeMap[c].external += 1;
      else collegeMap[c].internal += 1;
    });
    const participantsByCollege = Object.entries(collegeMap)
      .map(([college, s]) => ({ college, ...s }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    const { data: rawLogs } = await supabase
      .from('entry_logs')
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
      .order('scanned_at', { ascending: false })
      .limit(50);

    interface RawLogItem {
      id: string;
      gate: string | null;
      result: string;
      scanned_at: string;
      visitor_passes?: {
        visitor_pass_id?: string;
        participants?: {
          name?: string;
          college?: string;
          participant_type?: string;
        };
      };
      volunteers?: {
        name?: string;
      };
    }

    const recentLogs = (rawLogs as unknown as RawLogItem[] || []).map((l) => ({
      id: l.id,
      gate: l.gate || 'Main Gate',
      result: l.result as any,
      scanned_at: l.scanned_at,
      visitor_pass_id: l.visitor_passes?.visitor_pass_id || 'N/A',
      participant_name: l.visitor_passes?.participants?.name || 'Unverified',
      participant_college: l.visitor_passes?.participants?.college || 'N/A',
      participant_type: l.visitor_passes?.participants?.participant_type || 'N/A',
      scanned_by: l.volunteers?.name || 'System Staff',
    }));

    return {
      success: true,
      data: {
        summary: {
          total_registrations: totalRegs || 0,
          external_participants: extCount || 0,
          internal_participants: intCount || 0,
          visitor_passes_generated: passesCount || 0,
          checked_in: checkedInCount || 0,
          remaining: Math.max(0, (passesCount || 0) - (checkedInCount || 0)),
          invalid_scans: invalidCount || 0,
          duplicate_scans: dupCount || 0,
        },
        charts: {
          checkins_over_time: checkinsOverTime,
          checkins_by_gate: checkinsByGate,
          registrations_by_event: registrationsByEvent,
          participants_by_college: participantsByCollege,
        },
        recent_logs: recentLogs,
      },
    };
  } catch (err: unknown) {
    const error = err as Error;
    return {
      success: false,
      error: { code: 'STATS_ERROR', message: error.message || 'Stats fetch failure.' },
    };
  }
}

