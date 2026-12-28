'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { fetchVerifiedIdentity } from '@/lib/authClient';
import Papa from 'papaparse';
import SuperAdminShell from '@/app/components/SuperAdminShell';
import {
  formatDateSafe,
  getSubscriptionInfo,
  parseNumber,
  toWhatsAppNumber
} from '@/lib/validation';
import {
  ShieldCheck,
  Package,
  Upload,
  MessageSquare,
  BellRing,
  Settings,
  LogOut,
  Plus,
  Trash2,
  ExternalLink,
  Download,
  Send,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Check,
  X
} from 'lucide-react';

// Auto-detect CSV column headers from Marg / Vyapar / Busy / Standard CSV
function detectColumnMapping(headers) {
  const findMatch = (keywords) =>
    headers.find((h) => keywords.some((k) => h.toLowerCase().trim().includes(k))) || '';

  return {
    name: findMatch(['medicine', 'item', 'product', 'drug', 'name']),
    salt_composition: findMatch(['salt', 'composition', 'generic', 'formula']),
    manufacturer: findMatch(['company', 'mfg', 'manufacturer', 'brand']),
    batch_no: findMatch(['batch', 'lot']),
    expiry_date: findMatch(['exp', 'expiry']),
    purchase_price: findMatch(['ptr', 'purchase', 'cost', 'buy']),
    selling_price: findMatch(['mrp', 'ptc', 'selling', 'rate', 'price']),
    stock_qty: findMatch(['qty', 'stock', 'quantity', 'bal', 'available'])
  };
}

function getReminderDateFallback(rem) {
  if (rem.reminder_date) return rem.reminder_date;
  if (!rem.start_date || !rem.duration_days) return '';
  const start = new Date(rem.start_date);
  if (Number.isNaN(start.getTime())) return '';
  const days = Math.max(0, Number(rem.duration_days) - 3);
  return new Date(start.getTime() + days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
}

export default function DashboardPage() {
  const router = useRouter();
  const csvInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [identity, setIdentity] = useState(null);
  const [store, setStore] = useState(null);
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'inquiries' | 'reminders' | 'settings'

  // Store Owner Data
  const [medicines, setMedicines] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [medSearch, setMedSearch] = useState('');

  // Inline Edit Medicine State
  const [editingMedId, setEditingMedId] = useState(null);
  const [editMedValues, setEditMedValues] = useState({ selling_price: '', stock_qty: '' });

  // Single Medicine Form
  const [medForm, setMedForm] = useState({
    name: '',
    salt_composition: '',
    manufacturer: '',
    batch_no: '',
    expiry_date: '',
    purchase_price: '',
    selling_price: '',
    stock_qty: ''
  });

  // Smart CSV Uploader State
  const [csvRows, setCsvRows] = useState([]);
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [colMap, setColMap] = useState({});
  const [importingCsv, setImportingCsv] = useState(false);

  // Refill Reminder Form
  const [remForm, setRemForm] = useState({
    customer_name: '',
    customer_phone: '',
    medicine_name: '',
    start_date: new Date().toISOString().split('T')[0],
    duration_days: 30
  });

  // Store Settings Form
  const [settingsForm, setSettingsForm] = useState(null);
  const [licenseFile, setLicenseFile] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadStoreResources = useCallback(async (storeId) => {
    const [
      { data: meds, error: medsErr },
      { data: inqs, error: inqsErr },
      { data: rems, error: remsErr }
    ] = await Promise.all([
      supabase.from('medicines').select('*').eq('store_id', storeId).order('name'),
      supabase
        .from('inquiries')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false }),
      supabase
        .from('refill_reminders')
        .select('*')
        .eq('store_id', storeId)
        .order('start_date', { ascending: true })
    ]);

    if (medsErr) console.error('Medicines load error:', medsErr);
    if (inqsErr) console.error('Inquiries load error:', inqsErr);
    if (remsErr) console.error('Reminders load error:', remsErr);

    setMedicines(meds || []);
    setInquiries(inqs || []);
    setReminders(rems || []);
  }, []);

  const initDashboard = useCallback(async () => {
    setLoading(true);
    setAuthError('');

    if (!isSupabaseConfigured) {
      router.replace('/login');
      return;
    }

    // Step 1: Verify identity & role SERVER-SIDE first (bypasses RLS recursion & checks SUPER_ADMIN_EMAILS)
    let verified;
    try {
      verified = await fetchVerifiedIdentity();
    } catch (err) {
      if (err.status === 401 || /session expired/i.test(err.message)) {
        router.replace('/login');
        return;
      }
      // Show clear diagnostic error rather than silently misrouting a Super Admin into a store view
      setAuthError(err.message || 'Unable to verify your account role with the server.');
      setLoading(false);
      return;
    }

    setIdentity(verified);

    // Step 2: Super Admin NEVER loads or attaches a pharmacy store dashboard!
    if (verified.isSuperAdmin) {
      setStore(null);
      setSettingsForm(null);
      setLoading(false);
      return;
    }

    // Step 3: Store Owner loads ONLY their own assigned pharmacy store
    const { data: storeData, error: storeErr } = await supabase
      .from('stores')
      .select('*')
      .eq('owner_id', verified.user.id)
      .limit(1)
      .maybeSingle();

    if (storeErr) {
      setAuthError(`Failed to load your assigned store: ${storeErr.message}`);
      setLoading(false);
      return;
    }

    if (!storeData) {
      await supabase.auth.signOut();
      router.replace('/login');
      return;
    }

    setStore(storeData);
    setSettingsForm(storeData);
    await loadStoreResources(storeData.id);

    const urlTab =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('tab')
        : null;

    if (urlTab && ['inventory', 'inquiries', 'reminders', 'settings'].includes(urlTab)) {
      setActiveTab(urlTab);
    }

    setLoading(false);
  }, [loadStoreResources, router]);

  useEffect(() => {
    initDashboard();
  }, [initDashboard]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/');
  }

  // Record UP FSDA Audit Log & Update Store Timestamp
  async function logComplianceUpdate(storeId, actionType, details, itemsAffected) {
    const [{ error: logErr }, { error: storeErr }] = await Promise.all([
      supabase
        .from('audit_logs')
        .insert([{ store_id: storeId, action_type: actionType, details, items_affected: itemsAffected }]),
      supabase
        .from('stores')
        .update({ last_stock_updated_at: new Date().toISOString() })
        .eq('id', storeId)
    ]);

    if (logErr) console.error('Audit log error:', logErr);
    if (storeErr) console.error('Store timestamp update error:', storeErr);
  }

  // Single Medicine Add
  async function handleAddMedicine(e) {
    e.preventDefault();
    if (!store) return;

    const sellingPrice = parseNumber(medForm.selling_price);
    const purchasePrice = parseNumber(medForm.purchase_price);
    const stockQty = Math.max(0, parseInt(medForm.stock_qty, 10) || 0);

    if (!medForm.name.trim() || sellingPrice <= 0) {
      alert('Please enter a valid Medicine Name and positive MRP/Selling Price.');
      return;
    }

    const { error } = await supabase.from('medicines').insert([
      {
        store_id: store.id,
        name: medForm.name.trim(),
        salt_composition: medForm.salt_composition.trim() || null,
        manufacturer: medForm.manufacturer.trim() || null,
        batch_no: medForm.batch_no.trim() || null,
        expiry_date: medForm.expiry_date.trim() || null,
        purchase_price: Math.max(0, purchasePrice),
        selling_price: sellingPrice,
        stock_qty: stockQty
      }
    ]);

    if (error) {
      alert(error.message);
      return;
    }

    await logComplianceUpdate(store.id, 'Single Medicine Added', medForm.name.trim(), 1);
    setMedForm({
      name: '',
      salt_composition: '',
      manufacturer: '',
      batch_no: '',
      expiry_date: '',
      purchase_price: '',
      selling_price: '',
      stock_qty: ''
    });
    await loadStoreResources(store.id);
  }

  async function handleSaveInlineEdit(med) {
    const newPrice = parseNumber(editMedValues.selling_price);
    const newQty = Math.max(0, parseInt(editMedValues.stock_qty, 10) || 0);
    if (newPrice <= 0) {
      alert('Selling price must be greater than 0.');
      return;
    }

    const { error } = await supabase
      .from('medicines')
      .update({ selling_price: newPrice, stock_qty: newQty })
      .eq('id', med.id);

    if (error) {
      alert('Failed to update medicine: ' + error.message);
      return;
    }

    await logComplianceUpdate(
      store.id,
      'Medicine Stock Updated',
      `${med.name} (Qty: ${newQty}, Price: ₹${newPrice})`,
      1
    );
    setEditingMedId(null);
    await loadStoreResources(store.id);
  }

  async function handleDeleteMedicine(id, name) {
    if (!window.confirm(`Delete "${name}" from your stock list?`)) return;
    const { error } = await supabase.from('medicines').delete().eq('id', id);
    if (error) {
      alert('Failed to delete medicine: ' + error.message);
      return;
    }
    await logComplianceUpdate(store.id, 'Medicine Removed', name, 1);
    await loadStoreResources(store.id);
  }

  // Download Standard Sample CSV
  function downloadSampleCsv() {
    const sample =
      'Medicine Name,Salt,Company,Batch,Expiry,PTR,MRP,Qty\n' +
      'Dolo 650mg Tablet,Paracetamol 650mg,Micro Labs,DL2409,12/2027,22.50,30.90,120\n' +
      'Pan-D Capsule,Pantoprazole + Domperidone,Alkem,PN882,09/2027,145.00,199.00,45\n' +
      'Augmentin 625 Duo,Amoxicillin + Clavulanic Acid,GSK,AG114,06/2027,168.00,223.40,8';

    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'UP-FSDA-Sample-Stock.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Parse Uploaded CSV & Auto-Detect Columns
  function handleCsvFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields || [];
        setCsvHeaders(headers);
        setCsvRows(results.data || []);
        setColMap(detectColumnMapping(headers));
      },
      error: (err) => {
        alert('CSV Parse Error: ' + err.message);
      }
    });
  }

  async function handleConfirmCsvImport() {
    if (!store || !colMap.name || !colMap.selling_price) {
      alert('Please map at least Medicine Name and MRP/Selling Price columns.');
      return;
    }

    setImportingCsv(true);
    const payload = csvRows
      .filter((r) => r[colMap.name] && parseNumber(r[colMap.selling_price]) > 0)
      .map((r) => ({
        store_id: store.id,
        name: String(r[colMap.name]).trim(),
        salt_composition: colMap.salt_composition
          ? String(r[colMap.salt_composition] || '').trim() || null
          : null,
        manufacturer: colMap.manufacturer
          ? String(r[colMap.manufacturer] || '').trim() || null
          : null,
        batch_no: colMap.batch_no ? String(r[colMap.batch_no] || '').trim() || null : null,
        expiry_date: colMap.expiry_date
          ? String(r[colMap.expiry_date] || '').trim() || null
          : null,
        purchase_price: colMap.purchase_price ? Math.max(0, parseNumber(r[colMap.purchase_price])) : 0,
        selling_price: parseNumber(r[colMap.selling_price]),
        stock_qty: colMap.stock_qty ? Math.max(0, Math.round(parseNumber(r[colMap.stock_qty]))) : 0
      }));

    if (payload.length === 0) {
      setImportingCsv(false);
      alert('No valid medicine rows found. Check your MRP/Selling Price column mapping.');
      return;
    }

    const { error } = await supabase.from('medicines').insert(payload);
    setImportingCsv(false);

    if (error) {
      alert('CSV Import Error: ' + error.message);
      return;
    }

    await logComplianceUpdate(
      store.id,
      'CSV Bulk Stock Upload',
      'Imported via Smart CSV Mapper',
      payload.length
    );
    setCsvRows([]);
    setCsvHeaders([]);
    if (csvInputRef.current) csvInputRef.current.value = '';
    await loadStoreResources(store.id);
    alert(`${payload.length} medicines imported successfully!`);
  }

  // Inquiry Status Update
  async function updateInquiryStatus(id, status) {
    const { error } = await supabase.from('inquiries').update({ status }).eq('id', id);
    if (error) {
      alert('Failed to update inquiry status: ' + error.message);
      return;
    }
    await loadStoreResources(store.id);
  }

  // Add 3-Day Advance Refill Reminder
  async function handleAddReminder(e) {
    e.preventDefault();
    if (!store) return;

    const { error } = await supabase.from('refill_reminders').insert([
      {
        store_id: store.id,
        customer_name: remForm.customer_name.trim(),
        customer_phone: remForm.customer_phone.trim(),
        medicine_name: remForm.medicine_name.trim(),
        start_date: remForm.start_date,
        duration_days: Number(remForm.duration_days)
      }
    ]);

    if (error) {
      alert(error.message);
      return;
    }

    setRemForm({
      customer_name: '',
      customer_phone: '',
      medicine_name: '',
      start_date: new Date().toISOString().split('T')[0],
      duration_days: 30
    });
    await loadStoreResources(store.id);
  }

  // 1-Click WhatsApp Reminder Link
  async function sendWhatsAppReminder(rem) {
    const waNumber = toWhatsAppNumber(rem.customer_phone);
    if (!waNumber) {
      alert('Invalid customer WhatsApp number.');
      return;
    }

    const msg = encodeURIComponent(
      `Namaste ${rem.customer_name} ji,\n\n*${store.store_name}* se reminder: Aapki dawai *${rem.medicine_name}* agle 3 din mein khatam hone wali hai.\n\nKya hum aapke liye refill pack ready rakhein ya home delivery bhej dein? Reply karein ya call karein: ${store.phone}`
    );

    window.open(`https://wa.me/${waNumber}?text=${msg}`, '_blank', 'noopener,noreferrer');
    const { error } = await supabase
      .from('refill_reminders')
      .update({ is_sent: true })
      .eq('id', rem.id);
    if (error) {
      console.error('Reminder update failed:', error);
    }
    await loadStoreResources(store.id);
  }

  // Save Store Compliance Settings
  async function handleSaveSettings(e) {
    e.preventDefault();
    if (!store || !settingsForm) return;
    setSavingSettings(true);

    let license_doc_url = settingsForm.license_doc_url;
    if (licenseFile) {
      const ext = licenseFile.name.split('.').pop();
      const filePath = `licenses/${store.id}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('pharmacy-docs')
        .upload(filePath, licenseFile);

      if (upErr) {
        setSavingSettings(false);
        alert('License file upload failed: ' + upErr.message);
        return;
      }

      const { data: urlData } = supabase.storage.from('pharmacy-docs').getPublicUrl(filePath);
      license_doc_url = urlData.publicUrl;
    }

    const { error } = await supabase
      .from('stores')
      .update({
        store_name: settingsForm.store_name.trim(),
        store_type: settingsForm.store_type,
        address: settingsForm.address.trim(),
        city: settingsForm.city.trim(),
        phone: settingsForm.phone.trim(),
        timings: settingsForm.timings || null,
        drug_license_no: settingsForm.drug_license_no.trim(),
        license_expiry: settingsForm.license_expiry || null,
        license_doc_url,
        pharmacist_name: settingsForm.pharmacist_name.trim(),
        pharmacist_reg_no: settingsForm.pharmacist_reg_no.trim()
      })
      .eq('id', store.id);

    setSavingSettings(false);
    if (error) {
      alert(error.message);
      return;
    }

    await logComplianceUpdate(
      store.id,
      'License & Store Profile Updated',
      'Compliance details saved',
      0
    );
    setLicenseFile(null);
    await initDashboard();
    alert('Store compliance details updated!');
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600 font-medium">Loading Dashboard...</p>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white border border-red-200 rounded-2xl p-6 max-w-md w-full text-center space-y-3 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-lg font-extrabold text-slate-900">Verification Error</h1>
          <p className="text-xs text-red-700 leading-relaxed">{authError}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={initDashboard}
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

  // Dedicated Super Admin Panel — NEVER shows pharmacy store tabs or demo store
  if (identity?.isSuperAdmin) {
    return <SuperAdminShell identity={identity} />;
  }

  if (!store) {
    return null;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const subInfo = getSubscriptionInfo(store);
  const filteredMeds = medicines.filter((m) => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name?.toLowerCase().includes(q) ||
      m.salt_composition?.toLowerCase().includes(q) ||
      m.manufacturer?.toLowerCase().includes(q) ||
      m.batch_no?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Store Owner Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              <span className="font-extrabold text-slate-900">{store.store_name}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan valid till:{' '}
              <strong className="text-slate-700">
                {formatDateSafe(store.subscription_end_date)}
              </strong>{' '}
              • <span className="font-semibold">{subInfo.label}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/${store.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3 py-2 rounded-xl hover:bg-emerald-100"
            >
              Public QR Page <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        {/* Subscription Warning Banner */}
        {(subInfo.isExpired || subInfo.isExpiringSoon || subInfo.status === 'suspended') && (
          <div
            className={`p-4 rounded-2xl flex items-start gap-3 text-sm border ${
              subInfo.isExpiringSoon
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {subInfo.status === 'suspended'
                  ? 'Store Portal Suspended by Admin'
                  : subInfo.isExpiringSoon
                    ? `Subscription Expiring Soon (${subInfo.daysRemaining} Days Left)`
                    : subInfo.inGrace
                      ? 'Subscription Expired (7-Day Grace Period Active)'
                      : 'Subscription Expired — Public QR Portal Locked'}
              </p>
              <p className="text-xs mt-0.5">
                Please contact <strong>MAHESHWARI TECH SOLUTIONS</strong> (+91 63970 91397) to renew your plan and keep your counter QR portal active.
              </p>
            </div>
          </div>
        )}

        {/* Store Owner Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === 'inventory'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            <Package className="w-4 h-4" /> Stock &amp; CSV ({medicines.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === 'inquiries'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Inquiries (
            {inquiries.filter((i) => i.status === 'pending').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reminders')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === 'reminders'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            <BellRing className="w-4 h-4" /> WhatsApp Refills ({reminders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === 'settings'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            <Settings className="w-4 h-4" /> License &amp; Mode
          </button>
        </div>

        {/* TAB 1: INVENTORY & SMART CSV UPLOADER */}
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            {/* Smart CSV Bulk Importer */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Upload className="w-4 h-4 text-emerald-700" />
                    Smart Bulk CSV Stock Upload (Marg / Vyapar / Busy / Excel)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload any billing software CSV — columns auto-detect automatically (currency symbols like ₹ are cleaned safely).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="inline-flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-3 py-2 rounded-xl"
                >
                  <Download className="w-3.5 h-3.5" /> Download Sample CSV
                </button>
              </div>

              <div className="mt-4">
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCsvFileSelect}
                  className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100"
                />
              </div>

              {csvHeaders.length > 0 && (
                <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                  <p className="text-xs font-bold uppercase text-slate-700">
                    Verify Auto-Detected Columns ({csvRows.length} rows ready)
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    {[
                      ['name', 'Medicine Name *'],
                      ['salt_composition', 'Salt / Composition'],
                      ['manufacturer', 'Company / Mfg'],
                      ['batch_no', 'Batch No.'],
                      ['expiry_date', 'Expiry'],
                      ['purchase_price', 'PTR (Purchase)'],
                      ['selling_price', 'MRP / PTC *'],
                      ['stock_qty', 'Stock Qty']
                    ].map(([key, label]) => (
                      <div key={key}>
                        <label className="block font-semibold text-slate-600 mb-1">{label}</label>
                        <select
                          value={colMap[key] || ''}
                          onChange={(e) => setColMap({ ...colMap, [key]: e.target.value })}
                          className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="">-- Skip --</option>
                          {csvHeaders.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  {colMap.name && colMap.selling_price && csvRows.length > 0 && (
                    <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-100 text-slate-600">
                          <tr>
                            <th className="py-2 px-3">Medicine (Preview)</th>
                            <th className="py-2 px-3">PTR</th>
                            <th className="py-2 px-3">MRP/PTC</th>
                            <th className="py-2 px-3">Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {csvRows.slice(0, 3).map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-medium">{row[colMap.name]}</td>
                              <td className="py-2 px-3">
                                ₹{colMap.purchase_price ? parseNumber(row[colMap.purchase_price]).toFixed(2) : '0.00'}
                              </td>
                              <td className="py-2 px-3 font-bold">
                                ₹{parseNumber(row[colMap.selling_price]).toFixed(2)}
                              </td>
                              <td className="py-2 px-3">
                                {colMap.stock_qty ? Math.round(parseNumber(row[colMap.stock_qty])) : 0}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmCsvImport}
                      disabled={importingCsv}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl disabled:opacity-50"
                    >
                      {importingCsv ? 'Importing...' : `Confirm & Import ${csvRows.length} Medicines`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCsvRows([]);
                        setCsvHeaders([]);
                        if (csvInputRef.current) csvInputRef.current.value = '';
                      }}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Add Single Medicine Form */}
            <form
              onSubmit={handleAddMedicine}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-700" /> Add Single Medicine
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Medicine Name *"
                  value={medForm.name}
                  onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Salt / Composition"
                  value={medForm.salt_composition}
                  onChange={(e) => setMedForm({ ...medForm, salt_composition: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Company / Manufacturer"
                  value={medForm.manufacturer}
                  onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Batch No."
                  value={medForm.batch_no}
                  onChange={(e) => setMedForm({ ...medForm, batch_no: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Expiry (MM/YYYY)"
                  value={medForm.expiry_date}
                  onChange={(e) => setMedForm({ ...medForm, expiry_date: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Purchase Price (PTR)"
                  value={medForm.purchase_price}
                  onChange={(e) => setMedForm({ ...medForm, purchase_price: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="Selling Price / MRP *"
                  value={medForm.selling_price}
                  onChange={(e) => setMedForm({ ...medForm, selling_price: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="Stock Qty *"
                  value={medForm.stock_qty}
                  onChange={(e) => setMedForm({ ...medForm, stock_qty: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <button
                type="submit"
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl px-6 py-2.5"
              >
                Add to Stock
              </button>
            </form>

            {/* Current Stock Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-800">
                  Live Stock Inventory ({filteredMeds.length} items)
                </h3>
                <input
                  type="text"
                  placeholder="Filter stock by name, salt, batch..."
                  value={medSearch}
                  onChange={(e) => setMedSearch(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs w-full sm:w-64"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-xs uppercase text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Medicine</th>
                      <th className="py-3 px-4">Batch / Exp</th>
                      <th className="py-3 px-4">PTR</th>
                      <th className="py-3 px-4">MRP / PTC</th>
                      <th className="py-3 px-4">Qty</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMeds.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                          No medicines in stock yet. Add one above or import via CSV.
                        </td>
                      </tr>
                    ) : (
                      filteredMeds.map((m) => {
                        const isEditing = editingMedId === m.id;
                        return (
                          <tr key={m.id}>
                            <td className="py-3 px-4">
                              <p className="font-semibold">{m.name}</p>
                              <p className="text-xs text-slate-500">{m.salt_composition}</p>
                              {m.manufacturer && (
                                <p className="text-[11px] text-slate-400">{m.manufacturer}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {m.batch_no || '-'} | {m.expiry_date || '-'}
                            </td>
                            <td className="py-3 px-4">₹{Number(m.purchase_price || 0).toFixed(2)}</td>
                            <td className="py-3 px-4 font-bold">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  value={editMedValues.selling_price}
                                  onChange={(e) =>
                                    setEditMedValues({
                                      ...editMedValues,
                                      selling_price: e.target.value
                                    })
                                  }
                                  className="w-20 px-2 py-1 border border-emerald-400 rounded-lg text-xs"
                                />
                              ) : (
                                `₹${Number(m.selling_price).toFixed(2)}`
                              )}
                            </td>
                            <td className="py-3 px-4 font-semibold">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="0"
                                  value={editMedValues.stock_qty}
                                  onChange={(e) =>
                                    setEditMedValues({
                                      ...editMedValues,
                                      stock_qty: e.target.value
                                    })
                                  }
                                  className="w-16 px-2 py-1 border border-emerald-400 rounded-lg text-xs"
                                />
                              ) : (
                                m.stock_qty
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveInlineEdit(m)}
                                      className="text-emerald-700 hover:bg-emerald-50 p-1.5 rounded-lg"
                                      title="Save"
                                    >
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingMedId(null)}
                                      className="text-slate-500 hover:bg-slate-100 p-1.5 rounded-lg"
                                      title="Cancel"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMedId(m.id);
                                      setEditMedValues({
                                        selling_price: String(m.selling_price),
                                        stock_qty: String(m.stock_qty)
                                      });
                                    }}
                                    className="text-slate-600 hover:bg-slate-100 p-1.5 rounded-lg"
                                    title="Edit Price/Qty"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMedicine(m.id, m.name)}
                                  className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg"
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMER INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">Customer Medicine Inquiries</h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-slate-500">No customer inquiries yet.</p>
            ) : (
              <div className="space-y-3">
                {inquiries.map((inq) => {
                  const waPhone = toWhatsAppNumber(inq.customer_phone);
                  return (
                    <div
                      key={inq.id}
                      className="p-4 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">
                          {inq.customer_name} •{' '}
                          <span className="text-emerald-700">{inq.customer_phone}</span>
                        </p>
                        <p className="text-sm text-slate-700">{inq.medicine_requested}</p>
                        <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                          <span className="text-slate-400">
                            {formatDateSafe(inq.created_at, true)}
                          </span>
                          {inq.prescription_url && (
                            <a
                              href={inq.prescription_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-700 underline font-medium"
                            >
                              View Prescription
                            </a>
                          )}
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Namaste ${inq.customer_name} ji, ${store.store_name} se aapki medicine inquiry ke bare mein reply.`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-green-700 font-semibold hover:underline"
                            >
                              Reply on WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                      <select
                        value={inq.status}
                        onChange={(e) => updateInquiryStatus(inq.id, e.target.value)}
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold bg-slate-50"
                      >
                        <option value="pending">Pending</option>
                        <option value="available">Available</option>
                        <option value="delivered">Delivered</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 3-DAY ADVANCE WHATSAPP REFILL REMINDERS */}
        {activeTab === 'reminders' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddReminder}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-bold text-slate-900">
                Add Patient Medicine Refill Schedule
              </h2>
              <p className="text-xs text-slate-500">
                System automatically highlights patients 3 days before their course finishes.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Patient Name"
                  value={remForm.customer_name}
                  onChange={(e) => setRemForm({ ...remForm, customer_name: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp Number"
                  value={remForm.customer_phone}
                  onChange={(e) => setRemForm({ ...remForm, customer_phone: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Medicine Name"
                  value={remForm.medicine_name}
                  onChange={(e) => setRemForm({ ...remForm, medicine_name: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="date"
                  required
                  title="Course Start Date"
                  value={remForm.start_date}
                  onChange={(e) => setRemForm({ ...remForm, start_date: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  required
                  min={4}
                  placeholder="Course Days"
                  value={remForm.duration_days}
                  onChange={(e) => setRemForm({ ...remForm, duration_days: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl py-2"
                >
                  Save Reminder
                </button>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-slate-900">Scheduled Refill Alerts</h3>
              {reminders.length === 0 ? (
                <p className="text-sm text-slate-500">No refill reminders added yet.</p>
              ) : (
                reminders.map((rem) => {
                  const alertDate = getReminderDateFallback(rem);
                  const isDue = alertDate && alertDate <= todayStr;
                  return (
                    <div
                      key={rem.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDue && !rem.is_sent
                          ? 'bg-amber-50 border-amber-300'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-slate-900">{rem.customer_name}</p>
                          {isDue && !rem.is_sent && (
                            <span className="bg-amber-200 text-amber-900 text-[11px] font-bold px-2 py-0.5 rounded-full">
                              Due Now (3 Days Left)
                            </span>
                          )}
                          {rem.is_sent && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Sent
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          Medicine: <span className="font-semibold">{rem.medicine_name}</span> (
                          {rem.duration_days} days) • Alert Date:{' '}
                          {alertDate ? formatDateSafe(alertDate) : 'N/A'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => sendWhatsAppReminder(rem)}
                        className="inline-flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" /> Send WhatsApp
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 4: LICENSE & STORE SETTINGS */}
        {activeTab === 'settings' && settingsForm && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">UP FSDA License &amp; Store Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.store_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, store_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pharmacy Mode (PTR/PTC Toggle)
                </label>
                <select
                  value={settingsForm.store_type}
                  onChange={(e) => setSettingsForm({ ...settingsForm, store_type: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="retail">Retail Medical Store (Show MRP)</option>
                  <option value="hospital">Hospital Pharmacy (Show PTR + PTC/MRP)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.address || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={settingsForm.city || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Store Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  value={settingsForm.phone || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Store Timings
                </label>
                <input
                  type="text"
                  value={settingsForm.timings || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, timings: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Drug License No. (Form 20/21)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.drug_license_no}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, drug_license_no: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  License Expiry Date
                </label>
                <input
                  type="date"
                  value={settingsForm.license_expiry || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, license_expiry: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Registered Pharmacist Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.pharmacist_name}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, pharmacist_name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  UP Pharmacy Council Reg No.
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.pharmacist_reg_no}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, pharmacist_reg_no: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Upload Drug License PDF / Photo
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setLicenseFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 pt-1"
                />
                {settingsForm.license_doc_url && (
                  <a
                    href={settingsForm.license_doc_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline mt-2"
                  >
                    View Current Uploaded License <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-50"
            >
              {savingSettings ? 'Saving...' : 'Save Compliance Details'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
