'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Papa from 'papaparse';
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
  Crown,
  CheckCircle2,
  AlertTriangle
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

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [store, setStore] = useState(null);
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'inquiries' | 'reminders' | 'settings' | 'super_admin'

  // Store Owner Data
  const [medicines, setMedicines] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [reminders, setReminders] = useState([]);

  // Super Admin Data
  const [allStores, setAllStores] = useState([]);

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

  useEffect(() => {
    initDashboard();
  }, []);

  async function initDashboard() {
    setLoading(true);
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;

    if (!user) {
      router.push('/login');
      return;
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    setProfile(prof);

    const { data: storeData } = await supabase
      .from('stores')
      .select('*')
      .eq('owner_id', user.id)
      .limit(1)
      .maybeSingle();

    if (storeData) {
      setStore(storeData);
      setSettingsForm(storeData);
      await loadStoreResources(storeData.id);
    }

    if (prof?.role === 'super_admin') {
      await loadAllStores();
      if (!storeData) setActiveTab('super_admin');
    }

    setLoading(false);
  }

  async function loadStoreResources(storeId) {
    const [{ data: meds }, { data: inqs }, { data: rems }] = await Promise.all([
      supabase.from('medicines').select('*').eq('store_id', storeId).order('name'),
      supabase.from('inquiries').select('*').eq('store_id', storeId).order('created_at', { ascending: false }),
      supabase.from('refill_reminders').select('*').eq('store_id', storeId).order('reminder_date', { ascending: true })
    ]);

    setMedicines(meds || []);
    setInquiries(inqs || []);
    setReminders(rems || []);
  }

  async function loadAllStores() {
    const { data } = await supabase
      .from('stores')
      .select('*')
      .order('created_at', { ascending: false });
    setAllStores(data || []);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  // Record UP FSDA Audit Log & Update Store Timestamp
  async function logComplianceUpdate(storeId, actionType, details, itemsAffected) {
    await Promise.all([
      supabase.from('audit_logs').insert([
        { store_id: storeId, action_type: actionType, details, items_affected: itemsAffected }
      ]),
      supabase
        .from('stores')
        .update({ last_stock_updated_at: new Date().toISOString() })
        .eq('id', storeId)
    ]);
  }

  // Single Medicine Add
  async function handleAddMedicine(e) {
    e.preventDefault();
    if (!store) return;

    const { error } = await supabase.from('medicines').insert([
      {
        store_id: store.id,
        name: medForm.name,
        salt_composition: medForm.salt_composition || null,
        manufacturer: medForm.manufacturer || null,
        batch_no: medForm.batch_no || null,
        expiry_date: medForm.expiry_date || null,
        purchase_price: Number(medForm.purchase_price || 0),
        selling_price: Number(medForm.selling_price),
        stock_qty: Number(medForm.stock_qty || 0)
      }
    ]);

    if (error) {
      alert(error.message);
      return;
    }

    await logComplianceUpdate(store.id, 'Single Medicine Added', medForm.name, 1);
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
    loadStoreResources(store.id);
  }

  async function handleDeleteMedicine(id, name) {
    await supabase.from('medicines').delete().eq('id', id);
    await logComplianceUpdate(store.id, 'Medicine Removed', name, 1);
    loadStoreResources(store.id);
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
      .filter((r) => r[colMap.name] && r[colMap.selling_price])
      .map((r) => ({
        store_id: store.id,
        name: String(r[colMap.name]).trim(),
        salt_composition: colMap.salt_composition ? String(r[colMap.salt_composition] || '').trim() : null,
        manufacturer: colMap.manufacturer ? String(r[colMap.manufacturer] || '').trim() : null,
        batch_no: colMap.batch_no ? String(r[colMap.batch_no] || '').trim() : null,
        expiry_date: colMap.expiry_date ? String(r[colMap.expiry_date] || '').trim() : null,
        purchase_price: colMap.purchase_price ? parseFloat(r[colMap.purchase_price]) || 0 : 0,
        selling_price: parseFloat(r[colMap.selling_price]) || 0,
        stock_qty: colMap.stock_qty ? parseInt(r[colMap.stock_qty], 10) || 0 : 0
      }));

    if (payload.length === 0) {
      setImportingCsv(false);
      alert('No valid medicine rows found.');
      return;
    }

    const { error } = await supabase.from('medicines').insert(payload);
    setImportingCsv(false);

    if (error) {
      alert('CSV Import Error: ' + error.message);
      return;
    }

    await logComplianceUpdate(store.id, 'CSV Bulk Stock Upload', 'Imported via Smart CSV Mapper', payload.length);
    setCsvRows([]);
    setCsvHeaders([]);
    loadStoreResources(store.id);
    alert(`${payload.length} medicines imported successfully!`);
  }

  // Inquiry Status Update
  async function updateInquiryStatus(id, status) {
    await supabase.from('inquiries').update({ status }).eq('id', id);
    loadStoreResources(store.id);
  }

  // Add 3-Day Advance Refill Reminder
  async function handleAddReminder(e) {
    e.preventDefault();
    if (!store) return;

    const { error } = await supabase.from('refill_reminders').insert([
      {
        store_id: store.id,
        customer_name: remForm.customer_name,
        customer_phone: remForm.customer_phone,
        medicine_name: remForm.medicine_name,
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
    loadStoreResources(store.id);
  }

  // 1-Click WhatsApp Reminder Link
  async function sendWhatsAppReminder(rem) {
    const cleanPhone = rem.customer_phone.replace(/\D/g, '');
    const waNumber = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
    const msg = encodeURIComponent(
      `Namaste ${rem.customer_name} ji,\n\n*${store.store_name}* se reminder: Aapki dawai *${rem.medicine_name}* agle 3 din mein khatam hone wali hai.\n\nKya hum aapke liye refill pack ready rakhein ya home delivery bhej dein? Reply karein ya call karein: ${store.phone}`
    );

    window.open(`https://wa.me/${waNumber}?text=${msg}`, '_blank');
    await supabase.from('refill_reminders').update({ is_sent: true }).eq('id', rem.id);
    loadStoreResources(store.id);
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

      if (!upErr) {
        const { data: urlData } = supabase.storage.from('pharmacy-docs').getPublicUrl(filePath);
        license_doc_url = urlData.publicUrl;
      }
    }

    const { error } = await supabase
      .from('stores')
      .update({
        store_name: settingsForm.store_name,
        store_type: settingsForm.store_type,
        address: settingsForm.address,
        city: settingsForm.city,
        phone: settingsForm.phone,
        timings: settingsForm.timings,
        drug_license_no: settingsForm.drug_license_no,
        license_expiry: settingsForm.license_expiry || null,
        license_doc_url,
        pharmacist_name: settingsForm.pharmacist_name,
        pharmacist_reg_no: settingsForm.pharmacist_reg_no
      })
      .eq('id', store.id);

    setSavingSettings(false);
    if (error) {
      alert(error.message);
      return;
    }

    await logComplianceUpdate(store.id, 'License & Store Profile Updated', 'Compliance details saved', 0);
    setLicenseFile(null);
    initDashboard();
    alert('Store compliance details updated!');
  }

  // Super Admin: Extend Subscription or Toggle Suspension
  async function extendStorePlan(targetStore, days, planName) {
    const baseDate =
      new Date(targetStore.subscription_end_date) > new Date()
        ? new Date(targetStore.subscription_end_date)
        : new Date();
    const newEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

    await supabase
      .from('stores')
      .update({
        subscription_end_date: newEnd,
        subscription_plan: planName,
        is_manually_suspended: false
      })
      .eq('id', targetStore.id);

    loadAllStores();
  }

  async function toggleSuspendStore(targetStore) {
    await supabase
      .from('stores')
      .update({ is_manually_suspended: !targetStore.is_manually_suspended })
      .eq('id', targetStore.id);

    loadAllStores();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600 font-medium">Loading Dashboard...</p>
      </div>
    );
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const isExpired = store ? new Date(store.subscription_end_date) < new Date() : false;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              <span className="font-bold text-slate-900">
                {store ? store.store_name : 'maheshwari tech solutions UP FSDA Admin'}
              </span>
              {profile?.role === 'super_admin' && (
                <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full">
                  Super Admin
                </span>
              )}
            </div>
            {store && (
              <p className="text-xs text-slate-500 mt-0.5">
                Plan valid till: {new Date(store.subscription_end_date).toLocaleDateString('en-IN')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {store && (
              <a
                href={`/${store.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3 py-2 rounded-xl hover:bg-emerald-100"
              >
                Public QR Page <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        {/* Grace Period Warning Banner */}
        {store && isExpired && (
          <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-2xl flex items-center gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <p className="font-bold">Subscription Expired (7-Day Grace Period Active)</p>
              <p className="text-xs mt-0.5">
                Please renew your plan with maheshwari tech solutions immediately to prevent automatic suspension of your counter QR portal.
              </p>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {store && (
            <>
              <button
                onClick={() => setActiveTab('inventory')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
                  activeTab === 'inventory' ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                <Package className="w-4 h-4" /> Stock & CSV ({medicines.length})
              </button>
              <button
                onClick={() => setActiveTab('inquiries')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
                  activeTab === 'inquiries' ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                <MessageSquare className="w-4 h-4" /> Inquiries ({inquiries.filter((i) => i.status === 'pending').length})
              </button>
              <button
                onClick={() => setActiveTab('reminders')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
                  activeTab === 'reminders' ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                <BellRing className="w-4 h-4" /> WhatsApp Refills ({reminders.length})
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
                  activeTab === 'settings' ? 'bg-emerald-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                <Settings className="w-4 h-4" /> License & Mode
              </button>
            </>
          )}

          {profile?.role === 'super_admin' && (
            <button
              onClick={() => setActiveTab('super_admin')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
                activeTab === 'super_admin' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              <Crown className="w-4 h-4" /> Super Admin ({allStores.length} Stores)
            </button>
          )}
        </div>

        {/* TAB 1: INVENTORY & SMART CSV UPLOADER */}
        {activeTab === 'inventory' && store && (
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
                    Upload any billing software CSV — columns auto-detect automatically.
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

                  <button
                    type="button"
                    onClick={handleConfirmCsvImport}
                    disabled={importingCsv}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl"
                  >
                    {importingCsv ? 'Importing...' : `Confirm & Import ${csvRows.length} Medicines`}
                  </button>
                </div>
              )}
            </div>

            {/* Add Single Medicine Form */}
            <form onSubmit={handleAddMedicine} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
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
                  placeholder="Purchase Price (PTR)"
                  value={medForm.purchase_price}
                  onChange={(e) => setMedForm({ ...medForm, purchase_price: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Selling Price / MRP *"
                  value={medForm.selling_price}
                  onChange={(e) => setMedForm({ ...medForm, selling_price: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="number"
                  required
                  placeholder="Stock Qty *"
                  value={medForm.stock_qty}
                  onChange={(e) => setMedForm({ ...medForm, stock_qty: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl py-2"
                >
                  Add to Stock
                </button>
              </div>
            </form>

            {/* Current Stock Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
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
                    {medicines.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{m.name}</p>
                          <p className="text-xs text-slate-500">{m.salt_composition}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {m.batch_no || '-'} | {m.expiry_date || '-'}
                        </td>
                        <td className="py-3 px-4">₹{Number(m.purchase_price || 0).toFixed(2)}</td>
                        <td className="py-3 px-4 font-bold">₹{Number(m.selling_price).toFixed(2)}</td>
                        <td className="py-3 px-4 font-semibold">{m.stock_qty}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteMedicine(m.id, m.name)}
                            className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMER INQUIRIES */}
        {activeTab === 'inquiries' && store && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">Customer Medicine Inquiries</h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-slate-500">No customer inquiries yet.</p>
            ) : (
              <div className="space-y-3">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="p-4 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {inq.customer_name} • <span className="text-emerald-700">{inq.customer_phone}</span>
                      </p>
                      <p className="text-sm text-slate-700 mt-1">{inq.medicine_requested}</p>
                      {inq.prescription_url && (
                        <a
                          href={inq.prescription_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block mt-1.5 text-xs text-blue-700 underline font-medium"
                        >
                          View Uploaded Prescription
                        </a>
                      )}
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
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 3-DAY ADVANCE WHATSAPP REFILL REMINDERS */}
        {activeTab === 'reminders' && store && (
          <div className="space-y-6">
            <form onSubmit={handleAddReminder} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">Add Patient Medicine Refill Schedule</h2>
              <p className="text-xs text-slate-500">
                System automatically highlights patients 3 days before their course finishes.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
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
                  type="number"
                  required
                  min={4}
                  placeholder="Course Days (e.g. 7 or 30)"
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
                  const isDue = rem.reminder_date <= todayStr;
                  return (
                    <div
                      key={rem.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDue && !rem.is_sent ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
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
                          Medicine: <span className="font-semibold">{rem.medicine_name}</span> ({rem.duration_days} days) • Alert Date: {rem.reminder_date}
                        </p>
                      </div>

                      <button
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
          <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">UP FSDA License & Store Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Store Name</label>
                <input
                  type="text"
                  required
                  value={settingsForm.store_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, store_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pharmacy Mode (PTR/PTC Toggle)</label>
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
                <label className="block text-xs font-semibold text-slate-600 mb-1">Drug License No. (Form 20/21)</label>
                <input
                  type="text"
                  required
                  value={settingsForm.drug_license_no}
                  onChange={(e) => setSettingsForm({ ...settingsForm, drug_license_no: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">License Expiry Date</label>
                <input
                  type="date"
                  value={settingsForm.license_expiry || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, license_expiry: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Registered Pharmacist Name</label>
                <input
                  type="text"
                  required
                  value={settingsForm.pharmacist_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pharmacist_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">UP Pharmacy Council Reg No.</label>
                <input
                  type="text"
                  required
                  value={settingsForm.pharmacist_reg_no}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pharmacist_reg_no: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Store Timings</label>
                <input
                  type="text"
                  value={settingsForm.timings || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, timings: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Upload Drug License PDF / Photo</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setLicenseFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 pt-1.5"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-6 py-2.5 rounded-xl"
            >
              {savingSettings ? 'Saving...' : 'Save Compliance Details'}
            </button>
          </form>
        )}

        {/* TAB 5: SUPER ADMIN PANEL */}
        {activeTab === 'super_admin' && profile?.role === 'super_admin' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">maheshwari tech solutions Super Admin — Client Stores</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Store & City</th>
                    <th className="py-3 px-4">Mode & DL</th>
                    <th className="py-3 px-4">Plan & Expiry</th>
                    <th className="py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allStores.map((st) => (
                    <tr key={st.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold">{st.store_name}</p>
                        <p className="text-xs text-slate-500">{st.city} • /{st.slug}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="uppercase font-semibold">{st.store_type}</p>
                        <p className="text-slate-500">{st.drug_license_no}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-semibold uppercase">{st.subscription_plan}</p>
                        <p>{new Date(st.subscription_end_date).toLocaleDateString('en-IN')}</p>
                      </td>
                      <td className="py-3 px-4 flex flex-wrap gap-2 text-xs">
                        <button
                          onClick={() => extendStorePlan(st, 30, 'monthly')}
                          className="bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1.5 rounded-lg"
                        >
                          +30 Days
                        </button>
                        <button
                          onClick={() => extendStorePlan(st, 365, 'yearly')}
                          className="bg-blue-100 text-blue-800 font-semibold px-2.5 py-1.5 rounded-lg"
                        >
                          +1 Year
                        </button>
                        <button
                          onClick={() => toggleSuspendStore(st)}
                          className={`font-semibold px-2.5 py-1.5 rounded-lg ${
                            st.is_manually_suspended ? 'bg-green-600 text-white' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {st.is_manually_suspended ? 'Activate' : 'Suspend'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}