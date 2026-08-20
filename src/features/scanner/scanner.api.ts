import { callEdgeFunction } from '../../lib/api';
import type { ApiResponse } from '../../types/database';
import type { ValidateQRResponse } from './scanner.types';

export async function validateQR(
  qrToken: string,
  gate: string = 'Main Gate'
): Promise<ApiResponse<ValidateQRResponse>> {
  return callEdgeFunction<ValidateQRResponse>('validate-qr', {
    method: 'POST',
    body: {
      qr_token: qrToken.trim(),
      gate: gate.trim(),
    },
  });
}
