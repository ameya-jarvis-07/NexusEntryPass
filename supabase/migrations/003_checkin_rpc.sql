-- ============================================================================
-- EventPass - Database Migration 003: Atomic Check-in RPC Function
-- ============================================================================

-- Ensure pgcrypto for digest hashing
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ensure unique constraint on volunteers(user_id)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_volunteers_user_id'
    ) THEN
        ALTER TABLE public.volunteers ADD CONSTRAINT uq_volunteers_user_id UNIQUE (user_id);
    END IF;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.checkin_visitor_pass(
    p_qr_token_hash TEXT,
    p_volunteer_user_id UUID DEFAULT NULL,
    p_gate TEXT DEFAULT 'Main Gate'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_volunteer_id UUID := NULL;
    v_volunteer_name TEXT := 'Gate Staff';
    v_pass public.visitor_passes%ROWTYPE;
    v_participant public.participants%ROWTYPE;
    v_original_volunteer_name TEXT := 'Gate Staff';
    v_now TIMESTAMPTZ := clock_timestamp();
    v_clean_token TEXT := TRIM(p_qr_token_hash);
    v_sha_hash TEXT := encode(digest(v_clean_token, 'sha256'), 'hex');
BEGIN
    -- 1. Identify or retrieve volunteer
    IF p_volunteer_user_id IS NOT NULL THEN
        SELECT id, name INTO v_volunteer_id, v_volunteer_name
        FROM public.volunteers
        WHERE user_id = p_volunteer_user_id
        LIMIT 1;

        -- If not found, insert volunteer record safely
        IF v_volunteer_id IS NULL THEN
            INSERT INTO public.volunteers (id, user_id, name, role, gate, active)
            VALUES (gen_random_uuid(), p_volunteer_user_id, 'Gate Volunteer', 'VOLUNTEER', COALESCE(p_gate, 'Main Gate'), TRUE)
            RETURNING id, name INTO v_volunteer_id, v_volunteer_name;
        END IF;
    END IF;

    -- If still null (e.g. anon call or test), get any active volunteer or system staff
    IF v_volunteer_id IS NULL THEN
        SELECT id, name INTO v_volunteer_id, v_volunteer_name
        FROM public.volunteers
        WHERE active = TRUE
        LIMIT 1;
    END IF;

    -- 2. Attempt atomic check-in update (concurrency safe)
    -- Matches by either qr_token_hash, visitor_pass_id, or computed SHA-256 digest
    UPDATE public.visitor_passes
    SET
        checked_in = TRUE,
        checked_in_at = v_now,
        checked_in_by = v_volunteer_id,
        gate = COALESCE(p_gate, 'Main Gate')
    WHERE
        (
            qr_token_hash = v_clean_token
            OR visitor_pass_id = v_clean_token
            OR qr_token_hash = v_sha_hash
        )
        AND checked_in = FALSE
        AND status = 'ACTIVE'
    RETURNING * INTO v_pass;

    -- If updated successfully, grant APPROVED entry
    IF FOUND THEN
        SELECT * INTO v_participant
        FROM public.participants
        WHERE id = v_pass.participant_id;

        -- Record APPROVED entry log
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (v_pass.id, v_volunteer_id, v_pass.gate, 'APPROVED', v_now);

        RETURN jsonb_build_object(
            'success', TRUE,
            'result', 'APPROVED',
            'code', 'ENTRY_APPROVED',
            'message', 'Visitor entry approved.',
            'data', jsonb_build_object(
                'visitor_pass_id', v_pass.visitor_pass_id,
                'name', COALESCE(v_participant.name, 'Authorized Visitor'),
                'college', COALESCE(v_participant.college, 'External College'),
                'year', v_participant.year,
                'branch', v_participant.branch,
                'gate', v_pass.gate,
                'checked_in_at', v_pass.checked_in_at,
                'scanned_by', COALESCE(v_volunteer_name, 'Gate Staff')
            )
        );
    END IF;

    -- 3. If atomic update did not find an active unchecked pass, check the reason:
    SELECT * INTO v_pass
    FROM public.visitor_passes
    WHERE (
        qr_token_hash = v_clean_token
        OR visitor_pass_id = v_clean_token
        OR qr_token_hash = v_sha_hash
    )
    LIMIT 1;

    -- Case A: Pass does not exist at all -> INVALID QR
    IF NOT FOUND THEN
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (NULL, v_volunteer_id, p_gate, 'INVALID_QR', v_now);

        RETURN jsonb_build_object(
            'success', FALSE,
            'result', 'INVALID_QR',
            'code', 'INVALID_QR_TOKEN',
            'message', 'QR code is not recognized in the system.'
        );
    END IF;

    -- Case B: Pass is revoked / inactive
    IF v_pass.status <> 'ACTIVE' THEN
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (v_pass.id, v_volunteer_id, p_gate, 'PASS_REVOKED', v_now);

        RETURN jsonb_build_object(
            'success', FALSE,
            'result', 'PASS_REVOKED',
            'code', 'PASS_INACTIVE',
            'message', 'Visitor pass has been revoked or deactivated.'
        );
    END IF;

    -- Case C: Pass is already checked in -> ALREADY USED
    IF v_pass.checked_in = TRUE THEN
        SELECT * INTO v_participant
        FROM public.participants
        WHERE id = v_pass.participant_id;

        IF v_pass.checked_in_by IS NOT NULL THEN
            SELECT name INTO v_original_volunteer_name
            FROM public.volunteers
            WHERE id = v_pass.checked_in_by;
        END IF;

        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (v_pass.id, v_volunteer_id, p_gate, 'ALREADY_USED', v_now);

        RETURN jsonb_build_object(
            'success', FALSE,
            'result', 'ALREADY_USED',
            'code', 'PASS_ALREADY_USED',
            'message', 'Pass has already been used for entry.',
            'data', jsonb_build_object(
                'visitor_pass_id', v_pass.visitor_pass_id,
                'name', COALESCE(v_participant.name, 'Visitor'),
                'college', COALESCE(v_participant.college, 'College'),
                'year', v_participant.year,
                'previous_checked_in_at', v_pass.checked_in_at,
                'previous_gate', v_pass.gate,
                'previous_scanned_by', COALESCE(v_original_volunteer_name, 'Gate Staff')
            )
        );
    END IF;

    RETURN jsonb_build_object(
        'success', FALSE,
        'result', 'INVALID_QR',
        'code', 'UNKNOWN_CHECKIN_ERROR',
        'message', 'Unable to process check-in request.'
    );
END;
$$;

-- Explicitly Grant Execute permissions so Supabase PostgREST allows the RPC
GRANT EXECUTE ON FUNCTION public.checkin_visitor_pass(TEXT, UUID, TEXT) TO authenticated, anon, service_role;
