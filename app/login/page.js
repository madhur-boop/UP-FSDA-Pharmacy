import Link from 'next/link';
import LoginForm from '@/app/components/LoginForm';
import { ShieldCheck, PlayCircle, ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Store & Admin Login | MAHESHWARI TECH SOLUTIONS',
  description: 'Authorized Store Owner and Super Admin Login for UP FSDA Pharmacy Portal.'
};

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm leading-tight">UP FSDA Pharmacy Portal</p>
              <p className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">
                MAHESHWARI TECH SOLUTIONS
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold px-3 py-2 rounded-xl"
            >
              <PlayCircle className="w-3.5 h-3.5" /> View Demo
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-2 rounded-xl"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md">
          <LoginForm redirectIfAuthenticated={true} />
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} <strong className="text-slate-900">MAHESHWARI TECH SOLUTIONS</strong>
      </footer>
    </div>
  );
}
