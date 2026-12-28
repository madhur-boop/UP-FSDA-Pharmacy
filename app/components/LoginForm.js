'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { fetchVerifiedIdentity } from '@/lib/authClient';
import { validateRealGmail } from '@/lib/validation';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  KeyRound,
  LogIn
} from 'lucide-react';

export default function LoginForm({ redirectIfAuthenticated = false, compact = false }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [existingSession, setExistingSession] = useState(null); // { email, isSuperAdmin, targetHref }

  useEffect(() => {
    let active = true;
    async function checkSession() {
      if (!isSupabaseConfigured) return;
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (!active || !session?.access_token) return;

      try {
        const identity = await fetchVerifiedIdentity(session.access_token);
        if (!active) return;
        const targetHref = identity.isSuperAdmin ? '/admin' : '/dashboard';
        if (redirectIfAuthenticated) {
          router.replace(targetHref);
        } else {
          setExistingSession({
            email: identity.user?.email || session.user?.email || '',
            isSuperAdmin: identity.isSuperAdmin,
            targetHref
          });
        }
      } catch {
        // Fallback silently if env not configured yet or token expired
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, [redirectIfAuthenticated, router]);

  async function handleLogin(e) {
    e.preventDefault();
    setErrorMsg('');

    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Database configuration missing. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel / .env.local.'
      );
      return;
    }

    // Strict real Gmail validation
    const emailCheck = validateRealGmail(email);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error);
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg('Please apna sahi Password daalein.');
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailCheck.email,
      password
    });

    if (error || !data?.user || !data?.session?.access_token) {
      setLoading(false);
      setErrorMsg(
        error?.message?.toLowerCase().includes('invalid')
          ? 'Invalid Gmail ID ya Password. Sirf Admin dwara generate ki gayi ID aur Password se hi login ho sakta hai.'
          : error?.message || 'Login failed. Please check your credentials.'
      );
      return;
    }

    // Verify role server-side (bypasses RLS recursion & honors SUPER_ADMIN_EMAILS allowlist)
    let identity;
    try {
      identity = await fetchVerifiedIdentity(data.session.access_token);
    } catch (verifyErr) {
      setLoading(false);
      setErrorMsg(
        verifyErr.message ||
          'Unable to verify account role with the server. Check Vercel environment variables.'
      );
      return;
    }

    if (identity.isSuperAdmin) {
      setLoading(false);
      router.push('/admin');
      return;
    }

    if (!identity.hasStore) {
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMsg(
        'Access Denied: Ye account Admin panel se authorize nahi hai aur isse koi store assigned nahi hai. Kripya MAHESHWARI TECH SOLUTIONS (+91 63970 91397) se sampark karein.'
      );
      return;
    }

    setLoading(false);
    router.push('/dashboard');
  }

  return (
    <div
      className={`bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/60 ${
        compact ? 'p-6' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-emerald-800 text-[11px] font-bold uppercase tracking-wider bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
          <KeyRound className="w-3.5 h-3.5" /> Authorized Access Only
        </div>
        <ShieldCheck className="w-5 h-5 text-emerald-700" />
      </div>

      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-3">
        Store Owner &amp; Admin Login
      </h2>
      <p className="text-xs text-slate-500 mt-1">
        Sirf <strong className="text-slate-700">MAHESHWARI TECH SOLUTIONS</strong> dwara di gayi{' '}
        <strong className="text-slate-700">Real Gmail ID</strong> aur{' '}
        <strong className="text-slate-700">Password</strong> se login karein.
      </p>

      {existingSession && (
        <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
          <div className="text-xs text-emerald-900 min-w-0">
            <p className="font-bold">
              {existingSession.isSuperAdmin ? 'Logged in as Super Admin' : 'Already Logged In'}
            </p>
            <p className="truncate text-emerald-700">{existingSession.email}</p>
          </div>
          <Link
            href={existingSession.targetHref}
            className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3 py-2 rounded-lg shrink-0"
          >
            {existingSession.isSuperAdmin ? 'Admin Panel' : 'Dashboard'}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleLogin} noValidate className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Gmail ID (Real @gmail.com only)
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="example@gmail.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              className="w-full pl-10 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl text-sm shadow-sm transition disabled:opacity-60"
        >
          <LogIn className="w-4 h-4" />
          {loading ? 'Verifying Credentials...' : 'Login to Portal'}
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2">
        <p className="text-[11px] text-slate-500">
          Naye Medical Store ke liye ID &amp; Password sirf Admin dwara issue kiye jaate hain.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
          <Link href="/demo" className="font-bold text-emerald-700 hover:underline">
            Complete Live Demo Dekhein →
          </Link>
          <a href="tel:+916397091397" className="font-semibold text-slate-600 hover:text-slate-900">
            Call: +91 63970 91397
          </a>
        </div>
      </div>
    </div>
  );
}
