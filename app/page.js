import Link from 'next/link';
import LoginForm from '@/app/components/LoginForm';
import {
  ShieldCheck,
  QrCode,
  FileSpreadsheet,
  MessageCircle,
  CheckCircle2,
  Building2,
  PhoneCall,
  PlayCircle
} from 'lucide-react';

export const metadata = {
  title: 'UP FSDA Pharmacy Compliance & Login Portal | MAHESHWARI TECH SOLUTIONS',
  description:
    'Authorized Login Portal for UP FSDA Pharmacy Compliance, Digital Drug License QR display, live medicine stock & WhatsApp refills by MAHESHWARI TECH SOLUTIONS.'
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-slate-900 leading-tight text-sm sm:text-base truncate">
                UP FSDA Pharmacy Portal
              </p>
              <p className="text-[11px] text-emerald-800 font-bold tracking-wide uppercase truncate">
                MAHESHWARI TECH SOLUTIONS
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl transition"
            >
              <PlayCircle className="w-4 h-4" />
              <span className="hidden sm:inline">View</span> Demo
            </Link>
            <a
              href="tel:+916397091397"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 px-3 py-2 rounded-xl border border-slate-200"
            >
              <PhoneCall className="w-3.5 h-3.5 text-emerald-700" />
              +91 63970 91397
            </a>
          </div>
        </div>
      </header>

      {/* Main Split Home + Login Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 py-8 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Column: Branding & Value Proposition */}
            <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> UP FSDA Digital Disclosure Ready
              </div>

              <div>
                <p className="text-xs sm:text-sm font-extrabold tracking-widest text-emerald-700 uppercase">
                  MAHESHWARI TECH SOLUTIONS
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight mt-2 leading-tight">
                  Medical Store Compliance{' '}
                  <span className="text-emerald-700">& Counter QR Portal</span>
                </h1>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Drug License (Form 20/21), Registered Pharmacist details, live medicine stock aur MRP/PTR transparency — sab kuch ek mobile-friendly QR page par. Sirf authorized store owners apni Admin-issued Gmail ID & Password se login karein.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-3 rounded-xl text-sm shadow-sm transition"
                >
                  <QrCode className="w-4 h-4 text-emerald-400" />
                  Complete Interactive Demo Dekhein
                </Link>
                <a
                  href="https://wa.me/916397091397?text=Namaste%20MAHESHWARI%20TECH%20SOLUTIONS%2C%20mujhe%20apne%20medical%20store%20ke%20liye%20UP%20FSDA%20Portal%20ka%20ID%20%26%20Password%20chahiye."
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold px-5 py-3 rounded-xl text-sm transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp par ID Banwayein
                </a>
              </div>

              {/* 3 Compact Feature Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <h2 className="font-bold text-slate-900 text-sm mt-3">Counter QR & License</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Instant Drug License, Pharmacist & weekly audit display.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <h2 className="font-bold text-slate-900 text-sm mt-3">Smart CSV Stock Upload</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Marg, Vyapar, Busy ya Excel CSV se 10 second mein update.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <h2 className="font-bold text-slate-900 text-sm mt-3">WhatsApp Refills</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    3 din pehle patient reminder & online inquiry alerts.
                  </p>
                </div>
              </div>

              {/* Retail + Hospital Modes */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-emerald-700">
                    <Building2 className="w-3.5 h-3.5" /> Retail & Hospital Modes
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Retail: MRP & live stock
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Hospital: PTR + PTC/MRP
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 sm:text-right shrink-0">
                  <p className="font-extrabold text-slate-900">MAHESHWARI TECH SOLUTIONS</p>
                  <p>Budaun & Bareilly, UP</p>
                </div>
              </div>
            </div>

            {/* Right Column: Login Card (First on mobile!) */}
            <div className="lg:col-span-5 order-1 lg:order-2 lg:sticky lg:top-24">
              <LoginForm />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-5">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()}{' '}
            <strong className="text-slate-900">MAHESHWARI TECH SOLUTIONS</strong> — Your Trusted Technology Partner
          </p>
          <p>Built for UP FSDA Pharmacy Compliance</p>
        </div>
      </footer>
    </div>
  );
}
