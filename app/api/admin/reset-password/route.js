import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/supabaseAdmin';
import { generateSecurePassword, validateRealGmail } from '@/lib/validation';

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

  const userId = String(body.user_id || '').trim();
  const rawEmail = String(body.email || '').trim();
  const newPassword = String(body.password || '').trim() || generateSecurePassword(12);

  if (!userId) {
    return NextResponse.json({ error: 'Missing client user_id.' }, { status: 400 });
  }

  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters long.' },
      { status: 400 }
    );
  }

  // If admin also passed an email, validate it strictly as a real Gmail ID
  let validatedEmail = '';
  if (rawEmail) {
    const check = validateRealGmail(rawEmail);
    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    validatedEmail = check.email;
  }

  const updatePayload = {
    password: newPassword,
    email_confirm: true
  };

  if (validatedEmail) {
    updatePayload.email = validatedEmail;
  }

  const { data, error } = await adminClient.auth.admin.updateUserById(userId, updatePayload);

  if (error) {
    return NextResponse.json(
      { error: `Failed to update password: ${error.message}` },
      { status: 400 }
    );
  }

  const finalEmail = data?.user?.email || validatedEmail;

  // Keep profiles/stores synced if email changed (best-effort)
  if (validatedEmail) {
    await adminClient
      .from('profiles')
      .update({ email: validatedEmail })
      .eq('id', userId);
    await adminClient
      .from('stores')
      .update({ owner_email: validatedEmail })
      .eq('owner_id', userId);
  }

  return NextResponse.json({
    success: true,
    email: finalEmail,
    password: newPassword
  });
}
