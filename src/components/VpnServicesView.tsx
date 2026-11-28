import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Copy,
  CreditCard,
  Globe,
  Lock,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GAME_ARTWORK, VPN_JPY_GALLERY } from '../data/defaultCatalogData';
import { t } from '../i18n';
import { compressImageToDataUrl, formatMmk, resolveAssetUrl } from '../lib/utils';

const FALLBACK_KPAY_NUMBER = '09663688432';

export const VpnServicesView: React.FC = () => {
  const {
    lang,
    user,
    profile,
    categories,
    products,
    paymentMethods,
    selectedProductId: contextProductId,
    setSelectedProductId: setContextProductId,
    setActiveTab,
    setAuthModalOpen,
    placeOrder,
    showToast,
    navigateToOrder,
  } = useApp();

  const vpnCategory = useMemo(
    () =>
      categories.find((c) => c.id === 'cat_vpn') || {
        id: 'cat_vpn',
        name: 'VPN Services',
        nameMm: 'VPN ဝန်ဆောင်မှု',
        slug: 'vpn-services',
        description: 'High-speed, secure VPN plans — VPN $, VPN €, and VPN ¥ packages.',
        descriptionMm: 'မြန်ဆန်လုံခြုံသော VPN $ / VPN € / VPN ¥ ပက်ကေ့ချ်များ ဝယ်ယူနိုင်ပါသည်။',
        imageUrl: resolveAssetUrl(GAME_ARTWORK.vpnLogo),
        requiresServerId: false,
        playerIdLabel: 'Telegram / Phone or Email',
        playerIdLabelMm: 'Telegram / ဖုန်း သို့မဟုတ် အီးမေးလ်',
        serverIdLabel: '',
        serverIdLabelMm: '',
        sortOrder: 6,
        isActive: true,
      },
    [categories]
  );

  const vpnProducts = useMemo(
    () =>
      products
        .filter((p) => p.categoryId === 'cat_vpn' && p.isVisible)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [products]
  );

  const kpayMethod = useMemo(
    () =>
      paymentMethods.find((pm) => pm.isActive && (pm.code === 'KPAY' || pm.id === 'pm_kpay')) ||
      paymentMethods.find((pm) => pm.code === 'KPAY' || pm.id === 'pm_kpay') || {
        id: 'pm_kpay',
        name: 'KBZPay (KPay)',
        accountName: 'ZENO DIGITAL STORE',
        accountNumber: FALLBACK_KPAY_NUMBER,
      },
    [paymentMethods]
  );

  const kpayNumber = kpayMethod.accountNumber || FALLBACK_KPAY_NUMBER;

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [copiedKpay, setCopiedKpay] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [jpySlideIdx, setJpySlideIdx] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (contextProductId && vpnProducts.some((p) => p.id === contextProductId)) {
      setSelectedProductId(contextProductId);
      setScreenshotUrl('');
      setCopiedKpay(false);
      setCheckoutOpen(true);
    } else if (!selectedProductId && vpnProducts.length > 0) {
      setSelectedProductId(vpnProducts[0].id);
    }
  }, [contextProductId, vpnProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () => vpnProducts.find((p) => p.id === selectedProductId) || vpnProducts[0] || null,
    [vpnProducts, selectedProductId]
  );

  const handleSelectPackage = (prodId: string) => {
    setSelectedProductId(prodId);
    setScreenshotUrl('');
    setCopiedKpay(false);
    setCheckoutOpen(true);
  };

  const closeCheckoutModal = () => {
    setCheckoutOpen(false);
    setContextProductId(null);
  };

  const handleCopyKpay = async () => {
    try {
      await navigator.clipboard.writeText(kpayNumber);
      setCopiedKpay(true);
      showToast(
        'success',
        lang === 'mm' ? `KPay ${kpayNumber} ကို ကူးယူပြီးပါပြီ` : `Copied KPay ${kpayNumber}`
      );
      setTimeout(() => setCopiedKpay(false), 2000);
    } catch {
      showToast('error', 'Unable to copy automatically.');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!vpnCategory || !selectedProduct) {
      showToast('error', lang === 'mm' ? 'VPN ပက်ကေ့ချ် ရွေးချယ်ပါ။' : 'Please select a VPN package.');
      return;
    }
    if (!screenshotUrl) {
      showToast(
        'error',
        lang === 'mm'
          ? 'ငွေလွှဲပြေစာပုံ ဖိုင်ထည့်သွင်းပေးပါ။'
          : 'Please upload your KPay payment receipt screenshot.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const contactValue =
        profile?.phone || user.phone || profile?.email || user.email || user.displayName || 'VPN Customer';
      const created = await placeOrder({
        category: vpnCategory,
        product: selectedProduct,
        playerId: contactValue,
        serverId: '',
        customerPhone: profile?.phone || user.phone || '',
        senderName: profile?.displayName || user.displayName || 'Customer',
        senderPhone: profile?.phone || user.phone || '',
        quantity: 1,
        paymentMethod: {
          id: kpayMethod.id,
          name: kpayMethod.name,
        },
        paymentReference: '',
        paymentNote: 'VPN KPay Slip Order',
        screenshotUrl,
      });
      showToast(
        'success',
        lang === 'mm'
          ? `အော်ဒါ ${created.orderCode} ပြေစာပေးပို့မှု အောင်မြင်ပါသည်။`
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

  return (
    <div className="space-y-6">
      {/* Top Bar */}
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

        <span className="font-mono-num text-xs font-semibold text-sky-300 px-3 py-1.5 rounded-xl bg-[#091638] border border-sky-400/25 truncate">
          {vpnProducts.length} {t(lang, 'packagesAvailable')}
        </span>
      </div>

      {/* VPN Services Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-sky-400/35 bg-[#081534] shadow-xl">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25 blur-xl scale-110 pointer-events-none"
        >
          <img
            src={resolveAssetUrl(vpnCategory?.imageUrl || GAME_ARTWORK.vpnLogo)}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#06102A]/95 via-[#071436]/88 to-[#06102A]/95" />
        <div className="relative p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-sky-300/60 bg-[#050C1F] shrink-0 shadow-[0_0_24px_-4px_rgba(56,189,248,0.5)]">
            <img
              src={resolveAssetUrl(vpnCategory?.imageUrl || GAME_ARTWORK.vpnLogo)}
              alt={vpnCategory?.name || 'VPN Services'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-3xl font-extrabold text-white leading-tight">
                {lang === 'mm'
                  ? vpnCategory?.nameMm || 'VPN ဝန်ဆောင်မှု'
                  : vpnCategory?.name || 'VPN Services'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lang === 'mm' ? 'လုံခြုံမြန်ဆန်' : 'Verified Plans'}</span>
              </span>
            </div>

            <p className="text-xs sm:text-sm text-sky-100/85 max-w-2xl leading-relaxed">
              {lang === 'mm'
                ? 'VPN $ / VPN € / VPN ¥ ပက်ကေ့ချ်များကို ဝယ်မည် နှိပ်ပြီး KPay ဖြင့် ငွေလွှဲပြေစာပုံ ပေးပို့ဝယ်ယူနိုင်ပါသည်။'
                : 'Select VPN $, VPN €, or VPN ¥, transfer via KPay, and upload your receipt screenshot directly.'}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-slate-200">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D1E4A] border border-sky-400/25">
                <Lock className="w-3.5 h-3.5 text-sky-400" />
                <span>{lang === 'mm' ? 'ကိုယ်ရေးလုံခြုံမှု အပြည့်အဝ' : 'Private & Encrypted'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D1E4A] border border-sky-400/25">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>{lang === 'mm' ? 'Ping နိမ့် မြန်နှုန်းမြင့်' : 'Low-Latency Routing'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D1E4A] border border-sky-400/25">
                <Globe className="w-3.5 h-3.5 text-cyan-300" />
                <span>{lang === 'mm' ? 'Global Nodes' : 'Global Regions'}</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Three VPN Package Cards */}
      <section className="space-y-3">
        <div className="rounded-xl bg-[#10204A]/90 border border-sky-400/25 px-4 py-2.5 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm sm:text-base font-bold text-white">
            {lang === 'mm' ? 'VPN ပက်ကေ့ချ်များ' : 'Available VPN Packages'}
          </h2>
          <span className="text-[11px] text-sky-300 font-semibold">
            {lang === 'mm' ? 'ဝယ်ယူရန် ကတ်ကိုနှိပ်ပါ' : 'Select a plan to purchase'}
          </span>
        </div>

        {vpnProducts.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            {lang === 'mm'
              ? 'VPN ပက်ကေ့ချ်များ မရှိသေးပါ။'
              : 'No VPN packages are currently available.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {vpnProducts.map((prod) => {
              const isSelected = checkoutOpen && selectedProduct?.id === prod.id;
              const isJpy25k = prod.id === 'prod_vpn_jpy' || prod.priceMmk === 25000;
              const gallery = isJpy25k ? VPN_JPY_GALLERY : [];
              const safeSlideIdx = gallery.length > 0 ? jpySlideIdx % gallery.length : 0;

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
                  className={`group relative rounded-3xl p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-4 border-2 ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#16306F] to-[#0B1940] border-sky-300 shadow-[0_0_24px_-4px_rgba(56,189,248,0.75)] -translate-y-0.5'
                      : 'bg-gradient-to-b from-[#0E1E4A] to-[#08122E] border-indigo-400/35 hover:border-sky-400/75 hover:-translate-y-0.5'
                  }`}
                >
                  {isJpy25k && gallery.length > 0 ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onTouchStart={(e) => {
                        touchStartX.current = e.touches[0]?.clientX ?? null;
                      }}
                      onTouchEnd={(e) => {
                        if (touchStartX.current === null) return;
                        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
                        const dx = endX - touchStartX.current;
                        touchStartX.current = null;
                        if (Math.abs(dx) < 30) return;
                        if (dx < 0) {
                          setJpySlideIdx((prev) => (prev + 1) % gallery.length);
                        } else {
                          setJpySlideIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
                        }
                      }}
                      className="space-y-2 select-none"
                    >
                      <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#060E24] border border-sky-400/35 shadow-md">
                        <img
                          src={resolveAssetUrl(gallery[safeSlideIdx])}
                          alt={`${prod.name} preview ${safeSlideIdx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Previous screenshot"
                          onClick={(e) => {
                            e.stopPropagation();
                            setJpySlideIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
                          }}
                          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next screenshot"
                          onClick={(e) => {
                            e.stopPropagation();
                            setJpySlideIdx((prev) => (prev + 1) % gallery.length);
                          }}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <span className="font-mono-num absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[10px] font-bold text-white">
                          {safeSlideIdx + 1}/{gallery.length}
                        </span>
                      </div>

                      <div className="flex items-center justify-center gap-1.5">
                        {gallery.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`Slide ${idx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setJpySlideIdx(idx);
                            }}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === safeSlideIdx
                                ? 'w-5 bg-sky-400'
                                : 'w-2 bg-white/30 hover:bg-white/55'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#060E24] border border-sky-400/30 shrink-0 shadow-md">
                        <img
                          src={resolveAssetUrl(prod.imageUrl || GAME_ARTWORK.vpnLogo)}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        {prod.isPopular && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/35 text-[10px] font-bold text-sky-300">
                            {lang === 'mm' ? 'လူကြိုက်များ' : 'Popular'}
                          </span>
                        )}
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center"
                        >
                          <Zap className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg sm:text-xl font-extrabold text-white group-hover:text-sky-200 transition-colors">
                        {lang === 'mm' ? prod.nameMm : prod.name}
                      </h3>
                      {isJpy25k && prod.isPopular && (
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/35 text-[10px] font-bold text-sky-300 shrink-0">
                          {lang === 'mm' ? 'လူကြိုက်များ' : 'Popular'}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs leading-relaxed min-h-[2.25rem] ${
                        isJpy25k ? 'text-amber-200 font-medium' : 'text-slate-300'
                      }`}
                    >
                      {isJpy25k
                        ? 'mlbb 10 drew free skinကို ဒီVPNခံထားရုံနဲ့အာမခံတစ်ကောင်ရပါမည်။eventလာတိုင်းအာမခံတစ်ကောင်'
                        : lang === 'mm'
                        ? prod.descriptionMm
                        : prod.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-sky-400/15 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                        {lang === 'mm' ? 'ဈေးနှုန်း' : 'Price'}
                      </span>
                      <span className="font-mono-num text-base sm:text-lg font-extrabold text-sky-300">
                        {formatMmk(prod.priceMmk)} {t(lang, 'mmk')}
                      </span>
                    </div>
                    <span className="px-3.5 py-2 rounded-xl bg-emerald-600 group-hover:bg-emerald-500 text-xs font-bold text-white shadow-[0_4px_14px_-4px_rgba(16,185,129,0.6)] transition-colors">
                      {lang === 'mm' ? 'ဝယ်မည်' : 'Buy Now'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Simplified KPay Copy + Receipt Upload Modal */}
      {checkoutOpen && vpnCategory && selectedProduct && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={closeCheckoutModal}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitOrder}
            className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#0F214E] to-[#081330] border border-sky-400/35 shadow-[0_24px_60px_-12px_rgba(3,8,24,0.9)] p-5 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={resolveAssetUrl(selectedProduct.imageUrl || GAME_ARTWORK.vpnLogo)}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-sky-400/40 shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                    {lang === 'mm' ? selectedProduct.nameMm : selectedProduct.name}
                  </h2>
                  <p className="font-mono-num text-sm font-bold text-sky-300">
                    {formatMmk(selectedProduct.priceMmk)} {t(lang, 'mmk')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCheckoutModal}
                aria-label={t(lang, 'close')}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user && (
              <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-3 flex items-center justify-between gap-2 text-xs text-sky-200">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-sky-400" />
                  <span>{t(lang, 'loginRequiredDesc')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold shrink-0 cursor-pointer"
                >
                  {t(lang, 'loginBtn')}
                </button>
              </div>
            )}

            {/* KPay Account Number Copy Box */}
            <div className="rounded-2xl bg-[#07112B] border border-sky-400/30 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <CreditCard className="w-4 h-4 text-sky-400" />
                  <span>KBZPay (KPay)</span>
                </span>
                <span className="text-[11px] font-medium text-slate-300">
                  {kpayMethod.accountName || 'ZENO DIGITAL STORE'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0D1E4A] border border-sky-400/25 px-3.5 py-2.5">
                <span className="font-mono-num text-lg sm:text-xl font-extrabold tracking-wide text-white select-all">
                  {kpayNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyKpay}
                  className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    copiedKpay
                      ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                      : 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200'
                  }`}
                >
                  {copiedKpay ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{t(lang, 'copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{lang === 'mm' ? 'ကူးယူမည်' : 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Receipt Screenshot Upload Box */}
            <div className="space-y-2">
              <label className="block text-xs sm:text-sm font-bold text-white">
                {lang === 'mm' ? 'ငွေလွှဲပြေစာပုံ ပေးပို့ရန် *' : 'Upload Receipt Screenshot *'}
              </label>

              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#07112B] border-2 border-dashed border-sky-400/40 hover:border-sky-400 text-center cursor-pointer transition-colors">
                {screenshotUrl ? (
                  <div className="w-full space-y-2">
                    <img
                      src={screenshotUrl}
                      alt="Uploaded KPay receipt"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-52 object-contain rounded-xl bg-black/40 mx-auto"
                    />
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Check className="w-4 h-4" />
                      <span>
                        {lang === 'mm'
                          ? 'ပြေစာပုံ ထည့်သွင်းပြီးပါပြီ (ပုံပြောင်းရန် နှိပ်ပါ)'
                          : 'Receipt slip attached (tap to change)'}
                      </span>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                      <CloudUpload className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-semibold text-sky-200">
                        {lang === 'mm' ? 'ပြေစာပုံ ဖိုင်ရွေးချယ်ရန် နှိပ်ပါ' : 'Tap to choose receipt image'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {lang === 'mm' ? 'KPay ငွေလွှဲပြေစာ Screenshot ပုံထည့်ပါ' : 'Attach KPay transfer screenshot'}
                      </p>
                    </div>
                  </>
                )}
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
                  className="w-full py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 cursor-pointer"
                >
                  {lang === 'mm' ? 'ပုံဖျက်မည်' : 'Remove Screenshot'}
                </button>
              )}
            </div>

            {/* Action Buttons */}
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
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-bold text-white shadow-[0_6px_18px_-4px_rgba(16,185,129,0.6)] cursor-pointer"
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
    </div>
  );
};
