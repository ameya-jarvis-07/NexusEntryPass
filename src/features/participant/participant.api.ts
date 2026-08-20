import { callEdgeFunction } from '../../lib/api';
import { supabase } from '../../lib/supabase';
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
  const regId = registrationId.trim().toUpperCase();
  const ident = identifier.trim().toLowerCase();

  // 1. Try Edge Function first
  const edgeRes = await callEdgeFunction<VerifyRegistrationResponse>('verify-registration', {
    method: 'POST',
    body: {
      registration_id: regId,
      identifier: ident,
    },
  });

  if (edgeRes.success && edgeRes.data) {
    return edgeRes;
  }

  // 2. Direct Database Fallback
  try {
    const { data: reg, error: regErr } = await supabase
      .from('registrations')
      .select('id, registration_id, status, participant_id, event_id')
      .eq('registration_id', regId)
      .single();

    if (regErr || !reg) {
      return {
        success: false,
        error: {
          code: 'REGISTRATION_NOT_FOUND',
          message: 'Registration ID not found. If you recently registered via Google Forms, synchronization may take a few moments. Please try again shortly.',
        },
      };
    }

    if (reg.status !== 'CONFIRMED') {
      return {
        success: false,
        error: {
          code: 'REGISTRATION_INACTIVE',
          message: `This registration is currently ${reg.status}. Please contact event organizers.`,
        },
      };
    }

    const { data: participant, error: partErr } = await supabase
      .from('participants')
      .select('id, name, email, phone, college, year, branch, participant_type')
      .eq('id', reg.participant_id)
      .single();

    if (partErr || !participant) {
      return {
        success: false,
        error: { code: 'PARTICIPANT_NOT_FOUND', message: 'Participant record could not be found.' },
      };
    }

    const emailMatch = participant.email?.toLowerCase() === ident;
    const phoneMatch = participant.phone && participant.phone.replace(/\D/g, '') === ident.replace(/\D/g, '');

    if (!emailMatch && !phoneMatch) {
      return {
        success: false,
        error: {
          code: 'IDENTIFIER_MISMATCH',
          message: 'The provided Email/Phone does not match the registration record.',
        },
      };
    }

    if (participant.participant_type === 'INTERNAL') {
      return {
        success: true,
        data: {
          participant_type: 'INTERNAL',
          name: participant.name,
          college: participant.college,
          message: 'Internal participant — visitor pass not required. Please present your college ID at the entry gate.',
        },
      };
    }

    // Fetch registered events
    const { data: allRegs } = await supabase
      .from('registrations')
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
      .eq('participant_id', participant.id)
      .eq('status', 'CONFIRMED');

    interface RegEventItem {
      registration_id: string;
      events?: {
        name?: string;
        code?: string;
        event_start?: string | null;
      };
    }

    const eventsList = (allRegs as unknown as RegEventItem[] || []).map((r) => ({
      registration_id: r.registration_id,
      name: r.events?.name || 'College Event',
      code: r.events?.code || 'EVT',
      event_start: r.events?.event_start || null,
    }));

    // Check pass
    const { data: pass } = await supabase
      .from('visitor_passes')
      .select('id, visitor_pass_id, status, checked_in, checked_in_at, gate')
      .eq('participant_id', participant.id)
      .single();

    return {
      success: true,
      data: {
        participant_type: 'EXTERNAL',
        participant_id: participant.id,
        name: participant.name,
        college: participant.college,
        year: participant.year,
        branch: participant.branch,
        events: eventsList,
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
    };
  } catch (dbErr: unknown) {
    const error = dbErr as Error;
    return {
      success: false,
      error: {
        code: 'DATABASE_ERROR',
        message: error.message || 'Database lookup failure.',
      },
    };
  }
}

