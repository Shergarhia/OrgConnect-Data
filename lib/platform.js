import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

const { Pool } = pg;
const connectionString = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('Missing SUPABASE_DB_URL (Supabase PostgreSQL connection string).');

const pool = new Pool({
  connectionString,
  ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false },
  max: Number(process.env.DB_POOL_MAX || 5),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

export const db = {
  query(text, params = []) {
    return pool.query(text, params);
  }
};

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');

const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'orgconnect-uploads';

export const storage = {
  async put(key, buffer, contentType) {
    const { error } = await supabaseAdmin.storage.from(bucket).upload(key, buffer, {
      contentType, upsert: true
    });
    if (error) throw error;
  },
  async get(key) {
    const { data, error } = await supabaseAdmin.storage.from(bucket).download(key);
    if (error) throw error;
    return { buffer: Buffer.from(await data.arrayBuffer()) };
  },
  async del(key) {
    const { error } = await supabaseAdmin.storage.from(bucket).remove([key]);
    if (error) throw error;
  },
  async url(key) {
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(key, 60 * 60);
    if (error) throw error;
    return data.signedUrl;
  }
};

export const auth = {
  async getUser(req) {
    return req.user || null;
  }
};

export async function resolveUser(accessToken) {
  if (!accessToken) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
  if (error || !data?.user) return null;
  const u = data.user;
  return {
    id: u.id,
    email: u.email || '',
    name: u.user_metadata?.full_name || u.user_metadata?.name || '',
    image: u.user_metadata?.avatar_url || u.user_metadata?.picture || ''
  };
}
