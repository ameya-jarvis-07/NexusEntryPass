-- ============================================================================
-- EventPass - Database Migration 001: Initial Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Sequences for human-readable IDs
CREATE SEQUENCE IF NOT EXISTS registration_seq START WITH 1000;
CREATE SEQUENCE IF NOT EXISTS visitor_pass_seq START WITH 1000;

-- ----------------------------------------------------------------------------
-- Table: participants
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    college TEXT NOT NULL,
    year TEXT,
    branch TEXT,
    participant_type TEXT NOT NULL CHECK (participant_type IN ('INTERNAL', 'EXTERNAL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique identifier lookup per email and participant type
CREATE UNIQUE INDEX IF NOT EXISTS idx_participants_email_lower ON public.participants (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_participants_type ON public.participants (participant_type);
CREATE INDEX IF NOT EXISTS idx_participants_phone ON public.participants (phone);

-- ----------------------------------------------------------------------------
-- Table: events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    registration_open TIMESTAMPTZ,
    registration_close TIMESTAMPTZ,
    event_start TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_code ON public.events (code);
CREATE INDEX IF NOT EXISTS idx_events_status ON public.events (status);

-- ----------------------------------------------------------------------------
-- Table: registrations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id TEXT UNIQUE NOT NULL,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED', 'PENDING')),
    registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_participant_event UNIQUE (participant_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_registrations_reg_id ON public.registrations (registration_id);
CREATE INDEX IF NOT EXISTS idx_registrations_participant_id ON public.registrations (participant_id);
CREATE INDEX IF NOT EXISTS idx_registrations_event_id ON public.registrations (event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON public.registrations (status);

-- ----------------------------------------------------------------------------
-- Table: visitor_passes
-- IMPORTANT: participant_id is UNIQUE -> Strict 1 Participant = 1 Pass guarantee
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visitor_passes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_pass_id TEXT UNIQUE NOT NULL,
    participant_id UUID UNIQUE NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    qr_token_hash TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED')),
    checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at TIMESTAMPTZ,
    checked_in_by UUID,
    gate TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_passes_qr_hash ON public.visitor_passes (qr_token_hash);
CREATE INDEX IF NOT EXISTS idx_visitor_passes_participant_id ON public.visitor_passes (participant_id);
CREATE INDEX IF NOT EXISTS idx_visitor_passes_pass_id ON public.visitor_passes (visitor_pass_id);
CREATE INDEX IF NOT EXISTS idx_visitor_passes_checked_in ON public.visitor_passes (checked_in);

-- ----------------------------------------------------------------------------
-- Table: volunteers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.volunteers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('ADMIN', 'VOLUNTEER')),
    gate TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_volunteers_user_id ON public.volunteers (user_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_role ON public.volunteers (role);
CREATE INDEX IF NOT EXISTS idx_volunteers_active ON public.volunteers (active);

-- Add foreign key constraint for visitor_passes checked_in_by -> volunteers(id)
ALTER TABLE public.visitor_passes
    ADD CONSTRAINT fk_visitor_passes_volunteer
    FOREIGN KEY (checked_in_by)
    REFERENCES public.volunteers(id)
    ON DELETE SET NULL;

-- ----------------------------------------------------------------------------
-- Table: entry_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entry_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_pass_id UUID REFERENCES public.visitor_passes(id) ON DELETE SET NULL,
    volunteer_id UUID REFERENCES public.volunteers(id) ON DELETE SET NULL,
    gate TEXT,
    result TEXT NOT NULL CHECK (result IN ('APPROVED', 'ALREADY_USED', 'INVALID_QR', 'PASS_REVOKED', 'UNAUTHORIZED')),
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_entry_logs_visitor_pass_id ON public.entry_logs (visitor_pass_id);
CREATE INDEX IF NOT EXISTS idx_entry_logs_volunteer_id ON public.entry_logs (volunteer_id);
CREATE INDEX IF NOT EXISTS idx_entry_logs_result ON public.entry_logs (result);
CREATE INDEX IF NOT EXISTS idx_entry_logs_scanned_at ON public.entry_logs (scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_entry_logs_gate ON public.entry_logs (gate);
