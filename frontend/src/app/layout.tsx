import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { Navbar } from '@/components/Navbar';
import { FloatingBar } from '@/components/FloatingBar';

export const metadata: Metadata = {
  title: 'Twiggy Genie — AI-Powered Food Delivery & Concierge',
  description:
    'Discover 120+ restaurants, enforce dietary & allergen safety, chat with AI Genie, preview orders securely, and track deliveries in real time.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111827]">
        <AppProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 pb-28 md:pb-12">{children}</main>
          <footer className="border-t border-slate-200 bg-white mt-16 hidden md:block">
            <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <div>
                <strong className="text-[#111827] text-sm">Twiggy Genie</strong> — Production-Grade AI Food Delivery
                Platform connected to Express + Prisma + Official MCP Streamable HTTP backend.
              </div>
              <div className="flex gap-6 font-semibold text-slate-600">
                <a href="/" className="hover:text-[#FF5200]">Explore</a>
                <a href="/offers" className="hover:text-[#FF5200]">Offers</a>
                <a href="/builder" className="hover:text-[#FF5200]">Meal Builder</a>
                <a href="/orders" className="hover:text-[#FF5200]">Orders</a>
              </div>
            </div>
          </footer>
          <FloatingBar />
        </AppProvider>
      </body>
    </html>
  );
}
