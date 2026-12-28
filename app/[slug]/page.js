'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { QRCodeCanvas } from 'qrcode.react';
import { formatDateSafe, getSubscriptionInfo, validateIndianPhone } from '@/lib/validation';
import {
  ShieldCheck,
  Search,
  Clock,
  MapPin,
  Phone,
  UserCheck,
  FileText,
  QrCode,
  Send,
  AlertTriangle,
  CheckCircle2,
  Package,
  Download,
  X
} from 'lucide-react';

// Only select public-facing columns so private owner fields (e.g. Gmail ID, owner_id) are never exposed.
const PUBLIC_STORE_COLUMNS = [
  'id',
  'slug',
  'store_name',
  'store_type',
  'address',
  'city',
  'phone',
  'timings',
  'drug_license_no',
  'license_expiry',
  'license_doc_url',
  'pharmacist_name',
  'pharmacist_reg_no',
  'last_stock_updated_at',
  'subscription_end_date',
  'is_manually_suspended'
].join(', ');

export default function PublicStorePage() {
  const params = useParams();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

  const [store, setStore] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('stock'); // 'stock' | 'audit'
  const [showQrModal, setShowQrModal] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  // Inquiry Form State
  const [inquiryForm, setInquiryForm] = useState({
    customer_name: '',
    customer_phone: '',
    medicine_requested: ''
  });
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(false);
  const [inquiryError, setInquiryError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUrl(window.location.href);
    }
  }, [slug]);

  const fetchStoreData = useCallback(async (currentSlug) => {
    setLoading(true);
    setFetchError('');

    if (!isSupabaseConfigured) {
      setFetchError('Portal is not configured with Supabase credentials yet.');
      setLoading(false);
      return;
    }

    const cleanSlug = decodeURIComponent(String(currentSlug || ''))
      .trim()
      .toLowerCase();

    const { data: storeData, error } = await supabase
      .from('stores')
      .select(PUBLIC_STORE_COLUMNS)
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (error || !storeData) {
      setFetchError(error?.message || `No store found for slug: ${cleanSlug}`);
      setStore(null);
      setMedicines([]);
      setAuditLogs([]);
      setLoading(false);
      return;
    }

    setStore(storeData);

    const [{ data: medsData, error: medsError }, { data: logsData, error: logsError }] =
      await Promise.all([
        supabase
          .from('medicines')
          .select('*')
          .eq('store_id', storeData.id)
          .order('name', { ascending: true }),
        supabase
          .from('audit_logs')
          .select('*')
          .eq('store_id', storeData.id)
          .order('created_at', { ascending: false })
          .limit(10)
      ]);

    if (medsError) console.error('Medicines fetch failed:', medsError);
    if (logsError) console.error('Audit logs fetch failed:', logsError);

    setMedicines(medsData || []);
    setAuditLogs(logsData || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (slug) {
      fetchStoreData(slug);
    } else {
      setLoading(false);
    }
  }, [slug, fetchStoreData]);

  const filteredMedicines = medicines.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      m.name?.toLowerCase().includes(q) ||
      m.salt_composition?.toLowerCase().includes(q) ||
      m.manufacturer?.toLowerCase().includes(q)
    );
  });

  async function handleInquirySubmit(e) {
    e.preventDefault();
    if (!store) return;
    setInquiryError('');

    const phoneCheck = validateIndianPhone(inquiryForm.customer_phone);
    if (!phoneCheck.valid) {
      setInquiryError(phoneCheck.error);
      return;
    }

    setSubmittingInquiry(true);

    let prescription_url = null;
    if (prescriptionFile) {
      const fileExt = prescriptionFile.name.split('.').pop();
      const fileName = `prescriptions/${store.id}-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('pharmacy-docs')
        .upload(fileName, prescriptionFile);

      if (uploadError) {
        setSubmittingInquiry(false);
        setInquiryError('Prescription upload failed: ' + uploadError.message);
        return;
      }

      const { data: urlData } = supabase.storage.from('pharmacy-docs').getPublicUrl(fileName);
      prescription_url = urlData.publicUrl;
    }

    const { error } = await supabase.from('inquiries').insert([
      {
        store_id: store.id,
        customer_name: inquiryForm.customer_name.trim(),
        customer_phone: phoneCheck.digits,
        medicine_requested: inquiryForm.medicine_requested.trim(),
        prescription_url
      }
    ]);

    setSubmittingInquiry(false);
    if (!error) {
      setInquirySuccess(true);
      setInquiryForm({ customer_name: '', customer_phone: '', medicine_requested: '' });
      setPrescriptionFile(null);
      setTimeout(() => setInquirySuccess(false), 5000);
    } else {
      setInquiryError('Failed to submit inquiry: ' + error.message);
    }
  }

  function downloadQR() {
    const canvas = document.getElementById('store-qr-canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    downloadLink.href = pngUrl;
    downloadLink.download = `${store.slug}-UP-FSDA-QR.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-600 font-medium">Loading UP FSDA Pharmacy Portal...</p>
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md text-center space-y-3">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Pharmacy Portal Not Found</h1>
          <p className="text-slate-600 text-sm">
            Please verify the QR code or URL. No registered medical store exists at this link.
          </p>
          {fetchError && <p className="text-[11px] text-slate-400 break-all">{fetchError}</p>}
          <div className="pt-2 flex justify-center gap-2">
            <Link
              href="/"
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
            >
              Go to Login / Home
            </Link>
            <Link
              href="/demo"
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-xl"
            >
              View Demo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const subInfo = getSubscriptionInfo(store);

  // LOCKED / SUSPENDED SCREEN
  if (subInfo.isLocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-md border-t-4 border-red-600 max-w-md text-center">
          <AlertTriangle className="w-14 h-14 text-red-600 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-900">{store.store_name}</h1>
          <p className="text-xs text-slate-500 mt-1">
            {store.address}, {store.city}
          </p>
          <div className="mt-5 p-4 bg-red-50 rounded-xl border border-red-200">
            <p className="text-red-800 font-semibold text-sm">
              Store Compliance Portal Temporarily Suspended
            </p>
            <p className="text-red-600 text-xs mt-1">
              Public stock &amp; license portal is inactive due to subscription renewal pending. Please contact the store owner.
            </p>
          </div>
          <p className="text-[11px] text-slate-400 mt-5">
            Powered by <strong>MAHESHWARI TECH SOLUTIONS</strong>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Top UP FSDA Compliance Banner */}
      <div className="bg-emerald-900 text-white text-xs py-2 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            UP FSDA Public Disclosure Portal •{' '}
            {store.store_type === 'hospital'
              ? 'Hospital Pharmacy Mode (PTR/PTC Enabled)'
              : 'Retail Pharmacy Mode'}
          </span>
          <span className="text-emerald-200">
            Stock Updated: {formatDateSafe(store.last_stock_updated_at, true)}
          </span>
        </div>
      </div>

      {/* Store Header & Mandatory Details */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                  {store.store_name}
                </h1>
                <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                  Verified Store
                </span>
              </div>
              <div className="mt-2 space-y-1 text-sm text-slate-600">
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                  {store.address}, {store.city}
                </p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-700" />
                    {store.timings || 'N/A'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-emerald-700" />
                    {store.phone}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition shrink-0"
            >
              <QrCode className="w-4 h-4" />
              Counter QR Code
            </button>
          </div>

          {/* Mandatory License & Pharmacist Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" /> Drug License (Form 20 / 21)
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {store.drug_license_no}
                  </p>
                  {store.license_expiry && (
                    <p className="text-xs text-slate-600 mt-0.5">
                      Valid Upto: {formatDateSafe(store.license_expiry)}
                    </p>
                  )}
                </div>
                {store.license_doc_url && (
                  <a
                    href={store.license_doc_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs bg-white border border-emerald-300 text-emerald-800 font-medium px-3 py-1.5 rounded-lg hover:bg-emerald-100 shrink-0"
                  >
                    View License
                  </a>
                )}
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" /> Registered Pharmacist on Duty
              </p>
              <p className="text-base font-bold text-slate-900 mt-1">{store.pharmacist_name}</p>
              <p className="text-xs text-slate-600 mt-0.5">
                UP Pharmacy Council Reg No:{' '}
                <span className="font-semibold">{store.pharmacist_reg_no}</span>
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 mt-6 space-y-8">
        <div className="flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === 'stock'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Live Medicine Stock ({medicines.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === 'audit'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            FSDA Weekly Audit Log
          </button>
        </div>

        {activeTab === 'stock' ? (
          <section className="space-y-4">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search medicine name, salt composition, or company..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-xs uppercase text-slate-600">
                      <th className="py-3.5 px-4">Medicine &amp; Salt</th>
                      <th className="py-3.5 px-4">Batch / Exp</th>
                      {store.store_type === 'hospital' && (
                        <th className="py-3.5 px-4">Purchase (PTR)</th>
                      )}
                      <th className="py-3.5 px-4">
                        {store.store_type === 'hospital' ? 'Selling (PTC/MRP)' : 'MRP'}
                      </th>
                      <th className="py-3.5 px-4">Availability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredMedicines.length === 0 ? (
                      <tr>
                        <td
                          colSpan={store.store_type === 'hospital' ? 5 : 4}
                          className="py-8 text-center text-slate-500"
                        >
                          No matching medicines found in stock. Use the inquiry form below to request.
                        </td>
                      </tr>
                    ) : (
                      filteredMedicines.map((med) => (
                        <tr key={med.id} className="hover:bg-slate-50">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{med.name}</p>
                            {med.salt_composition && (
                              <p className="text-xs text-slate-500">{med.salt_composition}</p>
                            )}
                            {med.manufacturer && (
                              <p className="text-[11px] text-slate-400">{med.manufacturer}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            <p>Batch: {med.batch_no || 'N/A'}</p>
                            <p>Exp: {med.expiry_date || 'N/A'}</p>
                          </td>
                          {store.store_type === 'hospital' && (
                            <td className="py-3.5 px-4 font-medium text-slate-700">
                              ₹{Number(med.purchase_price || 0).toFixed(2)}
                            </td>
                          )}
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            ₹{Number(med.selling_price).toFixed(2)}
                          </td>
                          <td className="py-3.5 px-4">
                            {med.stock_qty > 10 ? (
                              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                                In Stock ({med.stock_qty})
                              </span>
                            ) : med.stock_qty > 0 ? (
                              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                                Low Stock ({med.stock_qty})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                                Out of Stock
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-emerald-700" />
              Stock &amp; Compliance Update History
            </h2>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No update logs recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{log.action_type}</p>
                      {log.details && <p className="text-xs text-slate-500">{log.details}</p>}
                    </div>
                    <div className="text-right text-xs text-slate-500 shrink-0 ml-3">
                      <p className="font-semibold text-emerald-700">{log.items_affected} items</p>
                      <p>{formatDateSafe(log.created_at, true)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Customer Medicine Inquiry / Prescription Order Box */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Need a Medicine or Home Delivery?</h2>
          <p className="text-xs text-slate-500 mt-1">
            Send an inquiry directly to {store.store_name}. Upload prescription if required.
          </p>

          {inquirySuccess && (
            <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Your medicine inquiry has been sent! The pharmacy will contact you shortly.
            </div>
          )}

          {inquiryError && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs">
              {inquiryError}
            </div>
          )}

          <form onSubmit={handleInquirySubmit} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Your Name"
              value={inquiryForm.customer_name}
              onChange={(e) => setInquiryForm({ ...inquiryForm, customer_name: e.target.value })}
              className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
            />
            <input
              type="tel"
              required
              placeholder="10-digit WhatsApp / Mobile Number"
              value={inquiryForm.customer_phone}
              onChange={(e) => setInquiryForm({ ...inquiryForm, customer_phone: e.target.value })}
              className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Medicine names & quantity needed..."
              value={inquiryForm.medicine_requested}
              onChange={(e) =>
                setInquiryForm({ ...inquiryForm, medicine_requested: e.target.value })
              }
              className="md:col-span-2 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
            />
            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="text-xs text-slate-600 flex items-center gap-2 cursor-pointer">
                <span className="bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-lg font-medium">
                  Upload Prescription (Optional)
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <span className="truncate max-w-[180px]">
                  {prescriptionFile ? prescriptionFile.name : 'No file chosen'}
                </span>
              </label>

              <button
                type="submit"
                disabled={submittingInquiry}
                className="inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {submittingInquiry ? 'Sending...' : 'Send Medicine Inquiry'}
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 mt-8 text-center text-xs text-slate-500">
        Powered by <strong className="text-slate-900">MAHESHWARI TECH SOLUTIONS</strong> • UP FSDA Compliance Platform
      </footer>

      {/* Counter QR Code Modal */}
      {showQrModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center relative shadow-xl">
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
              UP FSDA Mandatory Counter QR
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-3">{store.store_name}</h3>
            <p className="text-xs text-slate-500 mt-1">
              Scan to verify Drug License, Pharmacist &amp; Live Stock
            </p>

            <div className="my-5 p-4 bg-white border-2 border-emerald-600 rounded-2xl inline-block">
              <QRCodeCanvas
                id="store-qr-canvas"
                value={currentUrl || `https://up-fsda-pharmacy.vercel.app/${store.slug}`}
                size={200}
                level="H"
                includeMargin={true}
              />
            </div>

            <p className="text-[11px] text-slate-500 mb-4">
              DL No: {store.drug_license_no} • Reg: {store.pharmacist_reg_no}
            </p>

            <button
              type="button"
              onClick={downloadQR}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold py-2.5 rounded-xl"
            >
              <Download className="w-4 h-4" />
              Download Counter QR PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
