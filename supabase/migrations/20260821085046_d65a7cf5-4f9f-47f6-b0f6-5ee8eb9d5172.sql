CREATE TYPE public.abuse_report_status AS ENUM ('reported', 'under_review', 'verified', 'rejected');
CREATE TYPE public.coin_transaction_type AS ENUM ('earn_report', 'earn_review', 'spend_merch');

CREATE TABLE public.abuse_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_session_id TEXT NOT NULL,
    location_text TEXT NOT NULL,
    latitude NUMERIC,
    longitude NUMERIC,
    description TEXT NOT NULL,
    photo_url TEXT,
    ai_analysis JSONB,
    status public.abuse_report_status NOT NULL DEFAULT 'reported',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.merchandise (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    cost_in_coins INTEGER NOT NULL CHECK (cost_in_coins >= 0),
    stock INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.rescue_coin_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    reporter_session_id TEXT,
    amount NUMERIC NOT NULL,
    type public.coin_transaction_type NOT NULL,
    reference_id UUID,
    signature TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Grants
GRANT ALL ON public.abuse_reports TO authenticated;
GRANT ALL ON public.abuse_reports TO service_role;
GRANT INSERT ON public.abuse_reports TO anon;

GRANT SELECT ON public.merchandise TO authenticated, anon;
GRANT ALL ON public.merchandise TO service_role;

GRANT SELECT ON public.rescue_coin_transactions TO authenticated;
GRANT ALL ON public.rescue_coin_transactions TO service_role;

-- RLS
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchandise ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_coin_transactions ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Anyone can report abuse" ON public.abuse_reports
    FOR INSERT TO anon, authenticated
    WITH CHECK (true);

-- Fixed policy to use 'volunteer' instead of 'moderator'
CREATE POLICY "Admins and volunteers can manage abuse reports" ON public.abuse_reports
    FOR ALL TO authenticated
    USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'volunteer'));

CREATE POLICY "Anyone can see merchandise" ON public.merchandise
    FOR SELECT TO anon, authenticated
    USING (true);

CREATE POLICY "Users can see their own coin transactions" ON public.rescue_coin_transactions
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER on_abuse_report_updated
    BEFORE UPDATE ON public.abuse_reports
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

-- Seed some merchandise
INSERT INTO public.merchandise (name, description, cost_in_coins, stock) VALUES
('RescueNearMe T-Shirt', 'High-quality cotton tee with our logo.', 500, 100),
('Hero Cap', 'Support the cause with this stylish cap.', 300, 50),
('Animal Welfare Sticker Pack', 'A set of 5 stickers for your laptop or water bottle.', 100, 200);
