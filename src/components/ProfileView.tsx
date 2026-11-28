import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  LogOut,
  ReceiptText,
  Save,
  Shield,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';
import { formatMmk } from '../lib/utils';
import { Language } from '../types';
import { AuthCard } from './AuthCard';

export const ProfileView: React.FC = () => {
  const {
    lang,
    user,
    profile,
    isAdmin,
    orders,
    walletTopups,
    notifications,
    unreadCount,
    signOut,
    updateProfileData,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveTab,
    navigateToOrder,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(lang);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setEmail(profile.email || '');
      setPreferredLanguage(profile.preferredLanguage || lang);
    }
  }, [profile]);

  if (!user) {
    return <AuthCard />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateProfileData({
        displayName,
        phone,
        email,
        preferredLanguage,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update profile.';
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const completedCount = orders.filter((o) => o.status === 'Completed').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Account & Edit Profile */}
      <div className="lg:col-span-6 space-y-5">
        <div className="glass-card-elevated rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600/30 to-blue-600/30 border border-violet-500/40 flex items-center justify-center text-violet-200 shrink-0">
                <UserIcon className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold text-white truncate">
                  {profile?.displayName || 'Customer'}
                </h1>
                <p className="text-xs text-slate-400 truncate">
                  {profile?.email || profile?.phone || 'ZENO TOPUP Member'}
                </p>
                <p className="text-xs font-medium text-blue-300 mt-1">
                  {isAdmin ? 'Authorized Admin' : 'Verified Customer'}
                </p>
              </div>
            </div>
            <button
              onClick={signOut}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs font-semibold text-slate-200 hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t(lang, 'signOut')}</span>
            </button>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-violet-600/20 to-blue-600/15 border border-violet-500/35 p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-300 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-violet-300" />
                {t(lang, 'walletBalance')}
              </span>
              <span className="font-mono-num text-2xl font-extrabold text-white block mt-1">
                {formatMmk(user.walletBalanceMmk ?? 0)} {t(lang, 'mmk')}
              </span>
            </div>
            <button
              onClick={() => {
                setActiveTab('topup');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="neon-glow-btn px-4 py-2.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              + {t(lang, 'topUpWallet')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => setActiveTab('orders')}
              className="p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <ReceiptText className="w-3.5 h-3.5 text-violet-400" />
                {t(lang, 'myOrders')}
              </span>
              <span className="font-mono-num text-xl font-bold text-white block mt-1">
                {orders.length}
              </span>
            </button>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
              <span className="text-xs text-slate-400 block">{t(lang, 'completedOrders')}</span>
              <span className="font-mono-num text-xl font-bold text-emerald-300 block mt-1">
                {completedCount}
              </span>
            </div>
          </div>

          {isAdmin && (
            <button
              onClick={() => setActiveTab('admin')}
              className="w-full py-3 px-4 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 text-sm font-semibold text-violet-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>{t(lang, 'adminDashboard')}</span>
            </button>
          )}
        </div>

        {/* Edit Profile Form */}
        {user.uid !== 'env-admin' && (
          <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              {t(lang, 'editProfile')}
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'displayName')}
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'emailAddress')}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'phoneNumber')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xxxxxxxxx"
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B16] border border-white/12 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Language / ဘာသာစကား
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['en', 'mm'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPreferredLanguage(code)}
                    className={`h-10 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      preferredLanguage === code
                        ? 'bg-violet-600/25 border-violet-400 text-white'
                        : 'bg-[#070B16] border-white/10 text-slate-300'
                    }`}
                  >
                    {code === 'en' ? 'English' : 'မြန်မာ (Myanmar)'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t(lang, 'saving') : t(lang, 'saveProfile')}</span>
            </button>
          </form>
        )}
      </div>

      {/* Right: Wallet Top-Up History & Notifications */}
      <div className="lg:col-span-6 space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-violet-400" />
              {t(lang, 'walletHistory')}
            </h2>
            <button
              onClick={() => {
                setActiveTab('topup');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
            >
              + {t(lang, 'topUpWallet')}
            </button>
          </div>

          {walletTopups.length === 0 ? (
            <p className="py-6 text-center text-xs sm:text-sm text-slate-400">
              {lang === 'mm' ? 'ငွေဖြည့်မှတ်တမ်း မရှိသေးပါ။' : 'No wallet top-up requests yet.'}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
              {walletTopups.map((wt) => (
                <div
                  key={wt.id}
                  className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-violet-300">
                      {wt.requestCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${
                        wt.status === 'Approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : wt.status === 'Rejected'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {wt.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      {wt.paymentMethodName} · <span className="font-mono-num">{wt.paymentReference}</span>
                    </span>
                    <span className="font-mono-num font-bold text-white">
                      +{formatMmk(wt.amountMmk)} {t(lang, 'mmk')}
                    </span>
                  </div>
                  {wt.adminNote && (
                    <p className="text-[11px] text-slate-400">Admin: {wt.adminNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-400" />
              {t(lang, 'notifications')}
              {unreadCount > 0 && (
                <span className="font-mono-num text-xs text-violet-300">({unreadCount})</span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button
                onClick={markAllNotificationsRead}
                className="text-xs font-medium text-violet-300 hover:text-violet-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t(lang, 'markAllRead')}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">{t(lang, 'noNotifications')}</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) markNotificationRead(n.id);
                    if (n.orderId) navigateToOrder(n.orderId);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                    n.isRead
                      ? 'bg-white/5 border-white/5 opacity-75 hover:opacity-100'
                      : 'bg-violet-500/12 border-violet-500/35 hover:bg-violet-500/18'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">
                      {lang === 'mm' ? n.titleMm : n.title}
                    </p>
                    {!n.isRead && (
                      <span className="text-[10px] font-bold text-violet-300">NEW</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {lang === 'mm' ? n.messageMm : n.message}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
