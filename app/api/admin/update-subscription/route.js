import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const auth = await requireSuperAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { adminClient } = auth;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const storeId = String(body.store_id || '').trim();
  const action = String(body.action || 'extend').trim(); // 'extend' | 'suspend' | 'activate'

  if (!storeId) {
    return NextResponse.json({ error: 'Missing store_id.' }, { status: 400 });
  }

  const { data: targetStore, error: fetchError } = await adminClient
    .from('stores')
    .select('id, store_name, subscription_end_date, subscription_plan, is_manually_suspended')
    .eq('id', storeId)
    .maybeSingle();

  if (fetchError || !targetStore) {
    return NextResponse.json(
      { error: fetchError?.message || 'Store not found.' },
      { status: 404 }
    );
  }

  if (action === 'suspend' || action === 'activate') {
    const nextSuspended = action === 'suspend';
    const { data: updated, error: updateError } = await adminClient
      .from('stores')
      .update({ is_manually_suspended: nextSuspended })
      .eq('id', storeId)
      .select('*')
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, store: updated });
  }

  // Subscription Extension / Custom Date Logic
  const now = new Date();
  const currentEnd = targetStore.subscription_end_date
    ? new Date(targetStore.subscription_end_date)
    : null;
  const baseDate =
    currentEnd && !Number.isNaN(currentEnd.getTime()) && currentEnd > now
      ? currentEnd
      : now;

  let newEndIso = '';
  let planName = String(body.plan_name || targetStore.subscription_plan || 'custom').trim();

  if (body.mode === 'set_date') {
    const dateStr = String(body.custom_end_date || '').trim();
    const parsed = new Date(`${dateStr}T23:59:59.999Z`);
    if (!dateStr || Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: 'Please select a valid custom expiry date.' }, { status: 400 });
    }
    newEndIso = parsed.toISOString();
    if (!body.plan_name) planName = 'custom';
  } else {
    const days = parseInt(body.days, 10);
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      return NextResponse.json(
        { error: 'Please enter a valid duration between 1 and 3650 days.' },
        { status: 400 }
      );
    }
    newEndIso = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  const { data: updated, error: updateError } = await adminClient
    .from('stores')
    .update({
      subscription_end_date: newEndIso,
      subscription_plan: planName,
      is_manually_suspended: false
    })
    .eq('id', storeId)
    .select('*')
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, store: updated });
}
