import { NextResponse } from 'next/server';
import { isAllowlistedSuperAdminEmail, requireSuperAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireSuperAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { adminClient } = auth;
  const { searchParams } = new URL(request.url);
  const storeId = String(searchParams.get('store_id') || '').trim();

  if (!storeId) {
    return NextResponse.json({ error: 'Missing store_id query parameter.' }, { status: 400 });
  }

  const { data: store, error: storeErr } = await adminClient
    .from('stores')
    .select('*')
    .eq('id', storeId)
    .maybeSingle();

  if (storeErr || !store) {
    return NextResponse.json(
      { error: storeErr?.message || 'Store not found.' },
      { status: 404 }
    );
  }

  const [
    { data: medicines, count: medicinesCount },
    { data: inquiries, count: inquiriesCount },
    { data: reminders, count: remindersCount },
    { data: auditLogs },
    { data: ownerProfile }
  ] = await Promise.all([
    adminClient
      .from('medicines')
      .select('*', { count: 'exact' })
      .eq('store_id', storeId)
      .order('name', { ascending: true })
      .limit(100),
    adminClient
      .from('inquiries')
      .select('*', { count: 'exact' })
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(20),
    adminClient
      .from('refill_reminders')
      .select('id, customer_name, medicine_name, duration_days, start_date, is_sent', {
        count: 'exact'
      })
      .eq('store_id', storeId)
      .order('start_date', { ascending: false })
      .limit(20),
    adminClient
      .from('audit_logs')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(15),
    adminClient
      .from('profiles')
      .select('id, full_name, phone, role')
      .eq('id', store.owner_id)
      .maybeSingle()
  ]);

  let ownerEmail = store.owner_email || '';
  if (!ownerEmail && store.owner_id) {
    const { data: ownerAuth } = await adminClient.auth.admin.getUserById(store.owner_id);
    ownerEmail = ownerAuth?.user?.email || '';
  }

  const ownerRole = String(ownerProfile?.role || '').trim().toLowerCase();
  if (ownerRole === 'super_admin' || isAllowlistedSuperAdminEmail(ownerEmail)) {
    return NextResponse.json(
      { error: 'Stores linked to a Super Admin account are excluded from client inspection.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    store: {
      ...store,
      owner_name: store.owner_name || ownerProfile?.full_name || 'Not Set',
      owner_email: ownerEmail,
      owner_phone: store.phone || ownerProfile?.phone || '',
      owner_role: ownerRole || 'store_owner'
    },
    counts: {
      medicines: medicinesCount || 0,
      inquiries: inquiriesCount || 0,
      reminders: remindersCount || 0
    },
    medicines: medicines || [],
    inquiries: inquiries || [],
    reminders: reminders || [],
    auditLogs: auditLogs || []
  });
}
