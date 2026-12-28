import { supabase } from '@/lib/supabase';

/**
 * Retrieves a fresh Supabase access token (refreshing if missing or expiring within 60s)
 * and returns JSON + Bearer Authorization headers for protected API routes.
 */
export async function getBearerToken() {
  const { data: sessionData, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error(`Session error: ${error.message}`);
  }

  let session = sessionData?.session || null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresSoon = session?.expires_at && session.expires_at - nowSec < 60;

  if (!session?.access_token || expiresSoon) {
    const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
    if (!refreshErr && refreshed?.session?.access_token) {
      session = refreshed.session;
    }
  }

  if (!session?.access_token) {
    throw new Error('Session expired. Please sign in again.');
  }

  return session.access_token;
}

export async function getAuthHeaders(tokenOverride) {
  const token = tokenOverride || (await getBearerToken());
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

/**
 * Calls server-verified `/api/auth/me` so role detection never gets blocked by RLS recursion
 * and properly honors `SUPER_ADMIN_EMAILS` allowlist fallback.
 */
export async function fetchVerifiedIdentity(tokenOverride) {
  const headers = await getAuthHeaders(tokenOverride);
  const res = await fetch('/api/auth/me', {
    method: 'GET',
    headers,
    cache: 'no-store'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Auth verification failed (HTTP ${res.status}).`);
    err.status = res.status;
    err.code = data.code || '';
    throw err;
  }
  return data;
}
