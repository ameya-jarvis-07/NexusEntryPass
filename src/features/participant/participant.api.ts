import { callEdgeFunction } from '../../lib/api';
import type { ApiResponse, ParticipantType } from '../../types/database';

export interface VerifyRegistrationResponse {
  participant_type: ParticipantType;
  participant_id?: string;
  name?: string;
  college?: string;
  year?: string | null;
  branch?: string | null;
  message?: string;
  events?: Array<{
    registration_id: string;
    name: string;
    code: string;
    event_start?: string | null;
  }>;
  pass?: {
    visitor_pass_id: string;
    status: string;
    checked_in: boolean;
    checked_in_at: string | null;
    gate: string | null;
  } | null;
}

export async function verifyRegistration(
  registrationId: string,
  identifier: string
): Promise<ApiResponse<VerifyRegistrationResponse>> {
  return callEdgeFunction<VerifyRegistrationResponse>('verify-registration', {
    method: 'POST',
    body: {
      registration_id: registrationId.trim(),
      identifier: identifier.trim(),
    },
  });
}
