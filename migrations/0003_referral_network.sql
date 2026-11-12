-- OrgConnect referral network
CREATE TABLE referral_offers (
 id BIGSERIAL PRIMARY KEY,
 community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,
 company_name TEXT NOT NULL,
 role_title TEXT NOT NULL DEFAULT '',
 work_location TEXT NOT NULL DEFAULT '',
 referral_type TEXT NOT NULL DEFAULT 'free',
 fee_amount NUMERIC(10,2),
 currency TEXT NOT NULL DEFAULT 'INR',
 notes TEXT NOT NULL DEFAULT '',
 is_available BOOLEAN NOT NULL DEFAULT true,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(community_id,user_id,company_name,role_title)
);
CREATE TABLE referral_requests (
 id BIGSERIAL PRIMARY KEY,
 offer_id BIGINT NOT NULL REFERENCES referral_offers(id) ON DELETE CASCADE,
 community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
 requester_id TEXT NOT NULL,
 referrer_id TEXT NOT NULL,
 message TEXT NOT NULL DEFAULT '',
 resume_upload_id BIGINT REFERENCES uploads(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 referrer_note TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK(requester_id <> referrer_id)
);
CREATE INDEX idx_referral_offers_search ON referral_offers(community_id,company_name,is_available,referral_type);
CREATE INDEX idx_referral_requests_referrer ON referral_requests(referrer_id,status,created_at DESC);
CREATE INDEX idx_referral_requests_requester ON referral_requests(requester_id,created_at DESC);