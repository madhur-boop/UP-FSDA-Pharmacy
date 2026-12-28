import { NextResponse } from 'next/server';
import { verifyAuthenticatedUser } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { adminClient, user, profile, isSuperAdmin, role, roleSource } = auth;

  // Check store assignment count (used only for store_owner routing; super_admin NEVER auto-opens a store)
  const { count: storeCount } = await adminClient
    .from('stores')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', user.id);

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email || '',
      full_name: profile?.full_name || user.user_metadata?.full_name || '',
      phone: profile?.phone || user.user_metadata?.phone || ''
    },
    profile: profile
      ? {
          id: profile.id,
          role,
          full_name: profile.full_name || '',
          phone: profile.phone || '',
          email: profile.email || user.email || ''
        }
      : {
          id: user.id,
          role,
          full_name: user.user_metadata?.full_name || '',
          phone: user.user_metadata?.phone || '',
          email: user.email || ''
        },
    role,
    isSuperAdmin,
    roleSource,
    hasStore: Boolean((storeCount || 0) > 0),
    storeCount: storeCount || 0
  });
}
