-- ============================================================================
-- EventPass - Database Migration 003: Atomic Check-in RPC Function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.checkin_visitor_pass(
    p_qr_token_hash TEXT,
    p_volunteer_user_id UUID,
    p_gate TEXT DEFAULT 'Main Gate'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_volunteer public.volunteers%ROWTYPE;
    v_pass public.visitor_passes%ROWTYPE;
    v_participant public.participants%ROWTYPE;
    v_original_volunteer_name TEXT := 'Unknown';
    v_now TIMESTAMPTZ := clock_timestamp();
BEGIN
    -- 1. Validate volunteer authorization
    SELECT * INTO v_volunteer
    FROM public.volunteers
    WHERE user_id = p_volunteer_user_id
      AND active = TRUE
    LIMIT 1;

    IF NOT FOUND THEN
        -- Unauthorized scan attempt
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (NULL, NULL, p_gate, 'UNAUTHORIZED', v_now);

        RETURN jsonb_build_object(
            'success', FALSE,
            'result', 'UNAUTHORIZED',
            'code', 'UNAUTHORIZED_VOLUNTEER',
            'message', 'Volunteer is not authorized or active.'
        );
    END IF;

    -- 2. Attempt atomic check-in update (concurrency safe)
    -- Under high concurrency, only ONE transaction can successfully update checked_in = FALSE to TRUE.
    UPDATE public.visitor_passes
    SET
        checked_in = TRUE,
        checked_in_at = v_now,
        checked_in_by = v_volunteer.id,
        gate = COALESCE(p_gate, v_volunteer.gate, 'Main Gate')
    WHERE
        qr_token_hash = p_qr_token_hash
        AND checked_in = FALSE
        AND status = 'ACTIVE'
    RETURNING * INTO v_pass;

    -- If updated successfully, grant APPROVED entry
    IF FOUND THEN
        -- Retrieve participant details
        SELECT * INTO v_participant
        FROM public.participants
        WHERE id = v_pass.participant_id;

        -- Record APPROVED entry log
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (v_pass.id, v_volunteer.id, v_pass.gate, 'APPROVED', v_now);

        RETURN jsonb_build_object(
            'success', TRUE,
            'result', 'APPROVED',
            'code', 'ENTRY_APPROVED',
            'message', 'Visitor entry approved.',
            'data', jsonb_build_object(
                'visitor_pass_id', v_pass.visitor_pass_id,
                'name', v_participant.name,
                'college', v_participant.college,
                'year', v_participant.year,
                'branch', v_participant.branch,
                'gate', v_pass.gate,
                'checked_in_at', v_pass.checked_in_at,
                'scanned_by', v_volunteer.name
            )
        );
    END IF;

    -- 3. If atomic update failed, determine the specific reason:
    SELECT * INTO v_pass
    FROM public.visitor_passes
    WHERE qr_token_hash = p_qr_token_hash
    LIMIT 1;

    -- Case A: Token does not exist -> INVALID QR
    IF NOT FOUND THEN
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (NULL, v_volunteer.id, p_gate, 'INVALID_QR', v_now);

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
        VALUES (v_pass.id, v_volunteer.id, p_gate, 'PASS_REVOKED', v_now);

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

        -- Record duplicate scan incident in entry_logs
        INSERT INTO public.entry_logs (visitor_pass_id, volunteer_id, gate, result, scanned_at)
        VALUES (v_pass.id, v_volunteer.id, p_gate, 'ALREADY_USED', v_now);

        RETURN jsonb_build_object(
            'success', FALSE,
            'result', 'ALREADY_USED',
            'code', 'PASS_ALREADY_USED',
            'message', 'Pass has already been used for entry.',
            'data', jsonb_build_object(
                'visitor_pass_id', v_pass.visitor_pass_id,
                'name', v_participant.name,
                'college', v_participant.college,
                'year', v_participant.year,
                'previous_checked_in_at', v_pass.checked_in_at,
                'previous_gate', v_pass.gate,
                'previous_scanned_by', COALESCE(v_original_volunteer_name, 'Gate Staff')
            )
        );
    END IF;

    -- Default fallback
    RETURN jsonb_build_object(
        'success', FALSE,
        'result', 'INVALID_QR',
        'code', 'UNKNOWN_CHECKIN_ERROR',
        'message', 'Unable to process check-in request.'
    );
END;
$$;
