-- OrgConnect server-only access hardening and foreign-key indexes.
-- The application backend uses the private Postgres connection as its server role.
-- Browser clients must not query application tables through the Supabase Data API.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_comments_post_id ON public.comments(post_id);
CREATE INDEX IF NOT EXISTS idx_posts_original_post_id ON public.posts(original_post_id);
CREATE INDEX IF NOT EXISTS idx_referral_requests_community_id ON public.referral_requests(community_id);
CREATE INDEX IF NOT EXISTS idx_referral_requests_offer_id ON public.referral_requests(offer_id);
CREATE INDEX IF NOT EXISTS idx_referral_requests_resume_upload_id ON public.referral_requests(resume_upload_id);
CREATE INDEX IF NOT EXISTS idx_uploads_academic_item_id ON public.uploads(academic_item_id);
CREATE INDEX IF NOT EXISTS idx_uploads_community_id ON public.uploads(community_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_academic_item_id ON public.verification_requests(academic_item_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_evidence_upload_id ON public.verification_requests(evidence_upload_id);
