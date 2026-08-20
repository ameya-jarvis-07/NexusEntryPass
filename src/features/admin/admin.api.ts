import { callEdgeFunction } from '../../lib/api';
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

  return callEdgeFunction<AdminDashboardData>(`admin-stats${queryStr}`, {
    method: 'GET',
  });
}
