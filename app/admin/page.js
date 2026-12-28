'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { isSupabaseConfigured } from '@/lib/supabase';
import { fetchVerifiedIdentity } from '@/lib/authClient';
import SuperAdminShell from '@/app/components/SuperAdminShell';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

export default function AdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const initAdmin = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');

    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables.'
      );
      setLoading(false);
      return;
    }

    try {
      const id = await fetchVerifiedIdentity();
      if (!id.isSuperAdmin) {
        // Store owners can never access /admin
        router.replace('/dashboard');
        return;
      }
      setIdentity(id);
    } catch (err) {
      if (err.status === 401 || /session expired/i.test(err.message)) {
        router.replace('/login');
        return;
      }
      setErrorMsg(err.message || 'Unable to verify Super Admin access.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    initAdmin();
  }, [initAdmin]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-700 mx-auto animate-pulse" />
          <p className="text-slate-600 font-medium text-sm">Verifying Super Admin Access...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !identity) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white border border-red-200 rounded-2xl p-6 max-w-md w-full text-center space-y-3 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-lg font-extrabold text-slate-900">Admin Access Error</h1>
          <p className="text-xs text-red-700">{errorMsg}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={initAdmin}
              className="bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl"
            >
              Retry
            </button>
            <Link
              href="/login"
              className="bg-slate-100 text-slate-800 text-xs font-bold px-4 py-2 rounded-xl"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <SuperAdminShell identity={identity} />;
}
