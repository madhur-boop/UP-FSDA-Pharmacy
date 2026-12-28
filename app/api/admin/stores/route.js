import { NextResponse } from 'next/server';
import { isAllowlistedSuperAdminEmail, requireSuperAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireSuperAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { adminClient } = auth;

  const [{ data: stores, error: storesError }, { data: profiles, error: profilesError }] =
    await Promise.all([
      adminClient.from('stores').select('*').order('created_at', { ascending: false }),
      adminClient.from('profiles').select('id, full_name, phone, role, email')
    ]);

  if (storesError) {
    return NextResponse.json(
      { error: `Failed to fetch stores: ${storesError.message}` },
      { status: 500 }
    );
  }

  // Fallback gracefully if profiles.email column has not been added yet
  let profileList = profiles || [];
  if (profilesError) {
    const { data: fallbackProfiles } = await adminClient
      .from('profiles')
      .select('id, full_name, phone, role');
    profileList = fallbackProfiles || [];
  }

  const profileMap = new Map(profileList.map((p) => [p.id, p]));

  // Fetch Auth users in batches to get exact login Gmail ID and last sign-in timestamp
  const authUserMap = new Map();
  let page = 1;
  const perPage = 200;
  while (page <= 20) {
    const { data: usersPage, error: usersError } = await adminClient.auth.admin.listUsers({
      page,
      perPage
    });
    if (usersError || !usersPage?.users?.length) break;
    for (const u of usersPage.users) {
      authUserMap.set(u.id, {
        email: u.email || '',
        last_sign_in_at: u.last_sign_in_at || null,
        email_confirmed_at: u.email_confirmed_at || null,
        metadata: u.user_metadata || {}
      });
    }
    if (usersPage.users.length < perPage) break;
    page += 1;
  }

  // Exclude any store linked to a Super Admin account (by role or SUPER_ADMIN_EMAILS allowlist)
  const enrichedStores = (stores || [])
    .filter((st) => {
      const prof = profileMap.get(st.owner_id);
      const authUser = authUserMap.get(st.owner_id);
      const ownerRole = String(prof?.role || '').trim().toLowerCase();
      if (ownerRole === 'super_admin') return false;

      const candidateEmails = [authUser?.email, st.owner_email, prof?.email];
      if (candidateEmails.some((e) => isAllowlistedSuperAdminEmail(e))) {
        return false;
      }

      return true;
    })
    .map((st) => {
      const prof = profileMap.get(st.owner_id);
      const authUser = authUserMap.get(st.owner_id);
      const ownerRole = String(prof?.role || '').trim().toLowerCase();

      return {
        ...st,
        owner_name:
          st.owner_name ||
          prof?.full_name ||
          authUser?.metadata?.full_name ||
          'Not Set',
        owner_email:
          st.owner_email ||
          authUser?.email ||
          prof?.email ||
          '',
        owner_phone:
          st.phone ||
          prof?.phone ||
          authUser?.metadata?.phone ||
          '',
        owner_role: ownerRole || 'store_owner',
        last_sign_in_at: authUser?.last_sign_in_at || null,
        email_confirmed: Boolean(authUser?.email_confirmed_at)
      };
    });

  return NextResponse.json({ stores: enrichedStores });
}
