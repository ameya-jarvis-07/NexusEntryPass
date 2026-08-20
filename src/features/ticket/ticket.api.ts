import { callEdgeFunction } from '../../lib/api';
import type { ApiResponse } from '../../types/database';

export interface CreateVisitorPassResponse {
  visitor_pass_id: string;
  qr_token: string | null;
  status: string;
  checked_in: boolean;
  checked_in_at?: string | null;
  gate?: string | null;
  participant: {
    name: string;
    college: string;
    year?: string | null;
    branch?: string | null;
  };
  events: Array<{
    registration_id: string;
    name: string;
    code: string;
    event_start?: string | null;
  }>;
  message?: string;
}

export async function createVisitorPass(
  participantId: string,
  registrationId: string
): Promise<ApiResponse<CreateVisitorPassResponse>> {
  return callEdgeFunction<CreateVisitorPassResponse>('create-visitor-pass', {
    method: 'POST',
    body: {
      participant_id: participantId,
      registration_id: registrationId,
    },
  });
}
