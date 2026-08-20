export type ParticipantType = 'INTERNAL' | 'EXTERNAL';
export type RegistrationStatus = 'CONFIRMED' | 'CANCELLED' | 'PENDING';
export type PassStatus = 'ACTIVE' | 'REVOKED';
export type VolunteerRole = 'ADMIN' | 'VOLUNTEER';
export type ScanResultType = 'APPROVED' | 'ALREADY_USED' | 'INVALID_QR' | 'PASS_REVOKED' | 'UNAUTHORIZED';

export interface Participant {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  college: string;
  year: string | null;
  branch: string | null;
  participant_type: ParticipantType;
  created_at: string;
}

export interface CollegeEvent {
  id: string;
  name: string;
  code: string;
  registration_open?: string | null;
  registration_close?: string | null;
  event_start?: string | null;
  status: 'ACTIVE' | 'CLOSED' | 'ARCHIVED';
  created_at: string;
}

export interface Registration {
  id: string;
  registration_id: string;
  participant_id: string;
  event_id: string;
  status: RegistrationStatus;
  registered_at: string;
  created_at: string;
  events?: CollegeEvent;
}

export interface VisitorPass {
  id: string;
  visitor_pass_id: string;
  participant_id: string;
  qr_token_hash: string;
  status: PassStatus;
  checked_in: boolean;
  checked_in_at: string | null;
  checked_in_by: string | null;
  gate: string | null;
  created_at: string;
}

export interface Volunteer {
  id: string;
  user_id: string;
  name: string;
  role: VolunteerRole;
  gate: string | null;
  active: boolean;
  created_at: string;
}

export interface EntryLog {
  id: string;
  visitor_pass_id: string | null;
  volunteer_id: string | null;
  gate: string | null;
  result: ScanResultType;
  scanned_at: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
