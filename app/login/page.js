'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ShieldCheck, Lock, Mail, Store } from 'lucide-react';

function toSlug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [storeForm, setStoreForm] = useState({
    owner_name: '',
    phone: '',
    store_name: '',
    store_type: 'retail',
    address: '',
    city: 'Bareilly',
    drug_license_no: '',
    pharmacist_name: '',
    pharmacist_reg_no: ''
  });

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.push('/dashboard');
  }

  async function handleSignup(e) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: storeForm.owner_name,
          phone: storeForm.phone,
          role: 'store_owner'
        }
      }
    });

    if (error) {
      setLoading(false);
      setErrorMsg(error.message);
      return;
    }

    const userId = data.user?.id;
    if (!data.session || !userId) {
      setLoading(false);
      setErrorMsg('Account created. Check email confirmation if enabled in Supabase Auth, then log in.');
      return;
    }

    const slug = `${toSlug(storeForm.store_name)}-${Date.now().toString().slice(-4)}`;
    const { error: storeError } = await supabase.from('stores').insert([
      {
        owner_id: userId,
        slug,
        store_name: storeForm.store_name,
        store_type: storeForm.store_type,
        address: storeForm.address,
        city: storeForm.city,
        phone: storeForm.phone,
        drug_license_no: storeForm.drug_license_no,
        pharmacist_name: storeForm.pharmacist_name,
        pharmacist_reg_no: storeForm.pharmacist_reg_no,
        subscription_plan: 'trial'
      }
    ]);

    setLoading(false);
    if (storeError) {
      setErrorMsg(storeError.message);
      return;
    }
    router.push('/dashboard');
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-8">
        <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" /> UP FSDA Pharmacy Portal
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">
          {mode === 'login' ? 'Store / Admin Login' : 'Start 7-Day Pharmacy Trial'}
        </h1>

        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl mt-5">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMsg(''); }}
            className={`py-2 text-sm font-semibold rounded-lg ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setErrorMsg(''); }}
            className={`py-2 text-sm font-semibold rounded-lg ${
              mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            7-Day Trial Signup
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={mode === 'login' ? handleLogin : handleSignup} className="mt-5 space-y-3.5">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          {mode === 'signup' && (
            <div className="pt-2 space-y-3 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Owner Full Name"
                  value={storeForm.owner_name}
                  onChange={(e) => setStoreForm({ ...storeForm, owner_name: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile / WhatsApp"
                  value={storeForm.phone}
                  onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 relative">
                  <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="Medical Store Name"
                    value={storeForm.store_name}
                    onChange={(e) => setStoreForm({ ...storeForm, store_name: e.target.value })}
                    className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <select
                  value={storeForm.store_type}
                  onChange={(e) => setStoreForm({ ...storeForm, store_type: e.target.value })}
                  className="px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="retail">Retail</option>
                  <option value="hospital">Hospital</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Street Address"
                  value={storeForm.address}
                  onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="City (e.g. Bareilly)"
                  value={storeForm.city}
                  onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <input
                type="text"
                required
                placeholder="Drug License No. (Form 20 / 21)"
                value={storeForm.drug_license_no}
                onChange={(e) => setStoreForm({ ...storeForm, drug_license_no: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Pharmacist Name"
                  value={storeForm.pharmacist_name}
                  onChange={(e) => setStoreForm({ ...storeForm, pharmacist_name: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="UP Council Reg. No."
                  value={storeForm.pharmacist_reg_no}
                  onChange={(e) => setStoreForm({ ...storeForm, pharmacist_reg_no: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 rounded-xl text-sm disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Store & Start Trial'}
          </button>
        </form>
      </div>
    </div>
  );
}