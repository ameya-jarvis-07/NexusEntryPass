-- ============================================================================
-- EventPass - Database Migration 002: Row Level Security (RLS) Policies
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entry_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Helper Functions for Auth & Role Checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_current_volunteer()
RETURNS public.volunteers
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT *
    FROM public.volunteers
    WHERE user_id = auth.uid()
      AND active = TRUE
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.volunteers
        WHERE user_id = auth.uid()
          AND role = 'ADMIN'
          AND active = TRUE
    );
$$;

CREATE OR REPLACE FUNCTION public.is_active_volunteer()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.volunteers
        WHERE user_id = auth.uid()
          AND active = TRUE
    );
$$;

-- ----------------------------------------------------------------------------
-- Policies: events
-- Public can read active events
-- Admins can manage events
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active events"
    ON public.events
    FOR SELECT
    USING (status = 'ACTIVE');

CREATE POLICY "Admin manage events"
    ON public.events
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: volunteers
-- Users can read their own volunteer profile
-- Admins can read and manage all volunteers
-- ----------------------------------------------------------------------------
CREATE POLICY "Volunteers can read own profile"
    ON public.volunteers
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admin manage all volunteers"
    ON public.volunteers
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: participants
-- Direct DB access restricted to Admins
-- Public access is strictly mediated via Edge Functions with zero PII leakage
-- ----------------------------------------------------------------------------
CREATE POLICY "Admin view all participants"
    ON public.participants
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

CREATE POLICY "Admin manage participants"
    ON public.participants
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: registrations
-- Direct DB access restricted to Admins
-- ----------------------------------------------------------------------------
CREATE POLICY "Admin view all registrations"
    ON public.registrations
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

CREATE POLICY "Admin manage registrations"
    ON public.registrations
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: visitor_passes
-- Admins have full access
-- Active volunteers can read passes (validated through RPC/Edge Functions)
-- ----------------------------------------------------------------------------
CREATE POLICY "Admin manage visitor passes"
    ON public.visitor_passes
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY "Volunteer view visitor passes"
    ON public.visitor_passes
    FOR SELECT
    TO authenticated
    USING (public.is_active_volunteer());

-- ----------------------------------------------------------------------------
-- Policies: entry_logs
-- Admins can view all entry logs
-- Volunteers can view logs for their own assigned gate or actions
-- ----------------------------------------------------------------------------
CREATE POLICY "Admin view all entry logs"
    ON public.entry_logs
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

CREATE POLICY "Volunteer view own entry logs"
    ON public.entry_logs
    FOR SELECT
    TO authenticated
    USING (
        volunteer_id = (SELECT id FROM public.volunteers WHERE user_id = auth.uid())
    );

CREATE POLICY "Volunteer insert entry logs"
    ON public.entry_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_active_volunteer());
