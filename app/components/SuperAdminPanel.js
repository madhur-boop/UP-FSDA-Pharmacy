'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAuthHeaders } from '@/lib/authClient';
import {
  formatDateSafe,
  generateSecurePassword,
  getSubscriptionInfo,
  toWhatsAppNumber,
  validateIndianPhone,
  validateRealGmail
} from '@/lib/validation';
import {
  Search,
  RefreshCw,
  UserPlus,
  KeyRound,
  CalendarPlus,
  Copy,
  Check,
  X,
  Phone,
  Mail,
  Store,
  ExternalLink,
  AlertTriangle,
  ShieldCheck,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Clock,
  Ban,
  Eye,
  Package
} from 'lucide-react';

export default function SuperAdminPanel({ onStoresCountChange }) {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'expiring_soon' | 'expiring_7' | 'expired' | 'suspended'
  const [busyStoreId, setBusyStoreId] = useState('');

  // Read-only Store Inspector Modal State
  const [inspectOpen, setInspectOpen] = useState(false);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState('');
  const [inspectData, setInspectData] = useState(null);
  const [inspectTab, setInspectTab] = useState('stock'); // 'stock' | 'inquiries' | 'audit'

  // Create Client Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [createError, setCreateError] = useState('');
  const [clientForm, setClientForm] = useState({
    owner_name: '',
    phone: '',
    email: '',
    password: generateSecurePassword(12),
    store_name: '',
    store_type: 'retail',
    address: '',
    city: 'Budaun',
    timings: '9:00 AM - 9:00 PM',
    drug_license_no: '',
    pharmacist_name: '',
    pharmacist_reg_no: '',
    plan_type: 'monthly',
    custom_days: '45',
    custom_end_date: ''
  });

  // Customize Subscription Modal State
  const [subModalStore, setSubModalStore] = useState(null);
  const [subMode, setSubMode] = useState('preset'); // 'preset' | 'custom_days' | 'set_date'
  const [subDays, setSubDays] = useState('30');
  const [subCustomDate, setSubCustomDate] = useState('');
  const [subPlanName, setSubPlanName] = useState('monthly');
  const [savingSub, setSavingSub] = useState(false);
  const [subError, setSubError] = useState('');

  // Reset Password Modal State
  const [pwdModalStore, setPwdModalStore] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // Generated Credentials Display Modal
  const [credentialsCard, setCredentialsCard] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const fetchStores = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/stores', { headers, cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load client stores.');
      }
      const list = data.stores || [];
      setStores(list);
      if (onStoresCountChange) onStoresCountChange(list.length);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load stores.');
    } finally {
      setLoading(false);
    }
  }, [onStoresCountChange]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  // Compute Subscription KPI Analytics
  const stats = useMemo(() => {
    let total = 0;
    let activeTotal = 0;
    let activeHealthy = 0;
    let expiringSoon = 0;
    let expiring7 = 0;
    let expired = 0;
    let grace = 0;
    let suspended = 0;

    for (const st of stores) {
      total += 1;
      const info = getSubscriptionInfo(st);
      if (info.status === 'suspended') {
        suspended += 1;
      } else if (info.status === 'expired') {
        expired += 1;
        if (info.inGrace) grace += 1;
      } else if (info.status === 'expiring_soon') {
        expiringSoon += 1;
        if (info.daysRemaining !== null && info.daysRemaining <= 7) expiring7 += 1;
        activeTotal += 1;
      } else {
        activeHealthy += 1;
        activeTotal += 1;
      }
    }

    return { total, activeTotal, activeHealthy, expiringSoon, expiring7, expired, grace, suspended };
  }, [stores]);

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((st) => {
      const info = getSubscriptionInfo(st);

      if (statusFilter === 'active' && !(info.status === 'active' || info.status === 'expiring_soon')) {
        return false;
      }
      if (statusFilter === 'expiring_soon' && info.status !== 'expiring_soon') {
        return false;
      }
      if (
        statusFilter === 'expiring_7' &&
        !(info.status === 'expiring_soon' && info.daysRemaining !== null && info.daysRemaining <= 7)
      ) {
        return false;
      }
      if (statusFilter === 'expired' && info.status !== 'expired') {
        return false;
      }
      if (statusFilter === 'suspended' && info.status !== 'suspended') {
        return false;
      }

      if (!q) return true;
      return [
        st.store_name,
        st.owner_name,
        st.owner_email,
        st.owner_phone,
        st.phone,
        st.city,
        st.address,
        st.slug,
        st.drug_license_no,
        st.pharmacist_name,
        st.subscription_plan
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [stores, search, statusFilter]);

  async function openInspectStore(store) {
    setInspectOpen(true);
    setInspectLoading(true);
    setInspectError('');
    setInspectData(null);
    setInspectTab('stock');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/admin/inspect-store?store_id=${encodeURIComponent(store.id)}`,
        { headers, cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to inspect store.');
      setInspectData(data);
    } catch (err) {
      setInspectError(err.message || 'Unable to load store details.');
    } finally {
      setInspectLoading(false);
    }
  }

  function openCreateModal() {
    setCreateError('');
    setClientForm({
      owner_name: '',
      phone: '',
      email: '',
      password: generateSecurePassword(12),
      store_name: '',
      store_type: 'retail',
      address: '',
      city: 'Budaun',
      timings: '9:00 AM - 9:00 PM',
      drug_license_no: '',
      pharmacist_name: '',
      pharmacist_reg_no: '',
      plan_type: 'monthly',
      custom_days: '45',
      custom_end_date: ''
    });
    setShowCreateModal(true);
  }

  async function handleCreateClient(e) {
    e.preventDefault();
    setCreateError('');

    const gmailCheck = validateRealGmail(clientForm.email);
    if (!gmailCheck.valid) {
      setCreateError(gmailCheck.error);
      return;
    }

    const phoneCheck = validateIndianPhone(clientForm.phone);
    if (!phoneCheck.valid) {
      setCreateError(phoneCheck.error);
      return;
    }

    if (clientForm.password.length < 8) {
      setCreateError('Password kam se kam 8 characters ka hona chahiye.');
      return;
    }

    setCreatingClient(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/create-client', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...clientForm,
          email: gmailCheck.email,
          phone: phoneCheck.digits
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create client account.');
      }

      setShowCreateModal(false);
      setCredentialsCard({
        title: 'New Client Account Created',
        store_name: data.credentials.store_name,
        owner_name: data.credentials.owner_name,
        phone: data.credentials.phone,
        email: data.credentials.email,
        password: data.credentials.password,
        slug: data.credentials.slug,
        plan: data.credentials.subscription_plan,
        end_date: data.credentials.subscription_end_date
      });
      await fetchStores();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreatingClient(false);
    }
  }

  async function handleQuickSubscription(store, { action = 'extend', days, planName }) {
    setBusyStoreId(store.id);
    setErrorMsg('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/update-subscription', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          store_id: store.id,
          action,
          mode: 'add_days',
          days,
          plan_name: planName
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      await fetchStores();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyStoreId('');
    }
  }

  function openSubModal(store) {
    setSubModalStore(store);
    setSubMode('preset');
    setSubDays('30');
    setSubPlanName('monthly');
    setSubError('');
    const base =
      store.subscription_end_date && new Date(store.subscription_end_date) > new Date()
        ? new Date(store.subscription_end_date)
        : new Date();
    const defaultCustom = new Date(base.getTime() + 60 * 24 * 60 * 60 * 1000);
    setSubCustomDate(defaultCustom.toISOString().split('T')[0]);
  }

  function getSubPreviewDate() {
    if (!subModalStore) return null;
    if (subMode === 'set_date') {
      return subCustomDate ? new Date(`${subCustomDate}T23:59:59`) : null;
    }
    const now = new Date();
    const curr = subModalStore.subscription_end_date
      ? new Date(subModalStore.subscription_end_date)
      : null;
    const base = curr && !Number.isNaN(curr.getTime()) && curr > now ? curr : now;
    const days = parseInt(subDays, 10);
    if (!Number.isFinite(days) || days < 1) return null;
    return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  }

  async function handleSaveCustomSubscription(e) {
    e.preventDefault();
    if (!subModalStore) return;
    setSubError('');
    setSavingSub(true);
    try {
      const headers = await getAuthHeaders();
      const payload =
        subMode === 'set_date'
          ? {
              store_id: subModalStore.id,
              action: 'extend',
              mode: 'set_date',
              custom_end_date: subCustomDate,
              plan_name: subPlanName || 'custom'
            }
          : {
              store_id: subModalStore.id,
              action: 'extend',
              mode: 'add_days',
              days: parseInt(subDays, 10),
              plan_name: subPlanName || 'custom'
            };

      const res = await fetch('/api/admin/update-subscription', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update subscription.');
      setSubModalStore(null);
      await fetchStores();
    } catch (err) {
      setSubError(err.message);
    } finally {
      setSavingSub(false);
    }
  }

  function openResetPasswordModal(store) {
    setPwdModalStore(store);
    setResetEmail(store.owner_email || '');
    setNewPassword(generateSecurePassword(12));
    setPwdError('');
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!pwdModalStore) return;
    setPwdError('');

    const gmailCheck = validateRealGmail(resetEmail);
    if (!gmailCheck.valid) {
      setPwdError(gmailCheck.error);
      return;
    }

    if (newPassword.length < 8) {
      setPwdError('Password kam se kam 8 characters ka hona chahiye.');
      return;
    }

    setSavingPwd(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          user_id: pwdModalStore.owner_id,
          email: gmailCheck.email,
          password: newPassword
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate new password.');

      const target = pwdModalStore;
      setPwdModalStore(null);
      setCredentialsCard({
        title: 'New Password Generated',
        store_name: target.store_name,
        owner_name: target.owner_name,
        phone: target.owner_phone || target.phone,
        email: data.email || gmailCheck.email,
        password: data.password,
        slug: target.slug,
        plan: target.subscription_plan,
        end_date: target.subscription_end_date
      });
      await fetchStores();
    } catch (err) {
      setPwdError(err.message);
    } finally {
      setSavingPwd(false);
    }
  }

  async function copyText(text, fieldName) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      alert('Copy failed — please select and copy manually.');
    }
  }

  function getCredentialsShareMessage(card) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const loginUrl = origin ? `${origin}/` : '';
    const qrUrl = origin && card.slug ? `${origin}/${card.slug}` : '';
    return (
      `Namaste ${card.owner_name || 'ji'},\n\n` +
      `Aapka *UP FSDA Pharmacy Portal* account *MAHESHWARI TECH SOLUTIONS* dwara activate kar diya gaya hai.\n\n` +
      `Store: *${card.store_name}*\n` +
      `Login URL: ${loginUrl}\n` +
      `Gmail ID: ${card.email}\n` +
      `Password: ${card.password}\n` +
      (qrUrl ? `Public QR Link: ${qrUrl}\n` : '') +
      (card.end_date ? `Plan Valid Till: ${formatDateSafe(card.end_date)}\n` : '') +
      `\nKripya login karne ke baad apna password surakshit rakhein.`
    );
  }

  const previewDate = getSubPreviewDate();

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" /> Super Admin Control Panel
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2">
            MAHESHWARI TECH SOLUTIONS — Client Stores & Subscriptions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Client IDs generate karein, owner details dekhein aur Monthly / Yearly / Custom plans manage karein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchStores}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2.5 rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Create Client ID & Password
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-bold">Admin Action Error</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Subscription Analytics KPI Cards (Clickable Filters!) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          {
            key: 'all',
            label: 'Total Stores',
            value: stats.total,
            sub: 'All onboarded clients',
            color: 'bg-white border-slate-200 text-slate-900',
            activeRing: 'ring-2 ring-slate-800',
            icon: Store
          },
          {
            key: 'active',
            label: 'Active Stores',
            value: stats.activeTotal,
            sub: `${stats.activeHealthy} with >30d left`,
            color: 'bg-emerald-50 border-emerald-200 text-emerald-900',
            activeRing: 'ring-2 ring-emerald-600',
            icon: CheckCircle2
          },
          {
            key: 'expiring_soon',
            label: 'Expiring ≤ 30 Days',
            value: stats.expiringSoon,
            sub: `${stats.expiring7} urgent ≤ 7d`,
            color: 'bg-amber-50 border-amber-200 text-amber-900',
            activeRing: 'ring-2 ring-amber-600',
            icon: Clock
          },
          {
            key: 'expired',
            label: 'Expired Stores',
            value: stats.expired,
            sub: `${stats.grace} in 7d grace`,
            color: 'bg-red-50 border-red-200 text-red-900',
            activeRing: 'ring-2 ring-red-600',
            icon: AlertTriangle
          },
          {
            key: 'suspended',
            label: 'Suspended',
            value: stats.suspended,
            sub: 'Manually paused',
            color: 'bg-slate-100 border-slate-300 text-slate-900',
            activeRing: 'ring-2 ring-slate-600',
            icon: Ban
          }
        ].map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              className={`text-left rounded-2xl border p-4 transition shadow-sm ${card.color} ${
                isSelected ? card.activeRing : 'hover:opacity-95'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">
                  {card.label}
                </p>
                <Icon className="w-4 h-4 opacity-70 shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold mt-1.5">{card.value}</p>
              <p className="text-[11px] opacity-75 mt-0.5">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search store name, owner name, mobile, Gmail ID, city, DL no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            ['all', `All (${stats.total})`],
            ['active', `Active (${stats.activeTotal})`],
            ['expiring_soon', `≤30 Days (${stats.expiringSoon})`],
            ['expiring_7', `≤7 Days (${stats.expiring7})`],
            ['expired', `Expired (${stats.expired})`],
            ['suspended', `Suspended (${stats.suspended})`]
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${
                statusFilter === key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Stores Directory Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading client stores & subscription analytics...
          </div>
        ) : filteredStores.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Store className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">No stores match your filter</p>
            <p className="text-xs text-slate-500">
              Try changing the search term or click &quot;Create Client ID &amp; Password&quot; to onboard a new store.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[960px]">
              <thead className="bg-slate-100 border-b border-slate-200 text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="py-3.5 px-4">Store Details</th>
                  <th className="py-3.5 px-4">Owner & Contact</th>
                  <th className="py-3.5 px-4">Mode & License</th>
                  <th className="py-3.5 px-4">Subscription Status</th>
                  <th className="py-3.5 px-4 text-right">Manage Plan & ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStores.map((st) => {
                  const sub = getSubscriptionInfo(st);
                  const waPhone = toWhatsAppNumber(st.owner_phone || st.phone);
                  const isBusy = busyStoreId === st.id;

                  return (
                    <tr key={st.id} className="hover:bg-slate-50 align-top">
                      {/* Store Info */}
                      <td className="py-4 px-4">
                        <p className="font-bold text-slate-900 text-sm">{st.store_name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {st.address ? `${st.address}, ` : ''}
                          {st.city}
                        </p>
                        <a
                          href={`/${st.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline mt-1"
                        >
                          /{st.slug} <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>

                      {/* Owner Name, Mobile, Gmail */}
                      <td className="py-4 px-4 space-y-1">
                        <p className="font-bold text-slate-800">{st.owner_name || 'Not Set'}</p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="break-all">{st.owner_email || 'No email found'}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <a
                            href={`tel:${st.owner_phone || st.phone || ''}`}
                            className="inline-flex items-center gap-1 text-slate-700 font-semibold hover:text-emerald-700"
                          >
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {st.owner_phone || st.phone || 'N/A'}
                          </a>
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Namaste ${st.owner_name || 'ji'}, MAHESHWARI TECH SOLUTIONS se message — aapke store *${st.store_name}* ka UP FSDA portal subscription ${formatDateSafe(st.subscription_end_date)} ko expire ho raha hai.`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full hover:bg-green-100"
                            >
                              <MessageCircle className="w-3 h-3" /> WhatsApp
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Mode & License */}
                      <td className="py-4 px-4 text-xs space-y-1">
                        <span
                          className={`inline-block uppercase text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            st.store_type === 'hospital'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {st.store_type}
                        </span>
                        <p className="text-slate-700 font-medium">DL: {st.drug_license_no || 'N/A'}</p>
                        <p className="text-slate-500">
                          {st.pharmacist_name || 'N/A'}
                          {st.pharmacist_reg_no ? ` (${st.pharmacist_reg_no})` : ''}
                        </p>
                      </td>

                      {/* Subscription & Days Left */}
                      <td className="py-4 px-4 text-xs space-y-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${sub.badgeClass}`}
                        >
                          {sub.label}
                        </span>
                        <p className="text-slate-700">
                          Plan:{' '}
                          <strong className="uppercase">{st.subscription_plan || 'N/A'}</strong>
                        </p>
                        <p className="text-slate-600">
                          Valid till: <strong>{formatDateSafe(st.subscription_end_date)}</strong>
                        </p>
                        {st.last_sign_in_at && (
                          <p className="text-[11px] text-slate-400">
                            Last login: {formatDateSafe(st.last_sign_in_at, true)}
                          </p>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap justify-end gap-1.5 max-w-[260px] ml-auto">
                          <button
                            type="button"
                            onClick={() => openInspectStore(st)}
                            className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-2.5 py-1.5 rounded-lg text-[11px]"
                            title="Inspect store in read-only mode"
                          >
                            <Eye className="w-3 h-3" /> Inspect
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuickSubscription(st, { days: 30, planName: 'monthly' })
                            }
                            className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold px-2.5 py-1.5 rounded-lg text-[11px] disabled:opacity-50"
                          >
                            +1 Month
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuickSubscription(st, { days: 365, planName: 'yearly' })
                            }
                            className="bg-blue-100 hover:bg-blue-200 text-blue-900 font-bold px-2.5 py-1.5 rounded-lg text-[11px] disabled:opacity-50"
                          >
                            +1 Year
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openSubModal(st)}
                            className="inline-flex items-center gap-1 bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold px-2.5 py-1.5 rounded-lg text-[11px]"
                          >
                            <CalendarPlus className="w-3 h-3" /> Custom Plan
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openResetPasswordModal(st)}
                            className="inline-flex items-center gap-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-2.5 py-1.5 rounded-lg text-[11px]"
                          >
                            <KeyRound className="w-3 h-3" /> New Password
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              const nextAction = st.is_manually_suspended ? 'activate' : 'suspend';
                              if (
                                nextAction === 'suspend' &&
                                !window.confirm(`Suspend ${st.store_name}? Public QR portal will stop showing stock.`)
                              ) {
                                return;
                              }
                              handleQuickSubscription(st, { action: nextAction });
                            }}
                            className={`font-bold px-2.5 py-1.5 rounded-lg text-[11px] disabled:opacity-50 ${
                              st.is_manually_suspended
                                ? 'bg-green-600 hover:bg-green-700 text-white'
                                : 'bg-red-100 hover:bg-red-200 text-red-800'
                            }`}
                          >
                            {st.is_manually_suspended ? 'Activate' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: CREATE CLIENT & GENERATE ID/PASSWORD */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 relative shadow-xl my-8 max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-700" />
              Create Client Store & Generate ID / Password
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Client ki real Gmail ID daalein — password auto-generate hoga aur client turant login kar payega.
            </p>

            {createError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateClient} className="mt-5 space-y-4 text-sm">
              {/* Credentials Section */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3">
                <p className="text-xs font-bold uppercase text-emerald-800">
                  1. Login Credentials (Required)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Client Real Gmail ID *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="clientstore@gmail.com"
                      value={clientForm.email}
                      onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Generated Password (min 8 chars) *
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        required
                        minLength={8}
                        value={clientForm.password}
                        onChange={(e) => setClientForm({ ...clientForm, password: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setClientForm({ ...clientForm, password: generateSecurePassword(12) })
                        }
                        title="Generate Strong Password"
                        className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3 rounded-xl shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Auto
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Owner & Store Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.owner_name}
                    onChange={(e) => setClientForm({ ...clientForm, owner_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Mobile / WhatsApp (10 digits) *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={clientForm.phone}
                    onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medical Store Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.store_name}
                    onChange={(e) => setClientForm({ ...clientForm, store_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Store Mode *
                  </label>
                  <select
                    value={clientForm.store_type}
                    onChange={(e) => setClientForm({ ...clientForm, store_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="retail">Retail Medical Store (MRP)</option>
                    <option value="hospital">Hospital Pharmacy (PTR + PTC)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.address}
                    onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={clientForm.city}
                    onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drug License No. (Form 20/21) *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.drug_license_no}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, drug_license_no: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Store Timings
                  </label>
                  <input
                    type="text"
                    value={clientForm.timings}
                    onChange={(e) => setClientForm({ ...clientForm, timings: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pharmacist Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.pharmacist_name}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, pharmacist_name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    UP Council Reg. No. *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientForm.pharmacist_reg_no}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, pharmacist_reg_no: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              {/* Initial Subscription Plan */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <p className="text-xs font-bold uppercase text-slate-700">
                  2. Initial Subscription Plan
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={clientForm.plan_type}
                    onChange={(e) => setClientForm({ ...clientForm, plan_type: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="monthly">Monthly (30 Days)</option>
                    <option value="yearly">Yearly (365 Days)</option>
                    <option value="quarterly">Quarterly (90 Days)</option>
                    <option value="trial">Trial (7 Days)</option>
                    <option value="custom_days">Custom Days</option>
                    <option value="custom_date">Custom Expiry Date</option>
                  </select>

                  {clientForm.plan_type === 'custom_days' && (
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      required
                      placeholder="Enter days (e.g. 45)"
                      value={clientForm.custom_days}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, custom_days: e.target.value })
                      }
                      className="px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  )}
                  {clientForm.plan_type === 'custom_date' && (
                    <input
                      type="date"
                      required
                      value={clientForm.custom_end_date}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, custom_end_date: e.target.value })
                      }
                      className="px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingClient}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50"
                >
                  {creatingClient ? 'Creating Account...' : 'Create Client & Generate Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CUSTOMIZE / EXTEND SUBSCRIPTION */}
      {subModalStore && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 relative shadow-xl">
            <button
              type="button"
              onClick={() => setSubModalStore(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-purple-700" />
              Manage Subscription
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Store: <strong>{subModalStore.store_name}</strong> • Current Expiry:{' '}
              <strong>{formatDateSafe(subModalStore.subscription_end_date)}</strong>
            </p>

            {subError && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {subError}
              </div>
            )}

            <form onSubmit={handleSaveCustomSubscription} className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setSubMode('preset');
                    setSubDays('30');
                    setSubPlanName('monthly');
                  }}
                  className={`py-2 rounded-lg ${subMode === 'preset' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
                >
                  Presets
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubMode('custom_days');
                    setSubPlanName('custom');
                  }}
                  className={`py-2 rounded-lg ${subMode === 'custom_days' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
                >
                  Custom Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubMode('set_date');
                    setSubPlanName('custom');
                  }}
                  className={`py-2 rounded-lg ${subMode === 'set_date' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
                >
                  Exact Date
                </button>
              </div>

              {subMode === 'preset' && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ['7', 'trial', 'Trial (+7 Days)'],
                    ['30', 'monthly', 'Monthly (+30 Days)'],
                    ['90', 'quarterly', 'Quarterly (+90 Days)'],
                    ['365', 'yearly', 'Yearly (+365 Days)']
                  ].map(([d, p, lbl]) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setSubDays(d);
                        setSubPlanName(p);
                      }}
                      className={`p-3 rounded-xl border font-bold text-left ${
                        subDays === d && subPlanName === p
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}

              {subMode === 'custom_days' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kitne din badhane hain? (1 - 3650)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={subDays}
                    onChange={(e) => setSubDays(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
              )}

              {subMode === 'set_date' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Exact New Expiry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={subCustomDate}
                    onChange={(e) => setSubCustomDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Plan Label
                </label>
                <select
                  value={subPlanName}
                  onChange={(e) => setSubPlanName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="trial">Trial</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="half_yearly">Half Yearly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              {previewDate && !Number.isNaN(previewDate.getTime()) && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                  New Expiry Date Preview:{' '}
                  <strong className="text-sm">{formatDateSafe(previewDate.toISOString())}</strong>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubModalStore(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50"
                >
                  {savingSub ? 'Updating...' : 'Save Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: GENERATE NEW PASSWORD FOR EXISTING CLIENT */}
      {pwdModalStore && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 relative shadow-xl">
            <button
              type="button"
              onClick={() => setPwdModalStore(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-600" />
              Generate New Password
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Store: <strong>{pwdModalStore.store_name}</strong> ({pwdModalStore.owner_name})
            </p>

            {pwdError && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {pwdError}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Client Real Gmail ID *
                </label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (min 8 chars) *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateSecurePassword(12))}
                    className="inline-flex items-center gap-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 rounded-xl shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Auto
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPwdModalStore(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50"
                >
                  {savingPwd ? 'Saving...' : 'Update & Show Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: CREDENTIALS READY (COPY / WHATSAPP SHARE) */}
      {credentialsCard && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 relative shadow-xl">
            <button
              type="button"
              onClick={() => setCredentialsCard(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 mt-3">
              {credentialsCard.title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Client ab seedhe is Gmail ID aur Password se login kar sakta hai. Ye password dubara nahi dikhega — isko abhi copy/share kar lein!
            </p>

            <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Store:</span>
                <strong className="text-slate-900 text-right">{credentialsCard.store_name}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Gmail ID:</span>
                <div className="flex items-center gap-1.5">
                  <strong className="text-slate-900 break-all">{credentialsCard.email}</strong>
                  <button
                    type="button"
                    onClick={() => copyText(credentialsCard.email, 'email')}
                    className="text-emerald-700 hover:bg-emerald-50 p-1 rounded"
                  >
                    {copiedField === 'email' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Password:</span>
                <div className="flex items-center gap-1.5">
                  <code className="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded">
                    {credentialsCard.password}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(credentialsCard.password, 'pwd')}
                    className="text-emerald-700 hover:bg-emerald-50 p-1 rounded"
                  >
                    {copiedField === 'pwd' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              {credentialsCard.end_date && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Valid Till:</span>
                  <strong className="text-slate-900">
                    {formatDateSafe(credentialsCard.end_date)} ({credentialsCard.plan})
                  </strong>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => copyText(getCredentialsShareMessage(credentialsCard), 'all')}
                className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 rounded-xl"
              >
                {copiedField === 'all' ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Message
                  </>
                )}
              </button>

              <a
                href={`https://wa.me/${toWhatsAppNumber(credentialsCard.phone)}?text=${encodeURIComponent(
                  getCredentialsShareMessage(credentialsCard)
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-2.5 rounded-xl"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Send WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: READ-ONLY STORE INSPECTOR */}
      {inspectOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 relative shadow-xl my-8 max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setInspectOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full">
              <Eye className="w-3.5 h-3.5" /> Read-Only Store Inspection
            </div>

            {inspectLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading client store data...
              </div>
            ) : inspectError ? (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                {inspectError}
              </div>
            ) : inspectData?.store ? (
              <div className="mt-3 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-extrabold text-slate-900">
                      {inspectData.store.store_name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {inspectData.store.address}, {inspectData.store.city} • Owner:{' '}
                      <strong>{inspectData.store.owner_name}</strong> ({inspectData.store.owner_email || 'N/A'})
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      DL: {inspectData.store.drug_license_no || 'N/A'} • Pharmacist:{' '}
                      {inspectData.store.pharmacist_name || 'N/A'} ({inspectData.store.pharmacist_reg_no || 'N/A'})
                    </p>
                  </div>
                  <a
                    href={`/${inspectData.store.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-3 py-2 rounded-xl"
                  >
                    Open Public QR <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Medicines</p>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                      {inspectData.counts.medicines}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Inquiries</p>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                      {inspectData.counts.inquiries}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Refills</p>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                      {inspectData.counts.reminders}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
                  {[
                    ['stock', `Live Stock (${inspectData.medicines.length})`],
                    ['inquiries', `Recent Inquiries (${inspectData.inquiries.length})`],
                    ['audit', `Audit Logs (${inspectData.auditLogs.length})`]
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setInspectTab(k)}
                      className={`px-3 py-1.5 rounded-lg ${
                        inspectTab === k
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {inspectTab === 'stock' && (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-600 sticky top-0">
                        <tr>
                          <th className="py-2.5 px-3">Medicine</th>
                          <th className="py-2.5 px-3">PTR</th>
                          <th className="py-2.5 px-3">MRP/PTC</th>
                          <th className="py-2.5 px-3">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inspectData.medicines.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-500">
                              No medicines uploaded yet.
                            </td>
                          </tr>
                        ) : (
                          inspectData.medicines.map((m) => (
                            <tr key={m.id}>
                              <td className="py-2 px-3">
                                <p className="font-semibold text-slate-900">{m.name}</p>
                                <p className="text-[11px] text-slate-500">{m.salt_composition}</p>
                              </td>
                              <td className="py-2 px-3">₹{Number(m.purchase_price || 0).toFixed(2)}</td>
                              <td className="py-2 px-3 font-bold">₹{Number(m.selling_price || 0).toFixed(2)}</td>
                              <td className="py-2 px-3">{m.stock_qty}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {inspectTab === 'inquiries' && (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {inspectData.inquiries.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No inquiries yet.</p>
                    ) : (
                      inspectData.inquiries.map((inq) => (
                        <div key={inq.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                          <p className="font-bold text-slate-900">
                            {inq.customer_name} • {inq.customer_phone} ({inq.status})
                          </p>
                          <p className="text-slate-700 mt-0.5">{inq.medicine_requested}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateSafe(inq.created_at, true)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {inspectTab === 'audit' && (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {inspectData.auditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No audit logs yet.</p>
                    ) : (
                      inspectData.auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-800 flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-emerald-700" />
                              {log.action_type}
                            </p>
                            {log.details && <p className="text-slate-500 mt-0.5">{log.details}</p>}
                          </div>
                          <div className="text-right text-[11px] text-slate-500 shrink-0">
                            <p className="font-bold text-emerald-700">{log.items_affected} items</p>
                            <p>{formatDateSafe(log.created_at, true)}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
