-- Add peer review notes to abuse reports
ALTER TABLE public.abuse_reports 
ADD COLUMN reviewer_notes text;

-- Fix verify_abuse_report function (handle status mismatch and session_id variable swap)
CREATE OR REPLACE FUNCTION public.verify_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_session_id text;
    v_status abuse_report_status;
BEGIN
    -- Check if user is a volunteer or admin
    IF NOT public.has_role(volunteer_id, 'volunteer') AND NOT public.has_role(volunteer_id, 'admin') THEN
        RAISE EXCEPTION 'Only volunteers or admins can verify reports';
    END IF;

    -- Get report details
    SELECT reporter_session_id, status INTO v_session_id, v_status
    FROM public.abuse_reports
    WHERE id = report_id;

    IF v_status != 'reported' AND v_status != 'under_review' THEN
        RAISE EXCEPTION 'Report is already processed (current status: %)', v_status;
    END IF;

    -- Update report status and notes
    UPDATE public.abuse_reports
    SET status = 'verified',
        verified_by = volunteer_id,
        verified_at = now(),
        reviewer_notes = notes
    WHERE id = report_id;

    -- Award coins (100 RC for verified report)
    INSERT INTO public.rescue_coin_transactions (
        amount,
        type,
        reporter_session_id,
        reference_id
    ) VALUES (
        100,
        'earn_report',
        v_session_id,
        report_id::text
    );

    -- Award coins to the reviewer too (20 RC for review)
    INSERT INTO public.rescue_coin_transactions (
        amount,
        type,
        user_id,
        reference_id
    ) VALUES (
        20,
        'earn_review',
        volunteer_id,
        report_id::text
    );
END;
$$;

-- Function to reject abuse report with notes
CREATE OR REPLACE FUNCTION public.reject_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
as $$
BEGIN
    -- Check if user is a volunteer or admin
    IF NOT public.has_role(volunteer_id, 'volunteer') AND NOT public.has_role(volunteer_id, 'admin') THEN
        RAISE EXCEPTION 'Only volunteers or admins can reject reports';
    END IF;

    UPDATE public.abuse_reports
    SET status = 'rejected',
        verified_by = volunteer_id,
        verified_at = now(),
        reviewer_notes = notes
    WHERE id = report_id;
    
    -- Award coins to the reviewer for their time (10 RC for rejecting junk)
    INSERT INTO public.rescue_coin_transactions (
        amount,
        type,
        user_id,
        reference_id
    ) VALUES (
        10,
        'earn_review',
        volunteer_id,
        report_id::text
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reject_abuse_report TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report TO service_role;
