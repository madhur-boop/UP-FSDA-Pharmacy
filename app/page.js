import Link from 'next/link';
import {
  ShieldCheck,
  QrCode,
  FileSpreadsheet,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
  Building2,
  PhoneCall
} from 'lucide-react';

export const metadata = {
  title: 'UP FSDA Pharmacy Compliance & QR Portal | Maheshwari Tech Solutions',
  description:
    'Digital Drug License display, live medicine stock & MRP/PTC disclosure, and WhatsApp refill reminders for medical stores across Uttar Pradesh.'
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900 leading-tight">UP FSDA Pharmacy Portal</p>
              <p className="text-[11px] text-slate-500 font-medium">
                By Maheshwari Tech Solutions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 px-3 py-2 rounded-xl"
            >
              Store Login
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm"
            >
              Start 7-Day Free Trial <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 pt-12 pb-14 md:pt-20 md:pb-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> UP FSDA Digital Disclosure Ready
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mt-5 leading-tight">
              Apne Medical Store ko banayein{' '}
              <span className="text-emerald-700">100% UP FSDA Compliant</span> — ek Counter QR Code se.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 mt-4 leading-relaxed">
              Drug License (Form 20/21), Registered Pharmacist details, live medicine stock aur MRP/PTR transparency — sab kuch ek mobile-friendly QR page par, bina kisi heavy software ke.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-6 py-3.5 rounded-xl text-sm shadow-sm"
              >
                Apna Store Register Karein (7-Day Trial) <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/gupta-medical-store-budaun"
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold px-6 py-3.5 rounded-xl text-sm"
              >
                <QrCode className="w-4 h-4 text-emerald-700" /> Live Demo Store Dekhein
              </Link>
            </div>
          </div>

          {/* 3 Core Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-14">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-slate-900 text-lg mt-4">
                Instant Counter QR & License Display
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Customer ya FSDA inspector counter par QR scan karke turant Drug License, Pharmacist registration aur weekly audit log dekh sakte hain.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-slate-900 text-lg mt-4">
                Marg / Vyapar / Busy CSV Upload
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Apne billing software se CSV export karke 10 second mein poora stock aur MRP/PTC update karein — automatic column detection ke saath.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-slate-900 text-lg mt-4">
                WhatsApp Refill & Prescription Orders
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Regular patients ko 3 din pehle WhatsApp refill reminder bhejein aur website se seedhe prescription inquiries receive karein.
              </p>
            </div>
          </div>

          {/* Retail + Hospital Modes Banner */}
          <div className="mt-12 bg-white border border-slate-200 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-700">
                <Building2 className="w-4 h-4" /> Retail Medical Stores & Hospital Pharmacies
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Dono ke liye alag-alag compliance mode
              </h3>
              <ul className="text-sm text-slate-600 space-y-1 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  Retail Mode: Clean MRP aur stock availability disclosure
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  Hospital Mode: Transparent PTR (Purchase) + PTC/MRP disclosure
                </li>
              </ul>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shrink-0 w-full md:w-auto">
              <p className="text-xs font-bold text-slate-500 uppercase">Onboarding & Support</p>
              <p className="font-bold text-slate-900 mt-1">Maheshwari Tech Solutions</p>
              <p className="text-xs text-slate-600">Budaun & Bareilly, Uttar Pradesh</p>
              <a
                href="tel:+916397091397"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
              >
                <PhoneCall className="w-3.5 h-3.5" /> +91 63970 91397
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} <strong className="text-slate-800">Maheshwari Tech Solutions</strong> — Your Trusted Technology Partner
          </p>
          <p>Built for UP FSDA Pharmacy Compliance</p>
        </div>
      </footer>
    </div>
  );
} 