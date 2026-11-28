import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Megaphone,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';
import { resolveAssetUrl } from '../lib/utils';

export const MessagesView: React.FC = () => {
  const {
    lang,
    user,
    isAdmin,
    banners,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    navigateToOrder,
    setActiveTab,
    setAuthModalOpen,
  } = useApp();

  const activeBanners = banners.filter((b) => b.isActive);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-sky-400" />
            {t(lang, 'navMessages')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {lang === 'mm'
              ? 'စတိုးကြေညာချက်များ နှင့် သင့်အော်ဒါ/ငွေဖြည့် အသိပေးချက်များ'
              : 'Official store notices and your real-time order & wallet updates.'}
          </p>
        </div>
        {user && unreadCount > 0 && (
          <button
            onClick={markAllNotificationsRead}
            className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-sky-400/30 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            <span>{t(lang, 'markAllRead')}</span>
          </button>
        )}
      </div>

      {/* Store Notices / Announcements */}
      {activeBanners.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-sm font-bold text-sky-300 flex items-center gap-2">
            <Megaphone className="w-4 h-4" />
            {lang === 'mm' ? 'တရားဝင် ကြေညာချက်များ' : 'Official Store Announcements'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activeBanners.map((b) => {
              const isWarn =
                b.id === 'banner_2' ||
                b.title.toLowerCase().includes('24-hour') ||
                b.titleMm.includes('၂၄');
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl p-4 border flex items-start gap-3.5 ${
                    isWarn
                      ? 'bg-[#171124]/90 border-amber-500/35'
                      : 'glass-card border-sky-400/25'
                  }`}
                >
                  <img
                    src={resolveAssetUrl(b.imageUrl)}
                    alt={lang === 'mm' ? b.titleMm : b.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-16 rounded-xl object-cover object-top border border-white/15 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      {isWarn && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      <h3 className="font-display text-sm font-bold text-white leading-snug">
                        {lang === 'mm' ? b.titleMm : b.title}
                      </h3>
                    </div>
                    {(b.subtitle || b.subtitleMm) && (
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {lang === 'mm' ? b.subtitleMm || b.subtitle : b.subtitle}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Personal Notifications */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-sky-400/15 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-sky-400" />
            {t(lang, 'notifications')}
          </h2>
          {user && (
            <span className="font-mono-num text-xs text-slate-400">
              {notifications.length}
            </span>
          )}
        </div>

        {!user ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-xs sm:text-sm text-slate-300">{t(lang, 'signInPrompt')}</p>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="neon-glow-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'loginBtn')} / {t(lang, 'signUpBtn')}
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            {t(lang, 'noNotifications')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  if (!n.isRead) markNotificationRead(n.id);
                  if (isAdmin && n.type === 'payment' && !n.orderId) {
                    setActiveTab('admin');
                  } else if (n.orderId) {
                    navigateToOrder(n.orderId);
                  }
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                  n.isRead
                    ? 'bg-white/5 border-white/10 opacity-75 hover:opacity-100'
                    : 'bg-blue-600/18 border-sky-400/40 hover:bg-blue-600/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">
                    {lang === 'mm' ? n.titleMm : n.title}
                  </p>
                  {!n.isRead && (
                    <span className="text-[10px] font-bold text-emerald-300 shrink-0">NEW</span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {lang === 'mm' ? n.messageMm : n.message}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
