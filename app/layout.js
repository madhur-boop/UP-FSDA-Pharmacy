import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "UP FSDA Pharmacy Compliance Portal | MAHESHWARI TECH SOLUTIONS",
  description:
    "Digital Drug License display, live medicine stock & MRP/PTR disclosure, and WhatsApp refill reminders for medical stores across Uttar Pradesh. Powered by MAHESHWARI TECH SOLUTIONS.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
