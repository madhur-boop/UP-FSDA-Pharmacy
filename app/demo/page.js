'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeCanvas } from 'qrcode.react';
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
  CheckCircle2,
  Package,
  Download,
  X,
  ArrowLeft,
  LogIn,
  Upload,
  BellRing,
  Building2,
  MessageCircle,
  Eye,
  LayoutDashboard
} from 'lucide-react';

const DEMO_STORE = {
  store_name: 'Shree Ganesh Medical Store (DEMO)',
  address: 'Civil Lines, Near District Hospital',
  city: 'Budaun, Uttar Pradesh',
  timings: '8:30 AM - 10:00 PM (All Days)',
  phone: '+91 63970 91397',
  drug_license_no: 'UP-BDN-20/2024/DEMO-01 & 21/DEMO-02',
  license_expiry: '31 Dec 2029',
  pharmacist_name: 'Mr. Rahul Sharma (Sample)',
  pharmacist_reg_no: 'UPPCI/DEMO/104829'
};

const DEMO_MEDICINES = [
  {
    id: 1,
    name: 'Dolo 650mg Tablet',
    salt_composition: 'Paracetamol 650mg',
    manufacturer: 'Micro Labs Ltd',
    batch_no: 'DL2509A',
    expiry_date: '12/2027',
    purchase_price: 22.5,
    selling_price: 30.9,
    stock_qty: 140
  },
  {
    id: 2,
    name: 'Pan-D Capsule PR',
    salt_composition: 'Pantoprazole 40mg + Domperidone 30mg',
    manufacturer: 'Alkem Laboratories',
    batch_no: 'PN882B',
    expiry_date: '09/2027',
    purchase_price: 145.0,
    selling_price: 199.0,
    stock_qty: 48
  },
  {
    id: 3,
    name: 'Augmentin 625 Duo Tablet',
    salt_composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
    manufacturer: 'GSK Pharma',
    batch_no: 'AG114C',
    expiry_date: '06/2027',
    purchase_price: 168.0,
    selling_price: 223.4,
    stock_qty: 7
  },
  {
    id: 4,
    name: 'Azithral 500mg Tablet',
    salt_composition: 'Azithromycin 500mg',
    manufacturer: 'Alembic Pharma',
    batch_no: 'AZ402X',
    expiry_date: '11/2027',
    purchase_price: 92.4,
    selling_price: 132.0,
    stock_qty: 65
  },
  {
    id: 5,
    name: 'Glycomet-GP 2 Tablet',
    salt_composition: 'Glimepiride 2mg + Metformin 500mg',
    manufacturer: 'USV Pvt Ltd',
    batch_no: 'GL908D',
    expiry_date: '08/2027',
    purchase_price: 98.0,
    selling_price: 146.5,
    stock_qty: 0
  },
  {
    id: 6,
    name: 'Shelcal 500 Tablet',
    salt_composition: 'Calcium 500mg + Vitamin D3 250IU',
    manufacturer: 'Torrent Pharma',
    batch_no: 'SH772P',
    expiry_date: '04/2028',
    purchase_price: 102.0,
    selling_price: 144.3,
    stock_qty: 82
  }
];

const DEMO_AUDIT_LOGS = [
  {
    id: 1,
    action_type: 'CSV Bulk Stock Upload',
    details: 'Marg ERP stock sheet imported via Smart Column Mapper',
    items_affected: 184,
    time: 'Today, 10:15 AM'
  },
  {
    id: 2,
    action_type: 'Single Medicine Added',
    details: 'Dolo 650mg Tablet — Batch DL2509A',
    items_affected: 1,
    time: 'Yesterday, 06:40 PM'
  },
  {
    id: 3,
    action_type: 'License & Store Profile Updated',
    details: 'Form 20/21 & Registered Pharmacist details verified',
    items_affected: 0,
    time: '3 days ago, 11:20 AM'
  }
];

const DEMO_REMINDERS = [
  {
    id: 1,
    customer_name: 'Ramesh Verma',
    medicine_name: 'Glycomet-GP 2 Tablet',
    duration_days: 30,
    status: 'Due in 3 days'
  },
  {
    id: 2,
    customer_name: 'Sunita Devi',
    medicine_name: 'Telma 40mg Tablet',
    duration_days: 30,
    status: 'Due in 2 days'
  },
  {
    id: 3,
    customer_name: 'Mohit Gupta',
    medicine_name: 'Shelcal 500 Tablet',
    duration_days: 15,
    status: 'Scheduled'
  }
];

export default function DemoPage() {
  const [viewMode, setViewMode] = useState('storefront'); // 'storefront' | 'dashboard'
  const [storeType, setStoreType] = useState('hospital'); // 'retail' | 'hospital'
  const [storeTab, setStoreTab] = useState('stock'); // 'stock' | 'audit'
  const [searchQuery, setSearchQuery] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [demoUrl, setDemoUrl] = useState('https://up-fsda-pharmacy.vercel.app/demo');

  const [inquiryForm, setInquiryForm] = useState({
    customer_name: '',
    customer_phone: '',
    medicine_requested: ''
  });
  const [inquirySuccess, setInquirySuccess] = useState(false);

  const [sentReminderIds, setSentReminderIds] = useState([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDemoUrl(window.location.href);
    }
  }, []);

  const filteredMedicines = DEMO_MEDICINES.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.salt_composition.toLowerCase().includes(q) ||
      m.manufacturer.toLowerCase().includes(q)
    );
  });

  function handleDemoInquirySubmit(e) {
    e.preventDefault();
    setInquirySuccess(true);
    setInquiryForm({ customer_name: '', customer_phone: '', medicine_requested: '' });
    setTimeout(() => setInquirySuccess(false), 5000);
  }

  function downloadDemoQR() {
    const canvas = document.getElementById('demo-qr-canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = 'MAHESHWARI-TECH-SOLUTIONS-DEMO-QR.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Top Interactive Demo Control Bar */}
      <div className="bg-slate-900 text-white sticky top-0 z-40 shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-amber-400 tracking-wide">
                INTERACTIVE LIVE DEMO MODE
              </p>
              <p className="text-[11px] text-slate-300">
                Sample Data Only — Powered by <strong className="text-white">MAHESHWARI TECH SOLUTIONS</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch between Customer QR Storefront & Owner Dashboard */}
            <div className="bg-slate-800 p-1 rounded-xl flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('storefront')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
                  viewMode === 'storefront' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> Customer QR Page
              </button>
              <button
                type="button"
                onClick={() => setViewMode('dashboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
                  viewMode === 'dashboard' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" /> Owner Dashboard
              </button>
            </div>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <LogIn className="w-3.5 h-3.5" /> Store Login
            </Link>
          </div>
        </div>
      </div>

      {/* Mode Switcher Sub-banner */}
      <div className="bg-emerald-900 text-white text-xs py-2.5 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            Try Store Mode:
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStoreType('retail')}
              className={`px-3 py-1 rounded-full font-bold transition ${
                storeType === 'retail'
                  ? 'bg-white text-emerald-900'
                  : 'bg-emerald-800 text-emerald-100 hover:bg-emerald-700'
              }`}
            >
              Retail Store Mode (MRP)
            </button>
            <button
              type="button"
              onClick={() => setStoreType('hospital')}
              className={`px-3 py-1 rounded-full font-bold transition ${
                storeType === 'hospital'
                  ? 'bg-white text-emerald-900'
                  : 'bg-emerald-800 text-emerald-100 hover:bg-emerald-700'
              }`}
            >
              Hospital Mode (PTR + PTC/MRP)
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'storefront' ? (
        <>
          {/* Store Header & Mandatory UP FSDA Cards */}
          <header className="bg-white border-b border-slate-200 shadow-sm">
            <div className="max-w-5xl mx-auto px-4 py-6">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                      {DEMO_STORE.store_name}
                    </h1>
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                      Verified Demo
                    </span>
                    <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase">
                      {storeType === 'hospital' ? 'Hospital Mode' : 'Retail Mode'}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                      {DEMO_STORE.address}, {DEMO_STORE.city}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-1">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-emerald-700" />
                        {DEMO_STORE.timings}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-emerald-700" />
                        {DEMO_STORE.phone}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2.5 rounded-xl shrink-0"
                >
                  <QrCode className="w-4 h-4" />
                  Preview Counter QR
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" /> Drug License (Form 20 / 21)
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {DEMO_STORE.drug_license_no}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Valid Upto: {DEMO_STORE.license_expiry} (Sample)
                  </p>
                </div>

                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" /> Registered Pharmacist on Duty
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {DEMO_STORE.pharmacist_name}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    UP Pharmacy Council Reg No:{' '}
                    <span className="font-semibold">{DEMO_STORE.pharmacist_reg_no}</span>
                  </p>
                </div>
              </div>
            </div>
          </header>

          {/* Storefront Content */}
          <main className="max-w-5xl mx-auto px-4 mt-6 space-y-8">
            <div className="flex gap-2 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setStoreTab('stock')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
                  storeTab === 'stock'
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Live Medicine Stock ({DEMO_MEDICINES.length})
              </button>
              <button
                type="button"
                onClick={() => setStoreTab('audit')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
                  storeTab === 'audit'
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                FSDA Weekly Audit Log
              </button>
            </div>

            {storeTab === 'stock' ? (
              <section className="space-y-4">
                <div className="relative">
                  <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Try searching: Dolo, Paracetamol, Alkem, GSK..."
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
                          <th className="py-3.5 px-4">Medicine & Salt</th>
                          <th className="py-3.5 px-4">Batch / Exp</th>
                          {storeType === 'hospital' && (
                            <th className="py-3.5 px-4">Purchase (PTR)</th>
                          )}
                          <th className="py-3.5 px-4">
                            {storeType === 'hospital' ? 'Selling (PTC/MRP)' : 'MRP'}
                          </th>
                          <th className="py-3.5 px-4">Availability</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredMedicines.length === 0 ? (
                          <tr>
                            <td
                              colSpan={storeType === 'hospital' ? 5 : 4}
                              className="py-8 text-center text-slate-500"
                            >
                              No matching demo medicines found.
                            </td>
                          </tr>
                        ) : (
                          filteredMedicines.map((med) => (
                            <tr key={med.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-slate-900">{med.name}</p>
                                <p className="text-xs text-slate-500">{med.salt_composition}</p>
                                <p className="text-[11px] text-slate-400">{med.manufacturer}</p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-slate-600">
                                <p>Batch: {med.batch_no}</p>
                                <p>Exp: {med.expiry_date}</p>
                              </td>
                              {storeType === 'hospital' && (
                                <td className="py-3.5 px-4 font-medium text-slate-700">
                                  ₹{med.purchase_price.toFixed(2)}
                                </td>
                              )}
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                ₹{med.selling_price.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4">
                                {med.stock_qty > 10 ? (
                                  <span className="inline-flex items-center bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                                    In Stock ({med.stock_qty})
                                  </span>
                                ) : med.stock_qty > 0 ? (
                                  <span className="inline-flex items-center bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                                    Low Stock ({med.stock_qty})
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center bg-red-100 text-red-700 text-xs font-semibold px-2.5 py-1 rounded-full">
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
                  Weekly Compliance & Stock Update Log (Demo)
                </h2>
                <div className="space-y-3">
                  {DEMO_AUDIT_LOGS.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{log.action_type}</p>
                        <p className="text-xs text-slate-500">{log.details}</p>
                      </div>
                      <div className="text-right text-xs text-slate-500 shrink-0 ml-3">
                        <p className="font-semibold text-emerald-700">
                          {log.items_affected} items
                        </p>
                        <p>{log.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Simulated Inquiry Form */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Customer Medicine Inquiry Form (Simulated Demo)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real store mein customer ki inquiry aur prescription seedhe aapke Dashboard mein dikhti hai.
                  </p>
                </div>
                <span className="bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold px-2.5 py-1 rounded-full">
                  Demo Preview
                </span>
              </div>

              {inquirySuccess && (
                <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Demo success! Asli store mein ye request store owner ke dashboard mein save ho jaati hai.
                </div>
              )}

              <form onSubmit={handleDemoInquirySubmit} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Patient / Customer Name"
                  value={inquiryForm.customer_name}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, customer_name: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile / WhatsApp Number"
                  value={inquiryForm.customer_phone}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, customer_phone: e.target.value })}
                  className="px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Medicine names & quantity needed..."
                  value={inquiryForm.medicine_requested}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, medicine_requested: e.target.value })}
                  className="md:col-span-2 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
                  >
                    <Send className="w-4 h-4" /> Test Submit Inquiry
                  </button>
                </div>
              </form>
            </section>
          </main>
        </>
      ) : (
        /* Interactive Store Owner Dashboard Preview */
        <main className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Store Owner Dashboard — Feature Preview
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Jab <strong className="text-slate-900">MAHESHWARI TECH SOLUTIONS</strong> aapko ID & Password generate karke deta hai, to aapko ye complete control panel milta hai:
            </p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-bold text-emerald-800 uppercase">Total Medicines</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">1,240</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Live on QR page</p>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-xs font-bold text-blue-800 uppercase">Pending Inquiries</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">8</p>
                <p className="text-[11px] text-blue-700 mt-0.5">With prescriptions</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="text-xs font-bold text-amber-800 uppercase">Refills Due Soon</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">14</p>
                <p className="text-[11px] text-amber-700 mt-0.5">3-day advance alerts</p>
              </div>
              <div className="bg-slate-100 border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-bold text-slate-700 uppercase">Store Mode</p>
                <p className="text-xl font-extrabold text-slate-900 mt-1 uppercase">{storeType}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">Switch anytime</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Smart CSV Preview */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Smart Bulk CSV Upload (Marg / Vyapar / Busy)
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Apne billing software se CSV export karke upload karein — Medicine Name, Salt, Batch, Expiry, PTR, MRP, aur Qty columns automatically detect ho jaate hain.
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Item Name</span>
                  <span className="font-bold text-emerald-700">→ Medicine Name ✓</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Purchase Rate</span>
                  <span className="font-bold text-emerald-700">→ PTR ✓</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">MRP / PTC</span>
                  <span className="font-bold text-emerald-700">→ Selling Price ✓</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bal Qty</span>
                  <span className="font-bold text-emerald-700">→ Stock Qty ✓</span>
                </div>
              </div>
            </div>

            {/* 3-Day WhatsApp Refill Preview */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                1-Click WhatsApp Refill Reminders
              </h2>
              <div className="space-y-2.5">
                {DEMO_REMINDERS.map((r) => {
                  const isSent = sentReminderIds.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{r.customer_name}</p>
                        <p className="text-slate-600">{r.medicine_name} • {r.status}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSentReminderIds((prev) => [...prev, r.id])}
                        className={`px-3 py-1.5 rounded-lg font-bold shrink-0 ${
                          isSent
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        {isSent ? 'Marked Sent ✓' : 'Try Send'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* CTA Banner */}
      <section className="max-w-5xl mx-auto px-4 mt-10">
        <div className="bg-emerald-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-md">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <Building2 className="w-4 h-4" /> Start Your Verified Digital Store
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              Apne Medical Store ka ID & Password Banwayein
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100">
              Official onboarding, Counter QR setup aur annual/monthly plans ke liye{' '}
              <strong className="text-white">MAHESHWARI TECH SOLUTIONS</strong> se sampark karein.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href="https://wa.me/916397091397?text=Namaste%20MAHESHWARI%20TECH%20SOLUTIONS%2C%20maine%20demo%20dekh%20liya%20hai.%20Mujhe%20apne%20medical%20store%20ke%20liye%20ID%20%26%20Password%20chahiye."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white font-bold px-5 py-3 rounded-xl text-sm"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp Now
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 text-slate-900 font-bold px-5 py-3 rounded-xl text-sm"
            >
              <LogIn className="w-4 h-4" /> Login Page
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 mt-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} <strong className="text-slate-900">MAHESHWARI TECH SOLUTIONS</strong> — Your Trusted Technology Partner
      </footer>

      {/* Demo QR Modal */}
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
            <span className="text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-3 py-1 rounded-full">
              Demo Counter QR Preview
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-3">{DEMO_STORE.store_name}</h3>
            <p className="text-xs text-slate-500 mt-1">
              Scan karke is Demo Page ko phone par open karein!
            </p>
            <div className="my-5 p-4 bg-white border-2 border-emerald-600 rounded-2xl inline-block">
              <QRCodeCanvas
                id="demo-qr-canvas"
                value={demoUrl}
                size={200}
                level="H"
                includeMargin={true}
              />
            </div>
            <button
              type="button"
              onClick={downloadDemoQR}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold py-2.5 rounded-xl"
            >
              <Download className="w-4 h-4" /> Download Demo QR PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
