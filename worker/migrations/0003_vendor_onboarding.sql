-- Site-owned vendor onboarding preferences and Stripe contact prefill.
ALTER TABLE tenants ADD COLUMN contact_email TEXT;
ALTER TABLE tenants ADD COLUMN etsy_enabled INTEGER NOT NULL DEFAULT 0;
