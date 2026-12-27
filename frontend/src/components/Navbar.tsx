'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingBag,
  Sparkles,
  Receipt,
  User,
  UtensilsCrossed,
  LogOut,
  Search,
  MapPin,
  Percent,
  Home,
  Wallet,
} from 'lucide-react';
import { useApp } from './AppProvider';
import { formatINR } from '@/lib/format';

const CITIES = ['all', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

export function Navbar() {
  const pathname = usePathname();
  const {
    user,
    cart,
    selectedCity,
    setSelectedCity,
    setCartDrawerOpen,
    setGenieDrawerOpen,
    setCommandOpen,
    logout,
  } = useApp();

  const navLink = (href: string, label: string, icon: React.ReactNode) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
          active
            ? 'bg-[#FFF4EE] text-[#FF5200]'
            : 'text-slate-600 hover:bg-slate-100 hover:text-[#111827]'
        }`}
      >
        {icon}
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-lg border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Left: Logo + Location selector */}
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl brand-gradient text-white flex items-center justify-center shadow-sm">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <div className="leading-tight hidden sm:block">
                <div className="font-extrabold text-[17px] tracking-tight text-[#111827]">
                  Twiggy <span className="text-[#FF5200]">Genie</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  AI Dining Concierge
                </div>
              </div>
            </Link>

            <div className="relative flex items-center bg-[#F8F9FA] border border-slate-200 rounded-xl px-2.5 py-1.5 hover:border-slate-300 transition-colors">
              <MapPin className="w-3.5 h-3.5 text-[#FF5200] shrink-0 mr-1.5" />
              <select
                aria-label="Select City"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#111827] focus:outline-none pr-1 cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'all' ? 'All Cities' : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center: Instant Search Trigger (Desktop) */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden lg:flex items-center gap-2.5 w-72 xl:w-80 px-3.5 py-2 rounded-xl bg-[#F8F9FA] border border-slate-200 hover:border-[#FF5200]/50 text-left text-sm text-slate-500 transition-colors"
          >
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="flex-1 truncate">Search dishes, kitchens...</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-bold bg-white border border-slate-200 rounded text-slate-500">
              ⌘K
            </kbd>
          </button>

          {/* Right: Nav links + AI Genie + Cart Pill + Account */}
          <div className="flex items-center gap-1.5 shrink-0">
            <nav className="hidden md:flex items-center gap-1">
              {navLink('/offers', 'Offers', <Percent className="w-4 h-4" />)}
              {navLink('/builder', 'Builder', <Wallet className="w-4 h-4" />)}
              {navLink('/orders', 'Orders', <Receipt className="w-4 h-4" />)}
            </nav>

            <button
              type="button"
              onClick={() => setGenieDrawerOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF4EE] border border-[#FF5200]/25 text-[#FF5200] hover:bg-[#FF5200] hover:text-white text-sm font-bold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Genie</span>
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="relative inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 text-white text-sm font-bold transition-colors tabular-nums"
              aria-label="Open cart"
            >
              <ShoppingBag className="w-4 h-4 text-[#FF7A3D]" />
              <span>{cart?.itemCount ?? 0}</span>
              {cart && cart.total > 0 && (
                <span className="hidden sm:inline text-xs font-semibold text-slate-300 border-l border-slate-700 pl-2">
                  {formatINR(cart.total)}
                </span>
              )}
            </button>

            {user ? (
              <div className="hidden md:flex items-center gap-1">
                <Link
                  href="/login"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F8F9FA] border border-slate-200 hover:bg-slate-100 transition-colors"
                >
                  <div className="w-6 h-6 rounded-full brand-gradient text-white flex items-center justify-center text-xs font-bold">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="text-left leading-tight max-w-[110px]">
                    <div className="text-xs font-bold text-[#111827] truncate">{user.name}</div>
                    <div className="text-[10px] font-semibold uppercase text-[#0F8A65] truncate">
                      {user.diet}
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gradient text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
              >
                <User className="w-4 h-4" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sticky Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname === '/' ? 'text-[#FF5200]' : 'text-slate-500'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          Home
        </Link>
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold text-slate-500"
        >
          <Search className="w-5 h-5 mb-0.5" />
          Search
        </button>
        <button
          type="button"
          onClick={() => setGenieDrawerOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold text-[#FF5200]"
        >
          <div className="w-7 h-7 rounded-full brand-gradient text-white flex items-center justify-center -mt-3 shadow-md border-2 border-white mb-0.5">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          Genie
        </button>
        <Link
          href="/orders"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname === '/orders' ? 'text-[#FF5200]' : 'text-slate-500'
          }`}
        >
          <Receipt className="w-5 h-5 mb-0.5" />
          Orders
        </Link>
        <Link
          href="/login"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname === '/login' ? 'text-[#FF5200]' : 'text-slate-500'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          {user ? 'Profile' : 'Account'}
        </Link>
      </nav>
    </>
  );
}
