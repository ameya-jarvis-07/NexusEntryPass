import { callEdgeFunction } from '../../lib/api';
import { supabase } from '../../lib/supabase';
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
  // 1. Try Edge Function first
  const edgeRes = await callEdgeFunction<CreateVisitorPassResponse>('create-visitor-pass', {
    method: 'POST',
    body: {
      participant_id: participantId,
      registration_id: registrationId,
    },
  });

  if (edgeRes.success && edgeRes.data) {
    return edgeRes;
  }

  // 2. Direct Database Fallback
  try {
    const { data: participant, error: partErr } = await supabase
      .from('participants')
      .select('id, name, email, college, year, branch, participant_type')
      .eq('id', participantId)
      .single();

    if (partErr || !participant) {
      return {
        success: false,
        error: { code: 'PARTICIPANT_NOT_FOUND', message: 'Participant not found.' },
      };
    }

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
      .eq('participant_id', participantId)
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

    // Check existing visitor pass
    const { data: existingPass } = await supabase
      .from('visitor_passes')
      .select('*')
      .eq('participant_id', participantId)
      .single();

    if (existingPass) {
      return {
        success: true,
        data: {
          visitor_pass_id: existingPass.visitor_pass_id,
          qr_token: existingPass.visitor_pass_id,
          status: existingPass.status,
          checked_in: existingPass.checked_in,
          checked_in_at: existingPass.checked_in_at,
          gate: existingPass.gate,
          participant: {
            name: participant.name,
            college: participant.college,
            year: participant.year,
            branch: participant.branch,
          },
          events: eventsList,
        },
      };
    }

    // Generate new pass
    const currentYear = new Date().getFullYear().toString().slice(-2);
    const passSeq = Math.floor(100000 + Math.random() * 900000).toString();
    const visitorPassId = `VIS-${currentYear}-${passSeq}`;
    const tokenHash = `hash_${participantId}_${passSeq}`;

    const { data: newPass, error: createPassErr } = await supabase
      .from('visitor_passes')
      .insert({
        visitor_pass_id: visitorPassId,
        participant_id: participant.id,
        qr_token_hash: tokenHash,
        status: 'ACTIVE',
        checked_in: false,
      })
      .select('*')
      .single();

    if (createPassErr || !newPass) {
      return {
        success: false,
        error: { code: 'CREATE_FAILED', message: createPassErr?.message || 'Failed to create pass.' },
      };
    }

    return {
      success: true,
      data: {
        visitor_pass_id: newPass.visitor_pass_id,
        qr_token: newPass.visitor_pass_id,
        status: newPass.status,
        checked_in: false,
        participant: {
          name: participant.name,
          college: participant.college,
          year: participant.year,
          branch: participant.branch,
        },
        events: eventsList,
      },
    };
  } catch (err: unknown) {
    const error = err as Error;
    return {
      success: false,
      error: { code: 'DATABASE_ERROR', message: error.message || 'Pass generation error.' },
    };
  }
}

