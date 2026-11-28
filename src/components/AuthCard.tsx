import React, { useState } from 'react';
import { KeyRound, Lock, Mail, Phone, Shield, User as UserIcon, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';

interface AuthCardProps {
  onSuccess?: () => void;
  compact?: boolean;
}

export const AuthCard: React.FC<AuthCardProps> = ({ onSuccess, compact }) => {
  const { lang, adminStatus, signUp, login, claimAdmin, adminLogin, showToast } = useApp();

  const [mode, setMode] = useState<'login' | 'signup' | 'admin'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUp({ displayName, email, phone, password });
      } else if (mode === 'login') {
        await login(identifier, password);
      } else if (mode === 'admin') {
        if (!adminStatus.adminClaimed && !adminStatus.envPasscodeSet) {
          await claimAdmin({ displayName: displayName || 'Zeno Admin', email, password });
        } else {
          await adminLogin(identifier, password);
        }
      }
      if (onSuccess) onSuccess();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Authentication failed.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const isFirstRunClaim = mode === 'admin' && !adminStatus.adminClaimed && !adminStatus.envPasscodeSet;

  return (
    <div className={`${compact ? '' : 'max-w-md mx-auto glass-card-elevated rounded-3xl p-6 sm:p-8'} space-y-5`}>
      <div className="text-center space-y-1.5">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600/30 to-blue-600/30 border border-violet-500/40 flex items-center justify-center mx-auto text-violet-300">
          {mode === 'admin' ? <Shield className="w-6 h-6" /> : <UserIcon className="w-6 h-6" />}
        </div>
        <h2 className="font-display text-xl font-bold text-white">
          {mode === 'signup'
            ? t(lang, 'signUpBtn')
            : mode === 'admin'
            ? isFirstRunClaim
              ? lang === 'mm'
                ? 'Admin အကောင့် အသစ်သတ်မှတ်မည်'
                : 'First-Run Admin Setup'
              : lang === 'mm'
              ? 'Admin အကောင့်ဝင်ရောက်ရန်'
              : 'Admin Sign In'
            : t(lang, 'loginBtn')}
        </h2>
        <p className="text-xs text-slate-400">
          {mode === 'admin'
            ? isFirstRunClaim
              ? lang === 'mm'
                ? 'ပထမဆုံးအကြိမ် Admin စကားဝှက်ကို သတ်မှတ်ပါ။'
                : 'Set the initial Admin password once to unlock the store Admin Dashboard.'
              : lang === 'mm'
              ? 'Admin စကားဝှက်ဖြင့် စီမံခန့်ခွဲမှုစနစ်သို့ ဝင်ပါ။'
              : 'Enter your Admin credentials or passcode.'
            : lang === 'mm'
            ? 'အီးမေးလ် သို့မဟုတ် ဖုန်းနံပါတ်နှင့် စကားဝှက်ဖြင့် ဝင်ရောက်ပါ။'
            : 'Fast login with your email or phone number and password.'}
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#070B16] border border-white/10">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {t(lang, 'loginBtn')}
        </button>
        <button
          type="button"
          onClick={() => setMode('signup')}
          className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'signup' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {t(lang, 'signUpBtn')}
        </button>
        <button
          type="button"
          onClick={() => setMode('admin')}
          className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'admin' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {t(lang, 'adminLoginTab')}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'signup' && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t(lang, 'displayName')} *
              </label>
              <div className="relative">
                <UserPlus className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Kyaw Zin"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t(lang, 'phoneNumber')} *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t(lang, 'emailAddress')} (Optional)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
          </>
        )}

        {mode === 'login' && (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {t(lang, 'emailOrPhone')} *
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="09xxxxxxxxx or email"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>
        )}

        {mode === 'admin' && isFirstRunClaim && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Admin Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Zeno Store Admin"
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@zenotopup.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </>
        )}

        {mode === 'admin' && !isFirstRunClaim && !adminStatus.envPasscodeSet && (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Admin Email / Phone (Optional if primary admin)
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@zenotopup.com"
              className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            {mode === 'admin' && adminStatus.envPasscodeSet
              ? 'Admin Passcode'
              : t(lang, 'passwordLabel')}{' '}
            *
          </label>
          <div className="relative">
            {mode === 'admin' ? (
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            ) : (
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            )}
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          {submitting
            ? '...'
            : mode === 'signup'
            ? t(lang, 'signUpBtn')
            : mode === 'admin'
            ? isFirstRunClaim
              ? 'Create Admin & Enter Dashboard'
              : 'Sign In as Admin'
            : t(lang, 'loginBtn')}
        </button>
      </form>
    </div>
  );
};
