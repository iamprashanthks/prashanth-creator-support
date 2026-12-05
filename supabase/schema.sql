-- ============================================================================
-- PRASHANTH'S CREATOR SUPPORT PLATFORM - SUPABASE POSTGRESQL SCHEMA
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SUPPORTERS TABLE
-- Aggregates repeat contributions reliably via normalized supporter_key
CREATE TABLE IF NOT EXISTS public.supporters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supporter_key TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL DEFAULT 'Anonymous Supporter',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. VOLUNTARY CONTRIBUTIONS TABLE
CREATE TABLE IF NOT EXISTS public.contributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supporter_id UUID REFERENCES public.supporters(id) ON DELETE SET NULL,
    supporter_display_name TEXT NOT NULL DEFAULT 'Anonymous Supporter',
    supporter_message TEXT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
    normalized_amount_inr NUMERIC(12, 2) NOT NULL CHECK (normalized_amount_inr > 0),
    exchange_rate NUMERIC(12, 6) NOT NULL DEFAULT 1.000000,
    gateway TEXT NOT NULL DEFAULT 'razorpay',
    gateway_order_id TEXT UNIQUE NOT NULL,
    gateway_payment_id TEXT UNIQUE,
    payment_status TEXT NOT NULL DEFAULT 'created'
        CHECK (payment_status IN ('created', 'pending', 'verified', 'failed', 'cancelled', 'refunded')),
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ
);

-- 3. DIGITAL PRODUCTS CATALOG (Future-Ready)
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    product_name TEXT NOT NULL,
    description TEXT,
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. COMMERCIAL PRODUCT ORDERS (Strictly separated from voluntary leaderboard)
CREATE TABLE IF NOT EXISTS public.product_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_email TEXT,
    customer_name TEXT,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
    gateway TEXT NOT NULL DEFAULT 'razorpay',
    gateway_order_id TEXT UNIQUE NOT NULL,
    gateway_payment_id TEXT UNIQUE,
    payment_status TEXT NOT NULL DEFAULT 'created'
        CHECK (payment_status IN ('created', 'pending', 'verified', 'failed', 'cancelled', 'refunded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ
);

-- 5. WEBHOOK IDEMPOTENCY LOG
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway TEXT NOT NULL,
    event_id TEXT UNIQUE NOT NULL,
    event_type TEXT NOT NULL,
    gateway_order_id TEXT,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_contributions_status ON public.contributions(payment_status);
CREATE INDEX IF NOT EXISTS idx_contributions_supporter ON public.contributions(supporter_id);
CREATE INDEX IF NOT EXISTS idx_contributions_verified_at ON public.contributions(verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_event_id ON public.payment_webhook_events(event_id);

-- ============================================================================
-- PUBLIC SAFE LEADERBOARD VIEW
-- Exposes ONLY verified voluntary contributions & safe public columns.
-- Never exposes gateway_order_id, gateway_payment_id, emails, or internal keys.
-- ============================================================================
CREATE OR REPLACE VIEW public.public_supporters_leaderboard AS
WITH verified_only AS (
    SELECT
        COALESCE(s.id, c.id) AS group_id,
        CASE
            WHEN NULLIF(TRIM(c.supporter_display_name), '') IS NULL THEN 'Anonymous Supporter'
            ELSE TRIM(c.supporter_display_name)
        END AS display_name,
        c.amount,
        c.currency,
        c.normalized_amount_inr,
        c.supporter_message,
        c.verified_at
    FROM public.contributions c
    LEFT JOIN public.supporters s ON c.supporter_id = s.id
    WHERE c.payment_status = 'verified'
),
aggregated AS (
    SELECT
        group_id,
        MAX(display_name) AS display_name,
        SUM(normalized_amount_inr) AS total_inr_equivalent,
        COUNT(*) AS contribution_count,
        MAX(verified_at) AS last_supported_at,
        CASE WHEN COUNT(DISTINCT currency) = 1 THEN MAX(currency) ELSE 'INR' END AS primary_currency,
        CASE WHEN COUNT(DISTINCT currency) = 1 THEN SUM(amount) ELSE SUM(normalized_amount_inr) END AS primary_amount,
        (ARRAY_AGG(supporter_message ORDER BY verified_at DESC) FILTER (WHERE supporter_message IS NOT NULL AND TRIM(supporter_message) <> ''))[1] AS latest_message
    FROM verified_only
    GROUP BY group_id
)
SELECT
    ROW_NUMBER() OVER (ORDER BY total_inr_equivalent DESC, last_supported_at ASC) AS rank,
    display_name,
    primary_amount,
    primary_currency,
    total_inr_equivalent,
    contribution_count,
    latest_message,
    last_supported_at
FROM aggregated
ORDER BY rank ASC
LIMIT 100;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.supporters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

-- Deny all direct anonymous/public access to base tables.
CREATE POLICY "Deny public read on supporters" ON public.supporters FOR SELECT USING (false);
CREATE POLICY "Deny public read on contributions" ON public.contributions FOR SELECT USING (false);
CREATE POLICY "Deny public read on product_orders" ON public.product_orders FOR SELECT USING (false);
CREATE POLICY "Deny public read on webhook_events" ON public.payment_webhook_events FOR SELECT USING (false);

-- Allow public read of active catalog products only
CREATE POLICY "Allow public read active products" ON public.products
    FOR SELECT USING (active = true);

-- Grant SELECT on the safe leaderboard view to anon/authenticated roles
GRANT SELECT ON public.public_supporters_leaderboard TO anon, authenticated;