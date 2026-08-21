-- Add verification tracking to abuse reports
ALTER TABLE public.abuse_reports 
ADD COLUMN verified_by uuid REFERENCES auth.users(id),
ADD COLUMN verified_at timestamptz;

-- Function to verify abuse report and award coins
CREATE OR REPLACE FUNCTION public.verify_abuse_report(report_id uuid, volunteer_id uuid)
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
    SELECT reporter_session_id, status INTO v_status, v_session_id
    FROM public.abuse_reports
    WHERE id = report_id;

    IF v_status != 'pending' THEN
        RAISE EXCEPTION 'Report is already processed';
    END IF;

    -- Update report status
    UPDATE public.abuse_reports
    SET status = 'verified',
        verified_by = volunteer_id,
        verified_at = now()
    WHERE id = report_id;

    -- Award coins (100 RC for verified report)
    INSERT INTO public.rescue_coin_transactions (
        amount,
        type,
        description,
        metadata
    ) VALUES (
        100,
        'earn',
        'Verified abuse report reward',
        jsonb_build_object('report_id', report_id, 'session_id', v_session_id)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_abuse_report TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_abuse_report TO service_role;
