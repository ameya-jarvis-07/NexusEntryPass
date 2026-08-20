import type { ScanResultType, ParticipantType } from '../../types/database';

export interface AdminSummary {
  total_registrations: number;
  external_participants: number;
  internal_participants: number;
  visitor_passes_generated: number;
  checked_in: number;
  remaining: number;
  invalid_scans: number;
  duplicate_scans: number;
}

export interface AdminCharts {
  checkins_over_time: Array<{
    time: string;
    count: number;
  }>;
  checkins_by_gate: Array<{
    gate: string;
    count: number;
  }>;
  registrations_by_event: Array<{
    event_name: string;
    event_code: string;
    count: number;
  }>;
  participants_by_college: Array<{
    college: string;
    total: number;
    external: number;
    internal: number;
  }>;
}

export interface RecentLogItem {
  id: string;
  gate: string;
  result: ScanResultType;
  scanned_at: string;
  visitor_pass_id: string;
  participant_name: string;
  participant_college: string;
  participant_type: ParticipantType | string;
  scanned_by: string;
}

export interface AdminDashboardData {
  summary: AdminSummary;
  charts: AdminCharts;
  recent_logs: RecentLogItem[];
}
