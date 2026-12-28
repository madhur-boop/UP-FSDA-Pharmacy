const BLOCKED_LOCAL_PARTS = new Set([
  'test',
  'test123',
  'test1234',
  'testing',
  'tester',
  'fake',
  'fake123',
  'fakeemail',
  'fakemail',
  'dummy',
  'dummy1',
  'dummymail',
  'sample',
  'samplemail',
  'example',
  'demo',
  'demo123',
  'demomail',
  'temp',
  'temp123',
  'tempmail',
  'trash',
  'trashmail',
  'spam',
  'noreply',
  'no-reply',
  'donotreply',
  'invalid',
  'unknown',
  'nobody',
  'null',
  'undefined',
  'abcdef',
  'abcdefg',
  'abcdefgh',
  'qwerty',
  'qwertyui',
  'qwertyuiop',
  'asdfgh',
  'asdfghjk',
  'zxcvbn',
  'admin123',
  'user123',
  'mail123',
  'email123',
  'abc123',
  'xyz123',
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '012345',
  '0123456789',
  '987654',
  '9876543210'
]);

const GMAIL_REGEX = /^[a-z0-9](?!.*\.\.)[a-z0-9.]{4,28}[a-z0-9]@gmail\.com$/;

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Validates that an email is a realistic, properly formatted `@gmail.com` address.
 * Blocks non-Gmail domains, Gmail format violations, and obvious fake/placeholder IDs.
 */
export function validateRealGmail(rawEmail) {
  const email = normalizeEmail(rawEmail);

  if (!email) {
    return { valid: false, email, error: 'Gmail ID daalna zaroori hai.' };
  }

  if (/\s/.test(email)) {
    return { valid: false, email, error: 'Invalid Gmail ID: Space allowed nahi hai.' };
  }

  const parts = email.split('@');
  if (parts.length !== 2) {
    return { valid: false, email, error: 'Invalid Gmail ID. Sahi @gmail.com address daalein.' };
  }

  const [localPart, domain] = parts;

  if (domain !== 'gmail.com') {
    return {
      valid: false,
      email,
      error: 'Invalid ID! Sirf real @gmail.com ID se hi login supported hai.'
    };
  }

  if (localPart.includes('+')) {
    return {
      valid: false,
      email,
      error: 'Invalid Gmail ID: Alias (+tag) allowed nahi hai, primary @gmail.com daalein.'
    };
  }

  if (!GMAIL_REGEX.test(email)) {
    return {
      valid: false,
      email,
      error:
        'Invalid Gmail ID! Real Gmail username 6 se 30 characters ka hota hai (sirf letters, numbers aur single dot).'
    };
  }

  const compactLocal = localPart.replace(/\./g, '');

  if (
    BLOCKED_LOCAL_PARTS.has(localPart) ||
    BLOCKED_LOCAL_PARTS.has(compactLocal)
  ) {
    return {
      valid: false,
      email,
      error: 'Invalid / fake Gmail ID detected. Kripya apni real @gmail.com ID daalein.'
    };
  }

  // Block all-same-character usernames (e.g. aaaaaa@gmail.com, 000000@gmail.com)
  if (/^(.)\1+$/.test(compactLocal)) {
    return {
      valid: false,
      email,
      error: 'Invalid / fake Gmail ID detected. Kripya apni real @gmail.com ID daalein.'
    };
  }

  // Block purely numeric usernames (e.g. 11223344@gmail.com)
  if (/^\d+$/.test(compactLocal)) {
    return {
      valid: false,
      email,
      error: 'Invalid Gmail ID: Sirf numbers wali fake Gmail ID allowed nahi hai.'
    };
  }

  // Block 5+ identical repeated characters in a row (e.g. aaaaaab@gmail.com)
  if (/(.)\1{4,}/.test(compactLocal)) {
    return {
      valid: false,
      email,
      error: 'Invalid / fake Gmail ID detected. Kripya apni real @gmail.com ID daalein.'
    };
  }

  return { valid: true, email, error: '' };
}

export function cleanPhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export function validateIndianPhone(phone) {
  const digits = cleanPhoneDigits(phone);
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local.length !== 10 || !/^[6-9]\d{9}$/.test(local)) {
    return { valid: false, digits, error: 'Valid 10-digit Indian mobile number daalein.' };
  }
  return { valid: true, digits: local, error: '' };
}

export function toWhatsAppNumber(phone) {
  const digits = cleanPhoneDigits(phone);
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function toSlug(text) {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'medical-store';
}

export function parseNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const cleaned = String(value ?? '')
    .replace(/₹|rs\.?|inr/gi, '')
    .replace(/,/g, '')
    .trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function formatDateSafe(value, withTime = false) {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return withTime
    ? d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function generateSecurePassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$&*!';
  const all = upper + lower + digits + symbols;

  const getRandomIndex = (max) => {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % max;
  };

  const chars = [
    upper[getRandomIndex(upper.length)],
    lower[getRandomIndex(lower.length)],
    digits[getRandomIndex(digits.length)],
    symbols[getRandomIndex(symbols.length)]
  ];

  while (chars.length < Math.max(8, length)) {
    chars.push(all[getRandomIndex(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes consistent subscription health & remaining days for Admin and Dashboard views.
 */
export function getSubscriptionInfo(store) {
  if (!store) {
    return {
      status: 'unknown',
      label: 'Unknown',
      daysRemaining: null,
      isExpiringSoon: false,
      isExpired: false,
      isLocked: true,
      badgeClass: 'bg-slate-100 text-slate-600'
    };
  }

  const now = new Date();
  const endDate = store.subscription_end_date ? new Date(store.subscription_end_date) : null;
  const hasValidDate = endDate && !Number.isNaN(endDate.getTime());

  const diffMs = hasValidDate ? endDate.getTime() - now.getTime() : 0;
  const daysRemaining = hasValidDate ? Math.ceil(diffMs / MS_PER_DAY) : null;

  if (store.is_manually_suspended) {
    return {
      status: 'suspended',
      label: 'Suspended',
      daysRemaining,
      isExpiringSoon: false,
      isExpired: hasValidDate ? daysRemaining <= 0 : false,
      isLocked: true,
      badgeClass: 'bg-slate-200 text-slate-800 border border-slate-300'
    };
  }

  if (!hasValidDate) {
    return {
      status: 'active',
      label: 'Active (No End Date)',
      daysRemaining: null,
      isExpiringSoon: false,
      isExpired: false,
      isLocked: false,
      badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    };
  }

  if (daysRemaining <= 0) {
    const overdueDays = Math.abs(daysRemaining);
    const inGrace = overdueDays < 7;
    return {
      status: 'expired',
      label: inGrace ? `Expired (${overdueDays}d ago • Grace)` : `Expired (${overdueDays}d ago • Locked)`,
      daysRemaining,
      overdueDays,
      inGrace,
      isExpiringSoon: false,
      isExpired: true,
      isLocked: !inGrace,
      badgeClass: inGrace
        ? 'bg-orange-100 text-orange-800 border border-orange-200'
        : 'bg-red-100 text-red-800 border border-red-200'
    };
  }

  if (daysRemaining <= 30) {
    return {
      status: 'expiring_soon',
      label: `Expiring in ${daysRemaining}d`,
      daysRemaining,
      isExpiringSoon: true,
      isExpired: false,
      isLocked: false,
      badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300'
    };
  }

  return {
    status: 'active',
    label: `Active (${daysRemaining}d left)`,
    daysRemaining,
    isExpiringSoon: false,
    isExpired: false,
    isLocked: false,
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
  };
}
