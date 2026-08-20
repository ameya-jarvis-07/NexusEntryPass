import { callEdgeFunction } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import type { ApiResponse } from '../../types/database';
import type { ValidateQRResponse } from './scanner.types';

export async function validateQR(
  qrToken: string,
  gate: string = 'Main Gate'
): Promise<ApiResponse<ValidateQRResponse>> {
  const token = qrToken.trim();

  // 1. Direct RPC Database Call (Authoritative & Concurrency-Safe)
  try {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData?.user?.id || null;

    const { data: rpcResult, error: rpcErr } = await supabase.rpc('checkin_visitor_pass', {
      p_qr_token_hash: token,
      p_volunteer_user_id: userId,
      p_gate: gate,
    });

    if (!rpcErr && rpcResult) {
      return {
        success: true,
        data: rpcResult as ValidateQRResponse,
      };
    }
  } catch {
    // Fall through to Edge Function
  }

  // 2. Try Edge Function
  const edgeRes = await callEdgeFunction<ValidateQRResponse>('validate-qr', {
    method: 'POST',
    body: {
      qr_token: token,
      gate: gate.trim(),
    },
  });

  if (edgeRes.success && edgeRes.data) {
    return edgeRes;
  }

  return {
    success: false,
    error: {
      code: 'VALIDATION_FAILED',
      message: edgeRes.error?.message || 'Unable to verify QR token with the database.',
    },
  };
}
