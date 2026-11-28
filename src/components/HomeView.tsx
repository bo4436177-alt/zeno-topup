import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Gift,
  MessageSquare,
  Package,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';
import { formatMmk, resolveAssetUrl } from '../lib/utils';
import { GAME_ARTWORK } from '../data/defaultCatalogData';
import { StatusBadge } from './StatusBadge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const HomeView: React.FC = () => {
  const {
    lang,
    user,
    isAdmin,
    catalogLoading,
    categories,
    products,
    banners,
    orders,
    topBuyers,
    setAuthModalOpen,
    initializeCatalog,
    navigateToGame,
    navigateToOrder,
    setActiveTab,
    refreshAllData,
    showToast,
  } = useApp();

  const [slideIdx, setSlideIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [topBuyersOpen, setTopBuyersOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const featuredRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const activeBanners = banners.filter((b) => b.isActive);
  const activeCategories = categories.filter((c) => c.isActive);
  const visibleProducts = products.filter((p) => p.isVisible);
  const featuredProducts = visibleProducts.filter((p) => p.isFeatured || p.isPopular).slice(0, 6);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllData();
      showToast('info', lang === 'mm' ? 'အချက်အလက်များ အသစ်ပြန်ယူပြီးပါပြီ။' : 'Balance & store updated.');
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    showToast(
      'info',
      lang === 'mm'
        ? 'Browser Menu မှ "Add to Home screen" ကိုနှိပ်ပြီး App အဖြစ် ထည့်သွင်းအသုံးပြုနိုင်ပါသည်။'
        : 'Use your browser menu ("Add to Home screen") to pin Zeno TopUp as a quick app.'
    );
  };

  if (catalogLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-white/5" />
        <div className="h-16 rounded-2xl bg-white/5" />
        <div className="h-48 rounded-3xl bg-white/5" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  const currentBanner =
    activeBanners.length > 0 ? activeBanners[slideIdx % activeBanners.length] : null;
  const isWarningBanner = Boolean(
    currentBanner &&
      (currentBanner.id === 'banner_2' ||
        currentBanner.title.toLowerCase().includes('24-hour') ||
        currentBanner.titleMm.includes('၂၄'))
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Wallet Balance & 2x3 Quick-Action Cyber Panel (matching Reference Screenshot 2) */}
      <section className="glass-card-elevated rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Top Row: Cyber Ring Avatar + Balance + Refresh */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => (user ? setActiveTab('profile') : setAuthModalOpen(true))}
              aria-label={t(lang, 'navProfile')}
              className="w-14 h-14 rounded-2xl bg-[#071535] border-2 border-sky-400/70 shadow-[0_0_18px_rgba(56,189,248,0.35)] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full border-2 border-cyan-300/80 flex items-center justify-center text-sky-300">
                <UserCircle2 className="w-6 h-6" />
              </div>
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-sky-200/80">
                {lang === 'mm' ? 'လက်ကျန်ငွေ' : t(lang, 'walletBalance')}
              </p>
              <p className="font-mono-num text-2xl sm:text-3xl font-extrabold text-white leading-tight truncate">
                {user
                  ? `${formatMmk(user.walletBalanceMmk ?? 0)} ${t(lang, 'mmk')}`
                  : `0 ${t(lang, 'mmk')}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh balance and store"
            className="w-11 h-11 rounded-2xl bg-[#0D2152] hover:bg-[#143072] border border-sky-400/30 flex items-center justify-center text-sky-200 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* 2x3 Quick Action Buttons Grid */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {/* 1. Green Top Up Button */}
          <button
            type="button"
            onClick={() => setActiveTab('topup')}
            className="h-11 sm:h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.65)] transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span className="truncate">{t(lang, 'navTopup')}</span>
          </button>

          {/* 2. History */}
          <button
            type="button"
            onClick={() => setActiveTab('topup')}
            className="cyber-action-tile h-11 sm:h-12 rounded-xl text-slate-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <Clock className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="truncate">{t(lang, 'historyBtn')}</span>
          </button>

          {/* 3. Orders */}
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="cyber-action-tile h-11 sm:h-12 rounded-xl text-slate-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <ReceiptText className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="truncate">{t(lang, 'navOrders')}</span>
          </button>

          {/* 4. Messages */}
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className="cyber-action-tile h-11 sm:h-12 rounded-xl text-slate-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="truncate">{t(lang, 'navMessages')}</span>
          </button>

          {/* 5. Special Deals */}
          <button
            type="button"
            onClick={() =>
              featuredRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="cyber-action-tile h-11 sm:h-12 rounded-xl text-slate-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <Gift className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="truncate">{t(lang, 'dealsBtn')}</span>
          </button>

          {/* 6. Top Buyers */}
          <button
            type="button"
            onClick={() => setTopBuyersOpen(true)}
            className="cyber-action-tile h-11 sm:h-12 rounded-xl text-slate-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap px-2 cursor-pointer"
          >
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">{t(lang, 'topBuyersBtn')}</span>
          </button>
        </div>
      </section>

      {/* Quick VPN Services Card (VPN $, VPN €, VPN ¥) */}
      {(() => {
        const vpnCat = activeCategories.find((c) => c.id === 'cat_vpn');
        const vpnList = visibleProducts
          .filter((p) => p.categoryId === 'cat_vpn')
          .sort((a, b) => a.sortOrder - b.sortOrder);
        if (!vpnCat && vpnList.length === 0) return null;
        return (
          <section className="glass-card rounded-2xl p-3.5 sm:p-4 border border-cyan-400/35 bg-gradient-to-r from-[#091A42]/95 via-[#0B2252]/95 to-[#09183B]/95 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('vpn')}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
              >
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-cyan-300/50 bg-[#050C1F] shrink-0">
                  <img
                    src={resolveAssetUrl(vpnCat?.imageUrl || GAME_ARTWORK.vpnLogo)}
                    alt="VPN Services"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-white group-hover:text-cyan-200 transition-colors truncate">
                    {lang === 'mm' ? 'VPN ဝန်ဆောင်မှု (VPN Services)' : 'VPN Services'}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-cyan-200/80 truncate">
                    {lang === 'mm'
                      ? 'နှိပ်ပြီး KPay ဖြင့် ပြေစာပို့ဝယ်ယူနိုင်ပါသည်'
                      : 'Tap a plan to copy KPay & upload receipt'}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vpn')}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-bold text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'mm' ? 'VPN စာမျက်နှာ' : 'Open VPN'}
              </button>
            </div>

            {vpnList.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {vpnList.map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => navigateToGame('cat_vpn', vp.id)}
                    className="rounded-xl p-2 bg-[#07112B] hover:bg-[#0D1E4A] border border-sky-400/30 hover:border-cyan-300/70 text-left transition-all cursor-pointer flex items-center gap-2"
                  >
                    <img
                      src={resolveAssetUrl(vp.imageUrl || GAME_ARTWORK.vpnLogo)}
                      alt={vp.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg object-cover border border-sky-400/30 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-display text-xs sm:text-sm font-extrabold text-white truncate block">
                        {lang === 'mm' ? vp.nameMm : vp.name}
                      </span>
                      <span className="font-mono-num text-[10px] sm:text-xs font-bold text-sky-300 truncate block">
                        {formatMmk(vp.priceMmk)} {t(lang, 'mmk')}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* 2. Quick App / Install Bar matching Reference Screenshot 2 */}
      <section className="glass-card rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-white p-1 border border-sky-300/60 shrink-0 overflow-hidden">
            <img
              src={resolveAssetUrl(GAME_ARTWORK.logo)}
              alt="Zeno TopUp App"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">ZENO TOPUP</p>
            <p className="text-xs text-sky-200/75 truncate">Fast, secure &amp; better</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstallClick}
          className="neon-glow-btn h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Install</span>
          <Download className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Catalog Not Yet Seeded Notice */}
      {activeCategories.length === 0 && (
        <section className="glass-card-elevated rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-sky-400/35 flex items-center justify-center mx-auto text-sky-300">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">
            {t(lang, 'catalogPendingTitle')}
          </h2>
          <p className="text-sm text-slate-300 max-w-lg mx-auto">
            {t(lang, 'catalogPendingDesc')}
          </p>
          {isAdmin ? (
            <button
              onClick={() => initializeCatalog(true)}
              className="neon-glow-btn px-6 py-3 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'seedCatalogBtn')}
            </button>
          ) : !user ? (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="neon-glow-btn px-6 py-3 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              {t(lang, 'loginBtn')}
            </button>
          ) : null}
        </section>
      )}

      {/* 3. Cyber Announcement Carousel (2 Pages: Official Guarantee + 24h Receipt Rule) */}
      {currentBanner && (
        <section
          aria-label="Store Announcements"
          className={`relative overflow-hidden rounded-3xl border transition-colors ${
            isWarningBanner
              ? 'bg-gradient-to-br from-[#1B1024] via-[#10183A] to-[#230E1D] border-amber-400/45 shadow-[0_8px_28px_-10px_rgba(245,158,11,0.35)]'
              : 'bg-gradient-to-br from-[#0A1F4D] via-[#0B183B] to-[#08245C] border-sky-400/40 shadow-[0_8px_28px_-10px_rgba(37,99,235,0.5)]'
          }`}
        >
          <div className="p-4 sm:p-6 flex flex-row items-center gap-4 sm:gap-7">
            <div className="w-28 sm:w-44 lg:w-48 aspect-[3/4] rounded-2xl overflow-hidden border border-sky-300/35 bg-[#050C1F] shrink-0 shadow-xl">
              <img
                src={resolveAssetUrl(currentBanner.imageUrl || GAME_ARTWORK.adminAnnouncement)}
                alt={lang === 'mm' ? currentBanner.titleMm : currentBanner.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2.5 sm:space-y-3">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold">
                {isWarningBanner ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <BadgeCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                )}
                <span className={isWarningBanner ? 'text-amber-300' : 'text-sky-300'}>
                  {isWarningBanner
                    ? lang === 'mm'
                      ? 'သတိပေးကြေညာချက် · စည်းကမ်းချက်'
                      : 'Important Policy Notice'
                    : lang === 'mm'
                    ? 'ကြေညာချက် · တရားဝင်စတိုး'
                    : 'Official Announcement'}
                </span>
              </div>

              <h2 className="font-display text-base sm:text-2xl font-bold text-white leading-snug text-balance">
                {lang === 'mm' ? currentBanner.titleMm : currentBanner.title}
              </h2>

              {(currentBanner.subtitle || currentBanner.subtitleMm) && (
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isWarningBanner ? 'text-amber-100/90 font-medium' : 'text-sky-100/85'
                  }`}
                >
                  {lang === 'mm'
                    ? currentBanner.subtitleMm || currentBanner.subtitle
                    : currentBanner.subtitle}
                </p>
              )}

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() =>
                    currentBanner.targetCategoryId
                      ? navigateToGame(currentBanner.targetCategoryId)
                      : activeCategories[0] && navigateToGame(activeCategories[0].id)
                  }
                  className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                    isWarningBanner
                      ? 'bg-amber-600/85 hover:bg-amber-500 border border-amber-400/40'
                      : 'neon-glow-btn'
                  }`}
                >
                  <span>
                    {lang === 'mm'
                      ? currentBanner.ctaTextMm || t(lang, 'topUpNow')
                      : currentBanner.ctaText || t(lang, 'topUpNow')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                {activeBanners.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setSlideIdx(
                          (prev) => (prev - 1 + activeBanners.length) % activeBanners.length
                        )
                      }
                      aria-label="Previous announcement"
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-sky-400/25 flex items-center justify-center text-slate-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      {activeBanners.map((b, i) => (
                        <button
                          key={b.id}
                          onClick={() => setSlideIdx(i)}
                          aria-label={`Announcement page ${i + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            i === slideIdx % activeBanners.length
                              ? isWarningBanner
                                ? 'w-6 bg-amber-400'
                                : 'w-6 bg-sky-400'
                              : 'w-2 bg-white/30 hover:bg-white/55'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() => setSlideIdx((prev) => (prev + 1) % activeBanners.length)}
                      aria-label="Next announcement"
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-sky-400/25 flex items-center justify-center text-slate-200 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. POPULAR GAMES Section (Cyber-Framed Cards + Inline Auto-Expand Packages) */}
      {activeCategories.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-sky-300" />
              <h2 className="font-display text-base sm:text-xl font-extrabold tracking-wide text-white">
                {t(lang, 'popularGames')}
              </h2>
            </div>
            <button
              onClick={() => {
                if (activeCategories[0]) navigateToGame(activeCategories[0].id);
              }}
              className="text-xs sm:text-sm font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {activeCategories.map((cat) => {
              const count = visibleProducts.filter((p) => p.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  onClick={() => navigateToGame(cat.id)}
                  className="group rounded-2xl p-1.5 text-left transition-all duration-200 cursor-pointer flex flex-col border-2 bg-[#091638] border-sky-400/35 hover:border-sky-300/80 hover:-translate-y-0.5"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#050C1F]">
                    <img
                      src={resolveAssetUrl(cat.imageUrl || GAME_ARTWORK.mlbb)}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050C1F]/90 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2 right-2">
                      <span className="font-mono-num text-[10px] font-semibold text-sky-300">
                        {count} {t(lang, 'packagesAvailable')}
                      </span>
                    </div>
                  </div>
                  <div className="px-1.5 py-2.5 text-center">
                    <h3 className="font-display text-xs sm:text-sm font-bold line-clamp-1 transition-colors text-white group-hover:text-sky-200">
                      {lang === 'mm' ? cat.nameMm : cat.name}
                    </h3>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Featured Products Section */}
      {featuredProducts.length > 0 && (
        <section ref={featuredRef} id="featured-packages" className="space-y-3.5 scroll-mt-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-sky-400" />
              <h2 className="font-display text-base sm:text-xl font-bold text-white">
                {t(lang, 'featuredProducts')}
              </h2>
            </div>
            <button
              onClick={() => {
                if (activeCategories[0]) navigateToGame(activeCategories[0].id);
              }}
              className="text-xs sm:text-sm font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {featuredProducts.map((prod) => (
              <div
                key={prod.id}
                onClick={() => navigateToGame(prod.categoryId, prod.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') navigateToGame(prod.categoryId, prod.id);
                }}
                className="glass-card rounded-2xl p-3.5 hover:border-sky-400/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex items-center gap-3.5"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#050C1F] shrink-0 border border-sky-400/25">
                  <img
                    src={resolveAssetUrl(prod.imageUrl || GAME_ARTWORK.mlbb)}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-400 truncate">
                    {prod.categoryName} · {prod.packageType}
                  </p>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate mt-0.5">
                    {lang === 'mm' ? prod.nameMm : prod.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-mono-num text-sm font-bold text-sky-300">
                      {formatMmk(prod.priceMmk)} {t(lang, 'mmk')}
                    </span>
                    {prod.originalPriceMmk && prod.originalPriceMmk > prod.priceMmk ? (
                      <span className="font-mono-num text-xs text-slate-500 line-through">
                        {formatMmk(prod.originalPriceMmk)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className="px-3 py-2 rounded-xl bg-blue-600/25 text-sky-200 border border-sky-400/35 text-xs font-semibold whitespace-nowrap shrink-0">
                  {t(lang, 'topUpNow')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Recent Orders Section */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-base sm:text-xl font-bold text-white">
              {t(lang, 'recentOrders')}
            </h2>
          </div>
          {user && orders.length > 0 && (
            <button
              onClick={() => setActiveTab('orders')}
              className="text-xs sm:text-sm font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {!user ? (
          <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{t(lang, 'signInPrompt')}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'mm'
                    ? 'သင့်အော်ဒါများကို သီးသန့်လုံခြုံစွာ ကြည့်ရှုစစ်ဆေးနိုင်ပါသည်။'
                    : 'Orders are private and tied securely to your customer account.'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="neon-glow-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'loginBtn')} / {t(lang, 'signUpBtn')}
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">{t(lang, 'noOrdersYet')}</p>
            <p className="text-xs text-slate-400">{t(lang, 'noOrdersDesc')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.slice(0, 3).map((ord) => (
              <button
                key={ord.id}
                onClick={() => navigateToOrder(ord.id)}
                className="glass-card rounded-2xl p-4 text-left hover:border-sky-400/50 transition-colors cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-sky-300">
                    {ord.orderCode}
                  </span>
                  <StatusBadge status={ord.status} lang={lang} compact />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white truncate">{ord.productName}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {ord.categoryName} · ID: <span className="font-mono-num">{ord.playerId}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <span className="text-slate-400">{ord.paymentMethodName}</span>
                  <span className="font-mono-num font-bold text-white">
                    {formatMmk(ord.totalPriceMmk)} {t(lang, 'mmk')}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Top Buyers Leaderboard Modal */}
      {topBuyersOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-elevated rounded-3xl max-w-md w-full p-6 space-y-4 relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setTopBuyersOpen(false)}
              aria-label={t(lang, 'close')}
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5 pr-8">
              <Crown className="w-5 h-5 text-amber-400 shrink-0" />
              <h3 className="font-display text-lg font-bold text-white">
                {t(lang, 'topBuyersTitle')}
              </h3>
            </div>

            {topBuyers.length === 0 ? (
              <p className="py-8 text-center text-xs sm:text-sm text-slate-400">
                {t(lang, 'noTopBuyersYet')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {topBuyers.map((entry) => (
                  <div
                    key={entry.rank}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#081330]/90 border border-sky-400/20"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-mono-num w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                          entry.rank === 1
                            ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                            : entry.rank === 2
                            ? 'bg-slate-400/20 text-slate-200 border border-slate-300/30'
                            : entry.rank === 3
                            ? 'bg-orange-500/20 text-orange-300 border border-orange-400/30'
                            : 'bg-white/5 text-slate-300'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {entry.displayName}
                        </p>
                        <p className="font-mono-num text-[11px] text-slate-400">
                          {entry.orderCount} {t(lang, 'navOrders')}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs sm:text-sm font-bold text-sky-300 shrink-0">
                      {formatMmk(entry.totalSpentMmk)} {t(lang, 'mmk')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
