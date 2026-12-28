import { NextResponse } from 'next/server';
import { isAllowlistedSuperAdminEmail, requireSuperAdmin } from '@/lib/supabaseAdmin';
import {
  validateRealGmail,
  validateIndianPhone,
  toSlug,
  generateSecurePassword
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

function computeEndDate({ planType, customDays, customEndDate }) {
  const now = new Date();
  if (planType === 'custom_date' && customEndDate) {
    const d = new Date(`${customEndDate}T23:59:59.999Z`);
    if (!Number.isNaN(d.getTime()) && d > now) {
      return { endDateIso: d.toISOString(), planName: 'custom' };
    }
    return { error: 'Custom expiry date must be a valid future date.' };
  }

  if (planType === 'custom_days') {
    const days = parseInt(customDays, 10);
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      return { error: 'Custom days must be between 1 and 3650.' };
    }
    return {
      endDateIso: new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString(),
      planName: 'custom'
    };
  }

  if (planType === 'yearly') {
    return {
      endDateIso: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      planName: 'yearly'
    };
  }

  if (planType === 'trial') {
    return {
      endDateIso: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      planName: 'trial'
    };
  }

  if (planType === 'quarterly') {
    return {
      endDateIso: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString(),
      planName: 'quarterly'
    };
  }

  // Default: monthly (30 days)
  return {
    endDateIso: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    planName: 'monthly'
  };
}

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

  const emailCheck = validateRealGmail(body.email);
  if (!emailCheck.valid) {
    return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  }

  // Never allow creating or attaching a pharmacy store for a Super Admin account
  const callerEmail = String(auth.user?.email || '').trim().toLowerCase();
  if (
    isAllowlistedSuperAdminEmail(emailCheck.email) ||
    (callerEmail && emailCheck.email === callerEmail)
  ) {
    return NextResponse.json(
      {
        error:
          'Ye Gmail ID ek Super Admin account hai. Super Admin ke liye store create nahi kiya ja sakta — kripya client ki real Gmail ID daalein.'
      },
      { status: 400 }
    );
  }

  // Also guard if a profile with this email already exists as super_admin
  const { data: existingAdminProfile } = await adminClient
    .from('profiles')
    .select('id, role')
    .ilike('email', emailCheck.email)
    .maybeSingle();

  if (String(existingAdminProfile?.role || '').trim().toLowerCase() === 'super_admin') {
    return NextResponse.json(
      {
        error:
          'Ye Gmail ID ek Super Admin account se linked hai. Super Admin ke liye store create nahi kiya ja sakta.'
      },
      { status: 400 }
    );
  }

  const ownerName = String(body.owner_name || '').trim();
  const storeName = String(body.store_name || '').trim();
  const storeType = body.store_type === 'hospital' ? 'hospital' : 'retail';
  const address = String(body.address || '').trim();
  const city = String(body.city || '').trim();
  const drugLicenseNo = String(body.drug_license_no || '').trim();
  const pharmacistName = String(body.pharmacist_name || '').trim();
  const pharmacistRegNo = String(body.pharmacist_reg_no || '').trim();
  const timings = String(body.timings || '9:00 AM - 9:00 PM').trim();

  const phoneCheck = validateIndianPhone(body.phone);
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }

  if (!ownerName || !storeName || !address || !city || !drugLicenseNo || !pharmacistName || !pharmacistRegNo) {
    return NextResponse.json(
      { error: 'Please fill all required owner, store, license, and pharmacist fields.' },
      { status: 400 }
    );
  }

  const password = String(body.password || '').trim() || generateSecurePassword(12);
  if (password.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters long.' },
      { status: 400 }
    );
  }

  const expiry = computeEndDate({
    planType: body.plan_type || 'monthly',
    customDays: body.custom_days,
    customEndDate: body.custom_end_date
  });
  if (expiry.error) {
    return NextResponse.json({ error: expiry.error }, { status: 400 });
  }

  // 1. Create Supabase Auth user (pre-confirmed so client logs in immediately)
  const { data: createdAuth, error: createUserError } =
    await adminClient.auth.admin.createUser({
      email: emailCheck.email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: ownerName,
        phone: phoneCheck.digits,
        role: 'store_owner',
        created_by_admin: true
      }
    });

  if (createUserError || !createdAuth?.user) {
    const msg = createUserError?.message || 'Failed to create client account.';
    const alreadyExists = /already|exists|registered/i.test(msg);
    return NextResponse.json(
      {
        error: alreadyExists
          ? `Ye Gmail ID (${emailCheck.email}) pehle se registered hai. Existing store ke liye "New Password" button use karein.`
          : msg
      },
      { status: alreadyExists ? 409 : 400 }
    );
  }

  const userId = createdAuth.user.id;

  // 2. Upsert profile (gracefully retry without `email` column if SQL migration not run yet)
  const profilePayload = {
    id: userId,
    full_name: ownerName,
    phone: phoneCheck.digits,
    role: 'store_owner',
    email: emailCheck.email
  };

  let { error: profileError } = await adminClient
    .from('profiles')
    .upsert(profilePayload, { onConflict: 'id' });

  if (profileError && /email/i.test(profileError.message)) {
    const { error: retryErr } = await adminClient.from('profiles').upsert(
      {
        id: userId,
        full_name: ownerName,
        phone: phoneCheck.digits,
        role: 'store_owner'
      },
      { onConflict: 'id' }
    );
    profileError = retryErr;
  }

  if (profileError) {
    await adminClient.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: `Profile creation failed: ${profileError.message}` },
      { status: 500 }
    );
  }

  // 3. Insert store with unique slug
  const slug = `${toSlug(storeName)}-${toSlug(city)}-${Date.now().toString().slice(-4)}`;
  const baseStorePayload = {
    owner_id: userId,
    slug,
    store_name: storeName,
    store_type: storeType,
    address,
    city,
    phone: phoneCheck.digits,
    timings,
    drug_license_no: drugLicenseNo,
    pharmacist_name: pharmacistName,
    pharmacist_reg_no: pharmacistRegNo,
    subscription_plan: expiry.planName,
    subscription_end_date: expiry.endDateIso,
    is_manually_suspended: false,
    owner_name: ownerName,
    owner_email: emailCheck.email
  };

  let { data: createdStore, error: storeError } = await adminClient
    .from('stores')
    .insert([baseStorePayload])
    .select('*')
    .single();

  // Gracefully retry without optional owner_name / owner_email columns if SQL migration not run yet
  if (storeError && /owner_name|owner_email/i.test(storeError.message)) {
    const { owner_name: _on, owner_email: _oe, ...corePayload } = baseStorePayload;
    const retry = await adminClient
      .from('stores')
      .insert([corePayload])
      .select('*')
      .single();
    createdStore = retry.data;
    storeError = retry.error;
  }

  if (storeError) {
    await adminClient.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: `Store creation failed: ${storeError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    store: {
      ...createdStore,
      owner_name: ownerName,
      owner_email: emailCheck.email,
      owner_phone: phoneCheck.digits
    },
    credentials: {
      email: emailCheck.email,
      password,
      store_name: storeName,
      owner_name: ownerName,
      phone: phoneCheck.digits,
      slug: createdStore.slug,
      subscription_plan: expiry.planName,
      subscription_end_date: expiry.endDateIso
    }
  });
}
