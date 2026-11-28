import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  CloudUpload,
  Copy,
  CreditCard,
  Gamepad2,
  Globe,
  HelpCircle,
  Minus,
  PenLine,
  Plus,
  Server,
  Trash2,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';
import { compressImageToDataUrl, formatMmk, resolveAssetUrl } from '../lib/utils';
import { GAME_ARTWORK } from '../data/defaultCatalogData';
import { Product } from '../types';

const SERVER_REGIONS = [
  { id: 'Global', label: 'Global', code: 'GL' },
  { id: 'Malaysia', label: 'Malaysia', code: 'MY' },
  { id: 'Philippine', label: 'Philippine', code: 'PH' },
  { id: 'Singapore', label: 'Singapore', code: 'SG' },
  { id: 'Indonesia', label: 'Indonesia', code: 'ID' },
  { id: 'Russia', label: 'Russia', code: 'RU' },
  { id: 'Turkey', label: 'Turkey', code: 'TR' },
];

interface SavedGameId {
  id: string;
  categoryId: string;
  playerId: string;
  serverId?: string;
}

const SAVED_IDS_KEY = 'zeno_saved_game_ids_v1';

const PASS_INFO_MAP: Record<
  string,
  { titleEn: string; titleMm: string; bodyEn: string; bodyMm: string }
> = {
  prod_mlbb_weekly: {
    titleEn: 'Weekly Pass Limit Notice',
    titleMm: 'Weekly Pass သတိပြုရန်',
    bodyEn: 'Maximum 10 Weekly Passes can be purchased. You can add more again after 7 days.',
    bodyMm: '10ခုသာဝယ်ယူလို့ရပါသည်။ 7ရက်ကြာခဲ့လျှင်ထပ်ထည့်လို့ရပါမည်။',
  },
  prod_mlbb_weekly_elite: {
    titleEn: 'Weekly Elite Limit Notice',
    titleMm: 'အပတ်စဉ် Elite သတိပြုရန်',
    bodyEn: 'Can only be topped up once per week. You cannot add another before the week is complete.',
    bodyMm: 'တစ်ပတ်တစ်ခါထည့်လို့ရပါသည်။ ရက်မပြည့်ခင်ထပ်ထည့်၍မရပါ။',
  },
  prod_mlbb_monthly_epic: {
    titleEn: 'Monthly Epic Limit Notice',
    titleMm: 'လစဉ် Epic သတိပြုရန်',
    bodyEn: 'Can only be topped up once per month. You cannot add another before the month is complete.',
    bodyMm: 'တစ်လတစ်ခါထည့်လို့ရပါသည်။ တစ်လမပြည့်ခင်ထပ်ထည့်၍မရပါ။',
  },
};

export const GamesView: React.FC = () => {
  const {
    lang,
    user,
    profile,
    categories,
    products,
    paymentMethods,
    selectedCategoryId,
    selectedProductId: contextProductId,
    setSelectedProductId: setContextProductId,
    setActiveTab,
    setAuthModalOpen,
    placeOrder,
    showToast,
    navigateToOrder,
  } = useApp();

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const activeCategory = useMemo(() => {
    if (selectedCategoryId) {
      const found = activeCategories.find((c) => c.id === selectedCategoryId);
      if (found) return found;
    }
    return activeCategories[0] || null;
  }, [activeCategories, selectedCategoryId]);

  useEffect(() => {
    if (activeCategory?.id === 'cat_vpn') {
      setActiveTab('vpn');
    }
  }, [activeCategory?.id, setActiveTab]);

  const categoryProducts = useMemo(() => {
    if (!activeCategory) return [];
    return products.filter((p) => p.categoryId === activeCategory.id && p.isVisible);
  }, [products, activeCategory]);

  const packageTypes = useMemo(() => {
    const types = Array.from(new Set(categoryProducts.map((p) => p.packageType)));
    return [t(lang, 'allPackages'), ...types];
  }, [categoryProducts, lang]);

  const [selectedType, setSelectedType] = useState<string>(t(lang, 'allPackages'));
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [passInfoProductId, setPassInfoProductId] = useState<string | null>(null);
  const [serverRegion, setServerRegion] = useState<string>('Global');
  const [playerId, setPlayerId] = useState('');
  const [serverId, setServerId] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [detailsConfirmed, setDetailsConfirmed] = useState(false);

  // Payment mode inside modal: default Wallet (matching clean balance strip), optional direct KPay/Wave/AYA
  const [useDirectTransfer, setUseDirectTransfer] = useState(false);
  const [selectedPmId, setSelectedPmId] = useState<string>('');
  const [senderName, setSenderName] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Saved IDs state
  const [savedIds, setSavedIds] = useState<SavedGameId[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_IDS_KEY);
      return raw ? (JSON.parse(raw) as SavedGameId[]) : [];
    } catch {
      return [];
    }
  });
  const [savedMenuOpen, setSavedMenuOpen] = useState(false);

  const categorySavedIds = useMemo(
    () => savedIds.filter((item) => item.categoryId === activeCategory?.id),
    [savedIds, activeCategory?.id]
  );

  useEffect(() => {
    setSelectedType(t(lang, 'allPackages'));
    setServerRegion('Global');
    setSavedMenuOpen(false);
    if (contextProductId && categoryProducts.some((p) => p.id === contextProductId)) {
      setSelectedProductId(contextProductId);
      setQuantity(1);
      setDetailsConfirmed(false);
      setCheckoutOpen(true);
    } else {
      setCheckoutOpen(false);
      setSelectedProductId(categoryProducts[0]?.id || '');
    }
  }, [activeCategory?.id, contextProductId]);

  useEffect(() => {
    if (profile?.phone && !phone) {
      setPhone(profile.phone);
    }
    if (profile?.displayName && !senderName) {
      setSenderName(profile.displayName);
    }
  }, [profile?.phone, profile?.displayName]);

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((pm) => pm.isActive),
    [paymentMethods]
  );

  useEffect(() => {
    if (activePaymentMethods.length > 0 && !activePaymentMethods.some((p) => p.id === selectedPmId)) {
      setSelectedPmId(activePaymentMethods[0].id);
    }
  }, [activePaymentMethods, selectedPmId]);

  const filteredProducts = useMemo(() => {
    const allLabel = t(lang, 'allPackages');
    if (selectedType === allLabel || !packageTypes.includes(selectedType)) {
      return categoryProducts;
    }
    return categoryProducts.filter((p) => p.packageType === selectedType);
  }, [categoryProducts, selectedType, packageTypes, lang]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of filteredProducts) {
      const group = p.packageType || 'Packages';
      const arr = map.get(group) || [];
      arr.push(p);
      map.set(group, arr);
    }
    return Array.from(map.entries());
  }, [filteredProducts]);

  const selectedProduct = useMemo(
    () => categoryProducts.find((p) => p.id === selectedProductId) || filteredProducts[0] || null,
    [categoryProducts, filteredProducts, selectedProductId]
  );

  const selectedPm = useMemo(
    () => activePaymentMethods.find((p) => p.id === selectedPmId) || activePaymentMethods[0] || null,
    [activePaymentMethods, selectedPmId]
  );

  const totalPrice = selectedProduct ? selectedProduct.priceMmk * quantity : 0;
  const walletBalance = user?.walletBalanceMmk ?? 0;
  const hasEnoughWallet = walletBalance >= totalPrice;
  const supportsServerRegion = Boolean(activeCategory && activeCategory.id === 'cat_mlbb');

  const persistSavedIds = (next: SavedGameId[]) => {
    setSavedIds(next);
    try {
      localStorage.setItem(SAVED_IDS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSaveCurrentId = () => {
    if (!activeCategory) return;
    const pId = playerId.trim();
    const sId = serverId.trim();
    if (!pId) {
      if (categorySavedIds.length > 0) {
        setSavedMenuOpen((prev) => !prev);
      } else {
        showToast(
          'info',
          lang === 'mm' ? 'သိမ်းဆည်းရန် Game ID ထည့်သွင်းပါ။' : 'Enter a Game ID first to save it.'
        );
      }
      return;
    }
    if (activeCategory.requiresServerId && !sId) {
      showToast(
        'info',
        lang === 'mm' ? 'Server ID ထည့်သွင်းပြီးမှ သိမ်းဆည်းပါ။' : 'Enter Server ID before saving.'
      );
      return;
    }

    const exists = savedIds.some(
      (item) =>
        item.categoryId === activeCategory.id &&
        item.playerId === pId &&
        (item.serverId || '') === sId
    );
    if (exists) {
      setSavedMenuOpen((prev) => !prev);
      return;
    }

    const next: SavedGameId[] = [
      {
        id: `${Date.now()}`,
        categoryId: activeCategory.id,
        playerId: pId,
        ...(sId ? { serverId: sId } : {}),
      },
      ...savedIds,
    ].slice(0, 20);
    persistSavedIds(next);
    showToast('success', lang === 'mm' ? 'Game ID သိမ်းဆည်းပြီးပါပြီ။' : 'Game ID saved!');
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast('error', 'Unable to copy automatically.');
    }
  };

  const handleSelectPackage = (prodId: string) => {
    setSelectedProductId(prodId);
    setQuantity(1);
    setDetailsConfirmed(false);
    setUseDirectTransfer(false);
    setPaymentReference('');
    setScreenshotUrl('');
    setCheckoutOpen(true);
  };

  const closeCheckoutModal = () => {
    setCheckoutOpen(false);
    setContextProductId(null);
    setSavedMenuOpen(false);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!activeCategory || !selectedProduct) {
      showToast('error', 'Please select a game and package.');
      return;
    }
    if (!playerId.trim()) {
      showToast('error', lang === 'mm' ? 'Game ID ထည့်သွင်းပါ။' : 'Please enter your Game ID.');
      return;
    }
    if (activeCategory.requiresServerId && !serverId.trim()) {
      showToast('error', lang === 'mm' ? 'Server ID ထည့်သွင်းပါ။' : 'Please enter your Server ID.');
      return;
    }
    if (!detailsConfirmed) {
      showToast(
        'error',
        lang === 'mm'
          ? 'အချက်အလက်များမှန်ကန်ပါတယ် ကို အမှန်ခြစ်ပေးပါ။'
          : 'Please confirm that all account details are correct.'
      );
      return;
    }

    if (!useDirectTransfer) {
      if (!hasEnoughWallet) {
        showToast('error', t(lang, 'insufficientWallet'));
        return;
      }
    } else {
      if (!selectedPm) {
        showToast('error', 'Please select a payment method.');
        return;
      }
      if (phone.trim().length < 6) {
        showToast(
          'error',
          lang === 'mm' ? 'မှန်ကန်သော ဖုန်းနံပါတ် ထည့်သွင်းပါ။' : 'Please enter a valid phone number.'
        );
        return;
      }
      if (paymentReference.trim().length > 0 && paymentReference.trim().length < 3) {
        showToast('error', t(lang, 'paymentRefRequired'));
        return;
      }
    }

    const noteWithServer = supportsServerRegion ? `[Server: ${serverRegion}]` : '';

    setSubmitting(true);
    try {
      const created = await placeOrder({
        category: activeCategory,
        product: selectedProduct,
        playerId: playerId.trim(),
        serverId: activeCategory.requiresServerId ? serverId.trim() : '',
        customerPhone: phone.trim() || profile?.phone || '',
        senderName: useDirectTransfer ? senderName.trim() || profile?.displayName || '' : profile?.displayName || '',
        senderPhone: phone.trim() || profile?.phone || '',
        quantity,
        paymentMethod: useDirectTransfer
          ? selectedPm!
          : { id: 'pm_wallet', name: 'ZENO Wallet' },
        paymentReference: useDirectTransfer ? paymentReference.trim() : '',
        paymentNote: noteWithServer,
        screenshotUrl: useDirectTransfer ? screenshotUrl || undefined : undefined,
      });
      showToast(
        'success',
        lang === 'mm'
          ? `အော်ဒါ ${created.orderCode} ဝယ်ယူမှု အောင်မြင်ပါသည်။`
          : `Order ${created.orderCode} placed successfully!`
      );
      closeCheckoutModal();
      navigateToOrder(created.id);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to submit order.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (activeCategories.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-10 text-center space-y-3">
        <Gamepad2 className="w-10 h-10 text-sky-400 mx-auto" />
        <h2 className="font-display text-xl font-bold text-white">{t(lang, 'catalogPendingTitle')}</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">{t(lang, 'catalogPendingDesc')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Dedicated Single-Game Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0D2152] hover:bg-[#143072] border border-sky-400/30 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-sky-300" />
          <span>{lang === 'mm' ? 'ပင်မစာမျက်နှာသို့' : 'Back to Home'}</span>
        </button>

        {activeCategory && (
          <span className="font-mono-num text-xs font-semibold text-sky-300 px-3 py-1.5 rounded-xl bg-[#091638] border border-sky-400/25 truncate">
            {categoryProducts.length} {t(lang, 'packagesAvailable')}
          </span>
        )}
      </div>

      {activeCategory && (
        <div className="space-y-5">
          {/* Game Identity Banner */}
          <div className="relative rounded-3xl overflow-hidden border border-sky-400/35 bg-[#081534] shadow-xl">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-30 blur-xl scale-110 pointer-events-none"
            >
              <img
                src={resolveAssetUrl(activeCategory.imageUrl || GAME_ARTWORK.mlbb)}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#06102A]/95 via-[#071436]/85 to-[#06102A]/95" />
            <div className="relative p-4 sm:p-5 flex items-center gap-4">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-sky-300/60 bg-[#050C1F] shrink-0 shadow-[0_0_24px_-4px_rgba(56,189,248,0.5)]">
                <img
                  src={resolveAssetUrl(activeCategory.imageUrl || GAME_ARTWORK.mlbb)}
                  alt={activeCategory.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white leading-tight">
                  {lang === 'mm' ? activeCategory.nameMm : activeCategory.name}
                </h1>
                <p className="text-xs sm:text-sm text-sky-100/80 line-clamp-2 mt-1 leading-relaxed">
                  {lang === 'mm'
                    ? activeCategory.descriptionMm || activeCategory.description
                    : activeCategory.description}
                </p>
              </div>
            </div>
          </div>

          {/* Server Region Selector Card (Mobile Legends) */}
          {supportsServerRegion && (
            <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#121638]/95 via-[#0E1639]/95 to-[#1A133C]/95 border border-indigo-400/35 space-y-3.5 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600/25 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">
                    {lang === 'mm' ? 'Server ရွေးပါ' : 'Select Server'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {lang === 'mm'
                      ? 'မိမိဝယ်ယူလိုသည့်ဆာဗာကို ရွေးပါ'
                      : 'Choose the game server region for your account'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {SERVER_REGIONS.map((srv) => {
                  const active = serverRegion === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => setServerRegion(srv.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                        active
                          ? 'bg-sky-500 text-white border-sky-300 shadow-[0_0_16px_-4px_rgba(56,189,248,0.75)]'
                          : 'bg-[#09122B] hover:bg-[#13214A] text-slate-200 border-white/15'
                      }`}
                    >
                      {srv.id === 'Global' ? (
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <span className="font-mono-num text-[10px] font-bold opacity-80">
                          {srv.code}
                        </span>
                      )}
                      <span>{srv.label}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Package Type Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {packageTypes.map((pkgType) => {
              const active = selectedType === pkgType;
              return (
                <button
                  key={pkgType}
                  type="button"
                  onClick={() => setSelectedType(pkgType)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-white text-slate-900 border-white shadow-md'
                      : 'bg-[#101C45] text-slate-200 hover:bg-[#16275E] border-sky-400/25'
                  }`}
                >
                  {pkgType}
                </button>
              );
            })}
          </div>

          {/* Grouped Cyber Package Sections (tapping any package opens the Checkout Popup Modal) */}
          {groupedSections.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
              {lang === 'mm' ? 'ဤအမျိုးအစားတွင် ပက်ကေ့ချ် မရှိသေးပါ။' : 'No packages available in this category yet.'}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedSections.map(([sectionTitle, sectionProducts]) => {
                const isDoubleDiamond = sectionTitle.includes('2 ×') || sectionTitle.includes('2x');
                return (
                  <div key={sectionTitle} className="space-y-3">
                    <div className="rounded-xl bg-[#10204A]/90 border border-sky-400/25 px-4 py-2.5 space-y-1">
                      <h3 className="font-display text-sm sm:text-base font-bold text-white">
                        {sectionTitle}
                      </h3>
                      {isDoubleDiamond && (
                        <p className="text-xs text-emerald-400 leading-relaxed">
                          {lang === 'mm'
                            ? 'Game Account တစ်ခုလျှင် တစ်မျိုးကိုတစ်ကြိမ်သာနှစ်ဆရပါတယ်။ တခြားမှာ ဖြည့်သွင်းဖူးပြီးသားဖြစ်နေပါက နှစ်ဆ မရတော့ပါ...'
                            : 'First-recharge double diamond bonus applies once per account tier.'}
                        </p>
                      )}
                    </div>

                    {/* Responsive 3-Column Mobile / Multi-Column Desktop Package Cards */}
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                      {sectionProducts.map((prod) => {
                        const isSelected = checkoutOpen && selectedProduct?.id === prod.id;
                        const hasInfo = Boolean(PASS_INFO_MAP[prod.id]);
                        return (
                          <div
                            key={prod.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectPackage(prod.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectPackage(prod.id);
                              }
                            }}
                            className={`relative rounded-2xl p-2.5 sm:p-3 text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-2 border-2 ${
                              isSelected
                                ? 'bg-gradient-to-b from-[#16306F] to-[#0B1940] border-sky-300 shadow-[0_0_20px_-4px_rgba(56,189,248,0.75)] -translate-y-0.5'
                                : 'bg-gradient-to-b from-[#0E1E4A] to-[#08122E] border-indigo-400/35 hover:border-sky-400/70'
                            }`}
                          >
                            {hasInfo && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPassInfoProductId(prod.id);
                                }}
                                aria-label={`${prod.name} purchase limit info`}
                                className="absolute top-1.5 left-1.5 z-10 w-5 h-5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shadow cursor-pointer"
                              >
                                ?
                              </button>
                            )}

                            <span
                              aria-hidden="true"
                              className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow"
                            >
                              <Zap className="w-2.5 h-2.5 fill-white" />
                            </span>

                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-[#060E24] border border-sky-400/25 mt-2 shrink-0">
                              <img
                                src={resolveAssetUrl(prod.imageUrl || activeCategory.imageUrl || GAME_ARTWORK.mlbb)}
                                alt={prod.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            </div>

                            <p className="font-display text-xs sm:text-sm font-bold text-white leading-tight line-clamp-2 min-h-[2rem] flex items-center justify-center">
                              {lang === 'mm' ? prod.nameMm : prod.name}
                            </p>

                            <div
                              className={`w-full py-1.5 px-1.5 rounded-lg border font-mono-num text-[11px] sm:text-xs font-bold transition-colors ${
                                isSelected
                                  ? 'bg-sky-500 text-white border-sky-300'
                                  : 'bg-[#091536] text-slate-100 border-sky-400/30'
                              }`}
                            >
                              {formatMmk(prod.priceMmk)} {t(lang, 'mmk')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Checkout Popup Modal (matching Reference Screenshot 2: အချက်အလက်များဖြည့်သွင်းပါ) */}
      {checkoutOpen && activeCategory && selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={closeCheckoutModal}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitOrder}
            className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#0F214E] to-[#081330] border border-sky-400/35 shadow-[0_24px_60px_-12px_rgba(3,8,24,0.9)] p-4 sm:p-5 space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                {lang === 'mm' ? 'အချက်အလက်များဖြည့်သွင်းပါ' : 'Enter Order Details'}
              </h2>
              <button
                type="button"
                onClick={closeCheckoutModal}
                aria-label={t(lang, 'close')}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* White Notice Card */}
            <div className="rounded-2xl bg-white text-slate-900 px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed shadow-sm">
              {activeCategory.id === 'cat_vpn'
                ? lang === 'mm'
                  ? 'VPN အကောင့်အချက်အလက်များ ပေးပို့နိုင်ရန် သင့် Telegram / ဖုန်းနံပါတ် သို့မဟုတ် အီးမေးလ်ကို မှန်ကန်စွာ ထည့်သွင်းပေးပါ။'
                  : 'Enter your Telegram username, phone number, or email accurately to receive your VPN account details.'
                : lang === 'mm'
                ? 'ဂိမ်းအကောင့်တစ်ခုလျှင် 10 ကြိမ် အများဆုံး ဝယ်ယူနိုင်ပါတယ်။ အသေးစိတ်ကို အသုံးပြုနည်းလမ်းညွှန် နေရာမှာ ကြည့်နိုင်ပါတယ်...'
                : 'You can purchase up to 10 times per game account. Check the usage guide for more details.'}
            </div>

            {/* Account Info Header + Save ID Pill */}
            <div className="space-y-2 relative">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <PenLine className="w-4 h-4 text-sky-300" />
                  <span>Account Info</span>
                  {supportsServerRegion && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-400/30">
                      {serverRegion}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {categorySavedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSavedMenuOpen((prev) => !prev)}
                      className="px-2.5 py-1 rounded-full bg-[#13295E] hover:bg-[#19357A] border border-sky-400/30 text-[11px] font-semibold text-sky-200 cursor-pointer"
                    >
                      {lang === 'mm' ? 'ရွေးမည်' : 'Saved'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveCurrentId}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-bold shadow cursor-pointer hover:bg-slate-100"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-slate-700" />
                    <span>Save ID</span>
                    <span className="font-mono-num min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {categorySavedIds.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Saved IDs Quick Picker */}
              {savedMenuOpen && categorySavedIds.length > 0 && (
                <div className="rounded-xl bg-[#07112B] border border-sky-400/30 p-2 space-y-1.5 max-h-36 overflow-y-auto">
                  {categorySavedIds.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-blue-500/20"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlayerId(item.playerId);
                          if (item.serverId) setServerId(item.serverId);
                          setSavedMenuOpen(false);
                        }}
                        className="flex-1 text-left font-mono-num text-xs text-white cursor-pointer"
                      >
                        {item.playerId}
                        {item.serverId ? ` (${item.serverId})` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistSavedIds(savedIds.filter((x) => x.id !== item.id))
                        }
                        aria-label="Remove saved ID"
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Combined [ Game Id ] ( [ Server Id ] ) Segmented Input */}
              {activeCategory.requiresServerId ? (
                <div className="flex items-center rounded-xl bg-[#081330] border border-sky-400/30 overflow-hidden h-11">
                  <input
                    type="text"
                    required
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    placeholder="Game Id"
                    className="flex-1 min-w-0 h-full px-3 bg-transparent text-sm text-white text-center placeholder:text-slate-400 focus:outline-none"
                  />
                  <span className="h-full px-2.5 flex items-center justify-center border-x border-sky-400/20 text-slate-300 font-semibold text-sm select-none">
                    (
                  </span>
                  <input
                    type="text"
                    required
                    value={serverId}
                    onChange={(e) => setServerId(e.target.value)}
                    placeholder="Server Id"
                    className="w-[42%] min-w-0 h-full px-3 bg-transparent text-sm text-white text-center placeholder:text-slate-400 focus:outline-none"
                  />
                  <span className="h-full px-2.5 flex items-center justify-center border-l border-sky-400/20 text-slate-300 font-semibold text-sm select-none">
                    )
                  </span>
                </div>
              ) : (
                <input
                  type="text"
                  required
                  value={playerId}
                  onChange={(e) => setPlayerId(e.target.value)}
                  placeholder={
                    lang === 'mm'
                      ? activeCategory.playerIdLabelMm || 'Game Id'
                      : activeCategory.playerIdLabel || 'Game Id'
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[#081330] border border-sky-400/30 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
              )}
            </div>

            {/* Package & Price Row (ပမာဏ) */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-white">
                {lang === 'mm' ? 'ပမာဏ' : 'Package'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-11 px-3.5 rounded-xl bg-[#081330] border border-sky-400/30 flex items-center text-xs sm:text-sm font-semibold text-white truncate">
                  {lang === 'mm' ? selectedProduct.nameMm : selectedProduct.name}
                </div>
                <div className="h-11 px-3.5 rounded-xl bg-[#081330] border border-sky-400/30 flex items-center font-mono-num text-xs sm:text-sm font-bold text-white">
                  {formatMmk(totalPrice)} {t(lang, 'mmk')}
                </div>
              </div>
            </div>

            {/* Quantity Row (အကြိမ်ရေ) */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-white">
                {lang === 'mm' ? 'အကြိမ်ရေ' : 'Quantity'}
              </label>
              <div className="flex items-center justify-between h-11 px-2 rounded-xl bg-[#081330] border border-sky-400/30">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num text-sm font-bold text-white">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* White Wallet Balance Strip (matching Screenshot 2) */}
            <div className="rounded-xl bg-white px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-emerald-700 mx-auto">
                {lang === 'mm' ? 'လက်ကျန်ငွေ' : 'Balance'} = {formatMmk(walletBalance)} {t(lang, 'mmk')}
              </span>
            </div>

            {/* Compact Helper when Wallet Balance is Low or Direct Transfer is Toggled */}
            {(!user || !hasEnoughWallet || useDirectTransfer) && (
              <div className="rounded-xl bg-[#07112B] border border-sky-400/25 p-3 space-y-2.5 text-xs">
                {!user ? (
                  <div className="flex items-center justify-between gap-2 text-sky-200">
                    <span className="flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0 text-sky-400" />
                      {t(lang, 'loginRequiredDesc')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 text-white font-semibold shrink-0 cursor-pointer"
                    >
                      {t(lang, 'loginBtn')}
                    </button>
                  </div>
                ) : !useDirectTransfer ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-amber-300">
                      {lang === 'mm' ? 'လက်ကျန်ငွေ မလုံလောက်ပါ။' : 'Insufficient wallet balance.'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          closeCheckoutModal();
                          setActiveTab('topup');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Wallet className="w-3 h-3" />
                        <span>{t(lang, 'navTopup')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUseDirectTransfer(true)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600/35 hover:bg-blue-600/50 border border-sky-400/30 text-sky-200 font-semibold cursor-pointer"
                      >
                        KPay / Wave / AYA
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sky-300">
                        {lang === 'mm' ? 'ငွေလွှဲဖြင့် ပေးချေမည်' : 'Pay by Transfer'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setUseDirectTransfer(false)}
                        className="text-[11px] text-slate-300 hover:text-white underline cursor-pointer"
                      >
                        {lang === 'mm' ? 'Wallet သုံးမည်' : 'Use Wallet'}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {activePaymentMethods.map((pm) => {
                        const active = selectedPm?.id === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setSelectedPmId(pm.id)}
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              active
                                ? 'bg-blue-600/35 border-sky-400 text-white'
                                : 'bg-[#081330] border-white/10 text-slate-300'
                            }`}
                          >
                            {pm.code === 'KPAY' ? 'KPay' : pm.code === 'WAVEPAY' ? 'WavePay' : 'AYA Pay'}
                          </button>
                        );
                      })}
                    </div>

                    {selectedPm && (
                      <div className="flex items-center justify-between p-2 rounded-lg bg-[#081330] border border-sky-400/20">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-300 flex items-center gap-1">
                            <CreditCard className="w-3 h-3 text-sky-400" />
                            <span>{selectedPm.accountName}</span>
                          </p>
                          <p className="font-mono-num text-xs font-bold text-white">
                            {selectedPm.accountNumber}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(selectedPm.accountNumber, selectedPm.id)}
                          className="px-2 py-1 rounded bg-sky-500/20 text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === selectedPm.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === selectedPm.id ? t(lang, 'copied') : 'Copy'}</span>
                        </button>
                      </div>
                    )}

                    <input
                      type="text"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder={t(lang, 'senderNamePlaceholder')}
                      className="w-full h-9 px-3 rounded-lg bg-[#081330] border border-sky-400/25 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={lang === 'mm' ? 'ဖုန်းနံပါတ် (09xxxxxxxxx)' : 'Phone Number (09xxxxxxxxx)'}
                      className="w-full h-9 px-3 rounded-lg bg-[#081330] border border-sky-400/25 font-mono-num text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder={t(lang, 'paymentReferencePlaceholder')}
                      className="w-full h-9 px-3 rounded-lg bg-[#081330] border border-sky-400/25 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <label className="flex-1 h-9 px-3 rounded-lg bg-[#081330] border border-dashed border-sky-400/35 hover:border-sky-400 text-[11px] text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer">
                        <CloudUpload className="w-3.5 h-3.5 text-sky-400" />
                        <span>
                          {screenshotUrl
                            ? lang === 'mm'
                              ? 'ပြေစာပုံ ထည့်သွင်းပြီးပါပြီ'
                              : 'Receipt slip attached'
                            : t(lang, 'uploadReceiptTap')}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const dataUrl = await compressImageToDataUrl(f, 760);
                              setScreenshotUrl(dataUrl);
                            } catch (err) {
                              showToast('error', err instanceof Error ? err.message : 'Image failed.');
                            }
                          }}
                        />
                      </label>
                      {screenshotUrl && (
                        <button
                          type="button"
                          onClick={() => setScreenshotUrl('')}
                          aria-label="Remove slip"
                          className="h-9 px-2.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Confirmation Checkbox (အချက်အလက်များမှန်ကန်ပါတယ်) */}
            <label className="flex items-center gap-2.5 text-sm font-medium text-white cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={detailsConfirmed}
                onChange={(e) => setDetailsConfirmed(e.target.checked)}
                className="w-5 h-5 rounded-md border-2 border-slate-400 bg-transparent accent-emerald-500 cursor-pointer"
              />
              <span>
                {lang === 'mm' ? 'အချက်အလက်များမှန်ကန်ပါတယ်' : 'All details are correct'}
              </span>
            </label>

            {/* Bottom Action Buttons (မဝယ်သေးပါ | ဝယ်မည်) */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeCheckoutModal}
                className="px-4 py-2.5 rounded-xl bg-[#091536] hover:bg-[#112456] border border-sky-400/30 text-sm font-semibold text-white cursor-pointer"
              >
                {lang === 'mm' ? 'မဝယ်သေးပါ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-bold text-white shadow-[0_6px_18px_-4px_rgba(16,185,129,0.6)] cursor-pointer"
              >
                {submitting
                  ? t(lang, 'submittingOrder')
                  : lang === 'mm'
                  ? 'ဝယ်မည်'
                  : 'Buy Now'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pass Limit '?' Info Modal (Weekly Pass / Weekly Elite / Monthly Epic) */}
      {passInfoProductId && PASS_INFO_MAP[passInfoProductId] && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPassInfoProductId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#0F214E] to-[#081330] border border-amber-400/45 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="font-display text-base font-bold text-white">
                  {lang === 'mm'
                    ? PASS_INFO_MAP[passInfoProductId].titleMm
                    : PASS_INFO_MAP[passInfoProductId].titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPassInfoProductId(null)}
                aria-label={t(lang, 'close')}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#07112B] border border-sky-400/25 p-4 text-sm text-slate-100 leading-relaxed">
              {lang === 'mm'
                ? PASS_INFO_MAP[passInfoProductId].bodyMm
                : PASS_INFO_MAP[passInfoProductId].bodyEn}
            </div>

            <button
              type="button"
              onClick={() => setPassInfoProductId(null)}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-sm font-bold text-white cursor-pointer"
            >
              {lang === 'mm' ? 'နားလည်ပါပြီ' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
