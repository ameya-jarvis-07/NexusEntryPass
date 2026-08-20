import type { ScanResultType } from '../../types/database';

export interface ValidateQRResponse {
  success: boolean;
  result: ScanResultType;
  code?: string;
  message?: string;
  data?: {
    visitor_pass_id?: string;
    name?: string;
    college?: string;
    year?: string | null;
    branch?: string | null;
    gate?: string | null;
    checked_in_at?: string | null;
    scanned_by?: string | null;
    previous_checked_in_at?: string | null;
    previous_gate?: string | null;
    previous_scanned_by?: string | null;
  };
  error?: {
    code: string;
    message: string;
  };
}
