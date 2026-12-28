import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

function getServerConfig() {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    superAdminEmailsRaw: process.env.SUPER_ADMIN_EMAILS || ''
  };
}

export function parseSuperAdminEmails(raw = process.env.SUPER_ADMIN_EMAILS || '') {
  return String(raw || '')
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowlistedSuperAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  return parseSuperAdminEmails().includes(normalized);
}

export function getSupabaseAdminClient() {
  const { supabaseUrl, serviceRoleKey } = getServerConfig();
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

function getMissingEnvList() {
  const { supabaseUrl, serviceRoleKey, anonKey } = getServerConfig();
  const missing = [];
  if (!supabaseUrl) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!anonKey) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return missing;
}

/**
 * Loads the user's profile via service role (bypassing RLS recursion),
 * checks `profiles.role === 'super_admin'` OR `SUPER_ADMIN_EMAILS` env allowlist,
 * and auto-syncs `profiles.role = 'super_admin'` if allowlisted.
 */
export async function verifyAuthenticatedUser(request) {
  const missingEnv = getMissingEnvList();
  if (missingEnv.length > 0) {
    return {
      errorResponse: NextResponse.json(
        {
          code: 'MISSING_ENV',
          error: `Server configuration missing: ${missingEnv.join(', ')}. Add these in Vercel Environment Variables (or .env.local) and redeploy.`,
          missing: missingEnv
        },
        { status: 500 }
      )
    };
  }

  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    return {
      errorResponse: NextResponse.json(
        {
          code: 'MISSING_TOKEN',
          error: 'Unauthorized (401): Missing Authorization Bearer token. Please sign in again.'
        },
        { status: 401 }
      )
    };
  }

  const adminClient = getSupabaseAdminClient();
  const { data: userData, error: userError } = await adminClient.auth.getUser(token);

  if (userError || !userData?.user) {
    return {
      errorResponse: NextResponse.json(
        {
          code: 'INVALID_TOKEN',
          error: `Unauthorized (401): Invalid or expired session token. ${userError?.message || 'Please sign in again.'}`
        },
        { status: 401 }
      )
    };
  }

  const user = userData.user;
  const normalizedEmail = String(user.email || '').trim().toLowerCase();

  // Fetch profile with service role to bypass RLS recursion / false 403s
  let profile = null;
  const { data: fetchedProfile, error: profError } = await adminClient
    .from('profiles')
    .select('id, role, full_name, phone, email')
    .eq('id', user.id)
    .maybeSingle();

  if (profError && /email/i.test(profError.message)) {
    const { data: fallbackProfile } = await adminClient
      .from('profiles')
      .select('id, role, full_name, phone')
      .eq('id', user.id)
      .maybeSingle();
    profile = fallbackProfile || null;
  } else {
    profile = fetchedProfile || null;
  }

  const dbRole = String(profile?.role || '').trim().toLowerCase();
  const isDbSuperAdmin = dbRole === 'super_admin';
  const isAllowlisted = isAllowlistedSuperAdminEmail(normalizedEmail);
  const isSuperAdmin = isDbSuperAdmin || isAllowlisted;

  let roleSource = 'store_owner';
  if (isDbSuperAdmin) roleSource = 'profile';
  else if (isAllowlisted) roleSource = 'allowlist';

  // Auto-sync `profiles.role = 'super_admin'` when verified via SUPER_ADMIN_EMAILS
  if (isAllowlisted && (!profile || !isDbSuperAdmin)) {
    const syncPayload = {
      id: user.id,
      role: 'super_admin',
      full_name: profile?.full_name || user.user_metadata?.full_name || 'Super Admin',
      phone: profile?.phone || user.user_metadata?.phone || null,
      email: normalizedEmail
    };
    const { error: upsertErr } = await adminClient
      .from('profiles')
      .upsert(syncPayload, { onConflict: 'id' });

    if (upsertErr && /email/i.test(upsertErr.message)) {
      const { email: _ignored, ...withoutEmail } = syncPayload;
      await adminClient.from('profiles').upsert(withoutEmail, { onConflict: 'id' });
    }

    profile = {
      ...(profile || {}),
      ...syncPayload,
      role: 'super_admin'
    };
  }

  return {
    adminClient,
    user,
    profile,
    isSuperAdmin,
    role: isSuperAdmin ? 'super_admin' : dbRole || 'store_owner',
    roleSource
  };
}

/**
 * Strict server-side Super Admin guard used by all `/api/admin/*` routes.
 */
export async function requireSuperAdmin(request) {
  const result = await verifyAuthenticatedUser(request);
  if (result.errorResponse) return result;

  if (!result.isSuperAdmin) {
    return {
      errorResponse: NextResponse.json(
        {
          code: 'FORBIDDEN_NOT_SUPER_ADMIN',
          error: `Forbidden (403): Only Super Admin can perform this action. Signed in as ${result.user.email || 'unknown'} (role: ${result.role}). Set profiles.role = 'super_admin' in Supabase SQL or add this email to SUPER_ADMIN_EMAILS in Vercel.`,
          authenticated_email: result.user.email || '',
          current_role: result.role
        },
        { status: 403 }
      )
    };
  }

  return result;
}
