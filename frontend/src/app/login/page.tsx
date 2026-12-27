'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { api } from '@/lib/api';
import type { DietType } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

const ALLERGEN_OPTIONS = ['peanut', 'shellfish', 'dairy', 'gluten', 'soy', 'egg', 'tree_nut', 'sesame'];
const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

export default function LoginPage() {
  const router = useRouter();
  const { user, setSession, refreshUser, notify } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('demo@twiggy.local');
  const [password, setPassword] = useState('Demo@1234');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  // Profile editor state
  const [diet, setDiet] = useState<DietType>('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [city, setCity] = useState('Bengaluru');
  const [budget, setBudget] = useState<string>('500');
  const [address, setAddress] = useState('');

  useEffect(() => {
    if (user) {
      setDiet(user.diet);
      setAllergens(user.allergens);
      setCity(user.city);
      setBudget(user.budget ? String(user.budget) : '');
      setAddress(user.address);
    }
  }, [user]);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ email, password, name: name || 'Twiggy User', city, diet });
      await setSession(res.token, res.user);
      notify(`Welcome, ${res.user.name}!`, 'success');
      router.push('/');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Authentication failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDemo = async () => {
    setBusy(true);
    try {
      const res = await api.login('demo@twiggy.local', 'Demo@1234');
      await setSession(res.token, res.user);
      notify('Signed in as Demo Foodie!', 'success');
      router.push('/');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Demo login failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateProfile({
        diet,
        allergens,
        city,
        budget: budget ? Number(budget) : null,
        address: address.trim() || undefined,
      });
      await refreshUser();
      notify('Safety profile updated!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (user) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{user.name}</h1>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Dietary Preference (Enforced on Backend)</span>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as DietType)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              >
                <option value="veg">Vegetarian (veg)</option>
                <option value="jain">Jain (jain_friendly veg)</option>
                <option value="egg">Eggitarian (veg + egg)</option>
                <option value="nonveg">Non-Vegetarian (all)</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>City</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Order Budget Limit (₹, optional)</span>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="No limit"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
            </label>

            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Delivery Address</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">Allergens to Strictly Block</div>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((a) => {
                const selected = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {a}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-[#fc8019] hover:bg-[#e06a08] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            {busy ? 'Saving...' : 'Save Safety Profile'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5">
      <div className="text-center space-y-1">
        <h1 className="text-2xl font-extrabold text-slate-900">
          {mode === 'login' ? 'Sign in to Twiggy Genie' : 'Create Account'}
        </h1>
        <p className="text-xs text-slate-500">
          Bearer-token authentication with enforced dietary &amp; allergen safety
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleQuickDemo()}
        className="w-full py-2.5 rounded-xl bg-orange-50 border border-[#fc8019] text-[#fc8019] hover:bg-[#fc8019] hover:text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
      >
        <Sparkles className="w-4 h-4" />
        Quick Demo Login (demo@twiggy.local)
      </button>

      <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`flex-1 py-2 rounded-lg transition-colors ${
            mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setMode('register')}
          className={`flex-1 py-2 rounded-lg transition-colors ${
            mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          Register
        </button>
      </div>

      <form onSubmit={(e) => void handleAuth(e)} className="space-y-3">
        {mode === 'register' && (
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
          />
        )}
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
        >
          {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}
