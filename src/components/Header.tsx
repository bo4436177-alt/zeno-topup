import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Globe,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Shield,
  ShieldCheck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GAME_ARTWORK } from '../data/defaultCatalogData';
import { t } from '../i18n';
import { formatMmk, resolveAssetUrl } from '../lib/utils';
import { AppTab } from '../types';

export const Header: React.FC = () => {
  const {
    lang,
    setLang,
    activeTab,
    setActiveTab,
    user,
    profile,
    isAdmin,
    categories,
    products,
    unreadCount,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    navigateToGame,
    navigateToOrder,
    setAuthModalOpen,
    signOut,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const activeCategories = categories.filter((c) => c.isActive);
  const visibleProducts = products.filter((p) => p.isVisible);
  const matchedCategories = trimmedQuery
    ? activeCategories.filter(
        (c) =>
          c.name.toLowerCase().includes(trimmedQuery) ||
          c.nameMm.toLowerCase().includes(trimmedQuery)
      )
    : [];
  const matchedProducts = trimmedQuery
    ? visibleProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(trimmedQuery) ||
          p.nameMm.toLowerCase().includes(trimmedQuery) ||
          p.categoryName.toLowerCase().includes(trimmedQuery) ||
          p.packageType.toLowerCase().includes(trimmedQuery)
      )
    : [];

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'home', label: t(lang, 'navHome') },
    { id: 'vpn', label: t(lang, 'navVpn') },
    { id: 'orders', label: t(lang, 'navOrders') },
    { id: 'topup', label: t(lang, 'navTopup') },
    { id: 'messages', label: t(lang, 'navMessages') },
    { id: 'profile', label: t(lang, 'navProfile') },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: t(lang, 'navAdmin') });
  }

  return (
    <header className="sticky top-0 z-40 pt-2 px-3 sm:px-6 bg-[#050C1F]/80 backdrop-blur-md">
      {/* Cyber-Framed Top Header Bar matching Reference Design */}
      <div className="max-w-7xl mx-auto rounded-2xl border border-sky-400/30 bg-gradient-to-r from-[#0A183B]/95 via-[#0B1C45]/95 to-[#091534]/95 shadow-[0_6px_26px_-8px_rgba(37,99,235,0.5)] px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Brand Emblem + Wordmark + LEVEL UP YOUR GAME */}
        <button
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2.5 sm:gap-3 text-left whitespace-nowrap shrink-0 group cursor-pointer"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white p-1 shadow-[0_0_16px_rgba(56,189,248,0.35)] border border-sky-300/60 overflow-hidden shrink-0">
            <img
              src={resolveAssetUrl(GAME_ARTWORK.logo)}
              alt="Zeno TopUp Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="font-display text-sm sm:text-lg font-extrabold tracking-wide text-white group-hover:text-sky-300 transition-colors block">
              ZENO TOPUP
            </span>
            <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.18em] text-sky-300/80 block">
              LEVEL UP YOUR GAME
            </span>
          </div>
        </button>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'text-white border-sky-400'
                    : 'text-slate-300/80 border-transparent hover:text-white'
                }`}
              >
                {item.id === 'admin' && (
                  <Shield className="w-3.5 h-3.5 inline-block mr-1.5 -mt-0.5 text-sky-400" />
                )}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Top-Right Utility Controls (VPN on mobile, Search, Bell, EN/MM, Menu Drawer) */}
        <div className="flex items-center gap-1.5 shrink-0 relative">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setNotifOpen(false);
              setMenuOpen(false);
              setActiveTab('vpn');
            }}
            aria-label={t(lang, 'navVpn')}
            className={`lg:hidden h-9 px-2.5 rounded-xl border inline-flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'vpn'
                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                : 'bg-[#0E204A]/90 hover:bg-[#142B61] border-cyan-400/35 text-cyan-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>VPN</span>
          </button>

          <button
            onClick={() => {
              setNotifOpen(false);
              setMenuOpen(false);
              setSearchOpen((prev) => !prev);
            }}
            aria-label="Search games and products"
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              searchOpen
                ? 'bg-blue-600/35 border-sky-400 text-white'
                : 'bg-[#0E204A]/80 hover:bg-[#142B61] border-sky-400/25 text-slate-200'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setSearchOpen(false);
              setMenuOpen(false);
              setNotifOpen((prev) => !prev);
            }}
            aria-label={t(lang, 'notifications')}
            className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              notifOpen
                ? 'bg-blue-600/35 border-sky-400 text-white'
                : 'bg-[#0E204A]/80 hover:bg-[#142B61] border-sky-400/25 text-slate-200'
            }`}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-[10px] font-bold text-white flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setLang(lang === 'en' ? 'mm' : 'en')}
            aria-label="Switch language"
            className="hidden sm:inline-flex h-9 px-2.5 rounded-xl bg-[#0E204A]/80 hover:bg-[#142B61] border border-sky-400/25 text-[11px] font-semibold text-slate-100 items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{lang === 'en' ? 'EN/MM' : 'MM/EN'}</span>
          </button>

          <button
            onClick={() => {
              setSearchOpen(false);
              setNotifOpen(false);
              setMenuOpen((prev) => !prev);
            }}
            aria-label="Open menu"
            className={`w-10 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              menuOpen
                ? 'bg-blue-600/35 border-sky-400 text-white'
                : 'bg-[#0E204A]/90 hover:bg-[#142B61] border-sky-400/35 text-white'
            }`}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {/* Notifications Popover */}
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 glass-card-elevated rounded-2xl p-4 shadow-2xl">
                <div className="flex items-center justify-between pb-3 border-b border-sky-400/20">
                  <h3 className="font-display text-sm font-semibold text-white">
                    {t(lang, 'notifications')}
                  </h3>
                  <div className="flex items-center gap-3">
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {t(lang, 'markAllRead')}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        setActiveTab('messages');
                      }}
                      className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                    >
                      {t(lang, 'viewAll')}
                    </button>
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-white/5 mt-1">
                  {!user ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      {t(lang, 'signInPrompt')}
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      {t(lang, 'noNotifications')}
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          if (!n.isRead) markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (isAdmin && n.type === 'payment' && !n.orderId) {
                            setActiveTab('admin');
                          } else if (n.orderId) {
                            navigateToOrder(n.orderId);
                          }
                        }}
                        className={`w-full text-left py-3 px-2 rounded-xl transition-colors cursor-pointer ${
                          n.isRead ? 'opacity-70 hover:bg-white/5' : 'bg-blue-500/15 hover:bg-blue-500/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-white">
                            {lang === 'mm' ? n.titleMm : n.title}
                          </p>
                          {!n.isRead && (
                            <span className="text-[10px] font-semibold text-sky-300 shrink-0">
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                          {lang === 'mm' ? n.messageMm : n.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {/* Cyber Menu Drawer Popover */}
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-12 z-50 w-72 glass-card-elevated rounded-2xl p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-sky-400/20 pb-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {user ? profile?.displayName || 'Customer' : 'ZENO TOPUP'}
                    </p>
                    <p className="font-mono-num text-[11px] text-sky-300">
                      {user
                        ? `${formatMmk(user.walletBalanceMmk ?? 0)} ${t(lang, 'mmk')}`
                        : t(lang, 'brandSubtitle')}
                    </p>
                  </div>
                  <button
                    onClick={() => setLang(lang === 'en' ? 'mm' : 'en')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-sky-400/25 text-xs font-semibold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'မြန်မာ' : 'EN'}</span>
                  </button>
                </div>

                <div className="space-y-1 text-xs font-semibold">
                  <button
                    onClick={() => {
                      setActiveTab('vpn');
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-500/15 text-slate-100 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-cyan-300" />
                    <span>{t(lang, 'navVpn')}</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('topup');
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-500/15 text-slate-100 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4 text-emerald-400" />
                    <span>{t(lang, 'navTopup')}</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('messages');
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-blue-500/15 text-slate-100 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <MessageSquare className="w-4 h-4 text-sky-400" />
                      <span>{t(lang, 'navMessages')}</span>
                    </span>
                    {unreadCount > 0 && (
                      <span className="font-mono-num text-[11px] text-emerald-300">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-500/15 text-slate-100 cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-blue-400" />
                    <span>{t(lang, 'navProfile')}</span>
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => {
                        setActiveTab('admin');
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-blue-600/20 border border-sky-400/30 text-sky-200 cursor-pointer"
                    >
                      <Shield className="w-4 h-4 text-sky-400" />
                      <span>{t(lang, 'adminDashboard')}</span>
                    </button>
                  )}
                </div>

                <div className="pt-2 border-t border-sky-400/20">
                  {user ? (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        signOut();
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t(lang, 'signOut')}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setAuthModalOpen(true);
                      }}
                      className="neon-glow-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>
                        {t(lang, 'loginBtn')} / {t(lang, 'signUpBtn')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Expandable Live Search Drawer */}
      {searchOpen && (
        <>
          <div
            className="fixed inset-0 top-16 z-30 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-40 max-w-7xl mx-auto mt-2 rounded-2xl border border-sky-400/30 bg-[#08132E]/98 px-3 sm:px-5 py-3 shadow-2xl">
            <div className="space-y-3">
              <div className="relative flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#050C1F] border border-sky-400/25 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label={t(lang, 'close')}
                  className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {trimmedQuery ? (
                matchedCategories.length === 0 && matchedProducts.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-400 py-3 text-center">
                    {lang === 'mm'
                      ? 'ကိုက်ညီသော ဂိမ်း သို့မဟုတ် ပက်ကေ့ချ် မတွေ့ပါ။'
                      : 'No matching games or packages found.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {matchedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => {
                          navigateToGame(cat.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-blue-500/20 border border-sky-400/20 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={resolveAssetUrl(cat.imageUrl)}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-white truncate">
                            {lang === 'mm' ? cat.nameMm : cat.name}
                          </p>
                          <p className="text-[11px] text-sky-300">
                            {lang === 'mm' ? 'ဂိမ်းအမျိုးအစား' : 'Game Category'}
                          </p>
                        </div>
                      </button>
                    ))}
                    {matchedProducts.slice(0, 6).map((prod) => (
                      <button
                        key={prod.id}
                        onClick={() => {
                          navigateToGame(prod.categoryId, prod.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-blue-500/20 border border-sky-400/20 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-white truncate">
                            {lang === 'mm' ? prod.nameMm : prod.name}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {prod.categoryName} · {prod.packageType}
                          </p>
                        </div>
                        <span className="font-mono-num text-xs font-bold text-sky-300 shrink-0">
                          {formatMmk(prod.priceMmk)} {t(lang, 'mmk')}
                        </span>
                      </button>
                    ))}
                  </div>
                )
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {activeCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        navigateToGame(cat.id);
                        setSearchOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-blue-500/20 border border-sky-400/20 text-xs text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'mm' ? cat.nameMm : cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
};
