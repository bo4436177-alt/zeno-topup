import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Copy,
  History,
  Phone,
  ReceiptText,
  ShieldAlert,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GAME_ARTWORK } from '../data/defaultCatalogData';
import { t } from '../i18n';
import { compressImageToDataUrl, formatMmk, resolveAssetUrl } from '../lib/utils';
import { WalletTopupRequest } from '../types';

const PRESET_AMOUNTS = [5000, 10000, 20000, 50000, 100000];

const PaymentBrandCard: React.FC<{ code: string }> = ({ code }) => {
  if (code === 'KPAY') {
    return (
      <div className="w-28 h-14 rounded-xl bg-[#0054A6] flex items-center justify-center px-2 gap-1.5 border border-sky-300/40 shrink-0 shadow-md overflow-hidden">
        <img
          src={resolveAssetUrl(GAME_ARTWORK.kpayLogo)}
          alt="KBZPay"
          referrerPolicy="no-referrer"
          className="w-10 h-10 rounded-lg object-cover shrink-0"
        />
        <span className="font-display text-xs font-extrabold tracking-tight text-white">
          KBZPAY
        </span>
      </div>
    );
  }
  if (code === 'WAVEPAY') {
    return (
      <div className="w-28 h-14 rounded-xl bg-[#FFEB00] flex items-center justify-center border border-yellow-200/70 shrink-0 shadow-md overflow-hidden">
        <img
          src={resolveAssetUrl(GAME_ARTWORK.wavepayLogo)}
          alt="Wave Money"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }
  return (
    <div className="w-28 h-14 rounded-xl bg-white flex items-center justify-center px-2 gap-1.5 border border-rose-300/50 shrink-0 shadow-md overflow-hidden">
      <img
        src={resolveAssetUrl(GAME_ARTWORK.ayapayLogo)}
        alt="AYA Pay"
        referrerPolicy="no-referrer"
        className="w-9 h-9 object-contain shrink-0"
      />
      <span className="font-display text-xs font-black tracking-tight text-rose-600">
        AYA PAY
      </span>
    </div>
  );
};

export const WalletView: React.FC = () => {
  const {
    lang,
    user,
    paymentMethods,
    walletTopups,
    setActiveTab,
    setAuthModalOpen,
    submitWalletTopup,
    showToast,
  } = useApp();

  const activeMethods = useMemo(
    () => paymentMethods.filter((pm) => pm.isActive),
    [paymentMethods]
  );

  const [amountMmk, setAmountMmk] = useState<number>(10000);
  const [selectedPmId, setSelectedPmId] = useState<string>('');
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [note, setNote] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<WalletTopupRequest | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (user?.displayName && !senderName) {
      setSenderName(user.displayName);
    }
    if (user?.phone && !senderPhone) {
      setSenderPhone(user.phone);
    }
  }, [user?.uid, user?.displayName, user?.phone]);

  useEffect(() => {
    if (activeMethods.length > 0 && !activeMethods.some((p) => p.id === selectedPmId)) {
      setSelectedPmId(activeMethods[0].id);
    }
  }, [activeMethods, selectedPmId]);

  const selectedPm = activeMethods.find((p) => p.id === selectedPmId) || activeMethods[0] || null;

  const handleCopy = async (text: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      showToast('error', 'Unable to copy automatically.');
    }
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 760);
      setScreenshotUrl(compressed);
      setFileName(file.name);
      showToast(
        'success',
        lang === 'mm' ? 'ငွေလွှဲပြေစာပုံ ထည့်သွင်းပြီးပါပြီ။' : 'Payment screenshot attached.'
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to read image.';
      showToast('error', msg);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (amountMmk < 1000) {
      showToast('error', 'Minimum top-up amount is 1,000 MMK.');
      return;
    }
    if (paymentReference.trim().length < 3 && !screenshotUrl) {
      showToast(
        'error',
        lang === 'mm'
          ? 'ငွေလွှဲပြေစာပုံ ထည့်သွင်းပါ သို့မဟုတ် Transaction ID ထည့်ပါ။'
          : 'Please upload your payment screenshot or enter a Transaction ID.'
      );
      return;
    }
    if (!selectedPm) {
      showToast('error', 'Please select a payment method.');
      return;
    }
    if (senderName.trim().length < 2) {
      showToast(
        'error',
        lang === 'mm' ? 'ငွေပို့သူနာမည် ထည့်သွင်းပါ။' : 'Please enter the sender name.'
      );
      return;
    }
    if (senderPhone.trim().length < 6) {
      showToast(
        'error',
        lang === 'mm'
          ? 'မှန်ကန်သော ငွေပို့သူ ဖုန်းနံပါတ် ထည့်သွင်းပါ။'
          : 'Please enter a valid sender phone number (min 6 digits).'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitWalletTopup({
        amountMmk,
        paymentMethodId: selectedPm.id,
        paymentReference: paymentReference.trim(),
        screenshotUrl: screenshotUrl || undefined,
        note,
        senderName: senderName.trim(),
        senderPhone: senderPhone.trim(),
      });
      setPaymentReference('');
      setScreenshotUrl('');
      setFileName('');
      setNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to submit top-up.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-header matching Screenshot 1: Back Arrow | Title | History Button */}
      <div className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          aria-label={t(lang, 'back')}
          className="w-10 h-10 rounded-full bg-[#0E204A] hover:bg-[#152E69] border border-sky-400/25 flex items-center justify-center text-white cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
            {t(lang, 'navTopup')}
          </h1>
          <p className="font-mono-num text-xs text-sky-300">
            {t(lang, 'walletBalance')}: {formatMmk(user?.walletBalanceMmk ?? 0)} {t(lang, 'mmk')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowHistoryMobile((prev) => !prev);
            setTimeout(() => {
              historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          }}
          className="h-10 px-3.5 rounded-xl bg-[#0E204A] hover:bg-[#152E69] border border-sky-400/30 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <History className="w-4 h-4 text-sky-300" />
          <span>{t(lang, 'historyBtn')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Transfer Numbers + Screenshot Upload + Amount Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 glass-card rounded-3xl p-4 sm:p-6 space-y-5"
        >
          {/* Transfer Accounts List matching Screenshot 1 */}
          <div className="space-y-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              {t(lang, 'transferAccountsTitle')}
            </h2>

            <div className="space-y-2.5">
              {activeMethods.map((pm) => {
                const isSelected = selectedPm?.id === pm.id;
                return (
                  <div
                    key={pm.id}
                    onClick={() => setSelectedPmId(pm.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedPmId(pm.id);
                    }}
                    className={`rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-3 transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#102658] border-sky-400 shadow-[0_0_18px_-6px_rgba(56,189,248,0.65)]'
                        : 'bg-[#091534]/95 border-sky-400/20 hover:border-sky-400/45'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PaymentBrandCard code={pm.code} />
                      <div className="min-w-0">
                        <p className="font-mono-num text-sm sm:text-base font-bold text-white tracking-wide truncate">
                          {pm.accountNumber}
                        </p>
                        <p className="text-xs text-slate-300 truncate mt-0.5">{pm.accountName}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleCopy(pm.accountNumber, pm.id, e)}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer shadow-sm"
                    >
                      {copiedId === pm.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t(lang, 'copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t(lang, 'copyAccount')}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-200">
              {t(lang, 'walletAmountLabel')} *
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountMmk(amt)}
                  className={`py-2.5 rounded-xl border font-mono-num text-xs font-semibold transition-all cursor-pointer ${
                    amountMmk === amt
                      ? 'bg-blue-600 text-white border-sky-300 shadow-[0_0_16px_-4px_rgba(59,130,246,0.75)]'
                      : 'bg-[#07112B] border-sky-400/20 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {formatMmk(amt)}
                </button>
              ))}
            </div>
            <input
              type="number"
              required
              min={1000}
              max={10000000}
              step={100}
              value={amountMmk}
              onChange={(e) => setAmountMmk(Number(e.target.value))}
              className="w-full h-11 px-3.5 rounded-xl bg-[#060E24] border border-sky-400/25 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          {/* Payment Screenshot Upload matching Screenshot 1 */}
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-white">
              {t(lang, 'paymentScreenshotLabel')}
            </label>

            {/* Choose File Bar */}
            <div className="flex items-center rounded-xl overflow-hidden border border-sky-400/25 bg-[#07112B]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 cursor-pointer shrink-0"
              >
                Choose File
              </button>
              <span className="px-3 text-xs text-slate-300 truncate flex-1">
                {fileName || 'No file chosen'}
              </span>
              {screenshotUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setScreenshotUrl('');
                    setFileName('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove screenshot"
                  className="px-3 py-2 text-slate-300 hover:text-rose-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
            </div>

            {/* White Dropzone Card with Blue Cloud Upload Icon */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-2xl bg-white hover:bg-slate-50 transition-colors p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer shadow-lg min-h-[140px]"
            >
              {screenshotUrl ? (
                <img
                  src={screenshotUrl}
                  alt="Payment screenshot preview"
                  referrerPolicy="no-referrer"
                  className="max-h-48 rounded-xl object-contain border border-slate-200"
                />
              ) : (
                <>
                  <CloudUpload className="w-12 h-12 text-sky-500" />
                  <span className="text-sm font-bold text-sky-600">
                    {t(lang, 'uploadReceiptTap')}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Sender Name & Phone Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'senderNameLabel')} *
              </label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t(lang, 'senderNamePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060E24] border border-sky-400/25 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'senderPhoneLabel')} *
              </label>
              <input
                type="tel"
                required
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder={t(lang, 'senderPhonePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060E24] border border-sky-400/25 font-mono-num text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Transaction Reference & Optional Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'paymentRefLabel')}
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder={t(lang, 'paymentReferencePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060E24] border border-sky-400/25 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t(lang, 'paymentNotePlaceholder')}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t(lang, 'paymentNotePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-[#060E24] border border-sky-400/25 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
            <span>{t(lang, 'walletMinNotice')}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-bold text-white shadow-[0_8px_24px_-6px_rgba(37,99,235,0.75)] transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? '...'
              : user
              ? t(lang, 'submitWalletTopup')
              : `${t(lang, 'loginBtn')} / ${t(lang, 'signUpBtn')}`}
          </button>
        </form>

        {/* Right: Wallet Top-Up History */}
        <div
          ref={historyRef}
          className={`lg:col-span-5 glass-card rounded-3xl p-5 sm:p-6 space-y-4 ${
            showHistoryMobile ? 'block' : 'block'
          }`}
        >
          <div className="border-b border-sky-400/20 pb-3.5 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-sky-400" />
              {t(lang, 'walletHistory')}
            </h2>
            <span className="font-mono-num text-xs text-slate-400">{walletTopups.length}</span>
          </div>

          {!user ? (
            <p className="py-8 text-center text-xs sm:text-sm text-slate-400">
              {t(lang, 'signInPrompt')}
            </p>
          ) : walletTopups.length === 0 ? (
            <p className="py-8 text-center text-xs sm:text-sm text-slate-400">
              {lang === 'mm' ? 'ငွေဖြည့်မှတ်တမ်း မရှိသေးပါ။' : 'No wallet top-up requests yet.'}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {walletTopups.map((wt) => (
                <div
                  key={wt.id}
                  onClick={() => setSelectedReceipt(wt)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedReceipt(wt);
                    }
                  }}
                  className="p-3.5 rounded-2xl bg-[#081330]/90 hover:bg-[#0B1B42] border border-sky-400/20 hover:border-sky-400/45 transition-all space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-sky-300">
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

                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-200 font-semibold truncate">
                      {wt.senderName || wt.customerName}
                      {(wt.senderPhone || wt.customerPhone) ? (
                        <span className="font-mono-num text-slate-400 font-normal ml-1.5">
                          ({wt.senderPhone || wt.customerPhone})
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono-num font-bold text-white shrink-0">
                      +{formatMmk(wt.amountMmk)} {t(lang, 'mmk')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 gap-2">
                    <span className="truncate">
                      {wt.paymentMethodName} ·{' '}
                      <span className="font-mono-num text-sky-300">{wt.paymentReference}</span>
                    </span>
                    <span className="shrink-0">
                      {new Date(wt.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {wt.screenshotUrl ? (
                      <div className="inline-flex items-center gap-2">
                        <img
                          src={wt.screenshotUrl}
                          alt="Uploaded payment slip"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover border border-white/15"
                        />
                        <span className="text-[11px] text-sky-300 font-semibold">
                          {t(lang, 'paymentSlipLabel')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        {new Date(wt.createdAt).toLocaleTimeString()}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                      <ReceiptText className="w-3.5 h-3.5" />
                      <span>{t(lang, 'viewFullReceiptBtn')}</span>
                    </span>
                  </div>

                  {wt.adminNote && (
                    <p className="text-[11px] text-slate-400 pt-1 border-t border-white/10">
                      Admin: {wt.adminNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Top-Up Receipt Modal */}
      {selectedReceipt && (
        <div
          onClick={() => setSelectedReceipt(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto border border-sky-400/35"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
                  {t(lang, 'fullReceiptTitle')}
                </p>
                <h3 className="font-display text-lg font-bold text-white flex items-center gap-2 mt-0.5">
                  <span className="font-mono-num">{selectedReceipt.requestCode}</span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                      selectedReceipt.status === 'Approved'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : selectedReceipt.status === 'Rejected'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {selectedReceipt.status}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                aria-label={t(lang, 'close')}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#07112B] border border-sky-400/25 p-4 text-center">
              <span className="text-xs text-slate-400 block">{t(lang, 'walletAmountLabel')}</span>
              <span className="font-mono-num text-2xl font-extrabold text-emerald-300">
                +{formatMmk(selectedReceipt.amountMmk)} {t(lang, 'mmk')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-sky-300" />
                  <span>{t(lang, 'senderNameLabel')}</span>
                </span>
                <span className="text-white font-semibold mt-1 block">
                  {selectedReceipt.senderName || selectedReceipt.customerName}
                </span>
                {selectedReceipt.senderName &&
                  selectedReceipt.senderName !== selectedReceipt.customerName && (
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t(lang, 'accountHolderLabel')}: {selectedReceipt.customerName}
                    </span>
                  )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-sky-300" />
                  <span>{t(lang, 'senderPhoneLabel')}</span>
                </span>
                <span className="font-mono-num text-white font-semibold mt-1 block">
                  {selectedReceipt.senderPhone || selectedReceipt.customerPhone || '—'}
                </span>
                {selectedReceipt.customerEmail && (
                  <span className="text-[11px] text-slate-400 block truncate mt-0.5">
                    {selectedReceipt.customerEmail}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'paymentMethod')}</span>
                <span className="text-white font-semibold mt-1 block">
                  {selectedReceipt.paymentMethodName}
                </span>
                <span className="font-mono-num text-sky-300 block mt-0.5 break-all">
                  Ref: {selectedReceipt.paymentReference}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'submittedAtLabel')}</span>
                <span className="font-mono-num text-white mt-1 block">
                  {new Date(selectedReceipt.createdAt).toLocaleString()}
                </span>
                {selectedReceipt.verifiedAt && (
                  <span className="font-mono-num text-[11px] text-emerald-300 block mt-0.5">
                    {t(lang, 'verifiedAtLabel')}: {new Date(selectedReceipt.verifiedAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            {selectedReceipt.note && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                <span className="text-slate-400 block mb-0.5">{t(lang, 'paymentNotePlaceholder')}</span>
                <p className="text-slate-100">{selectedReceipt.note}</p>
              </div>
            )}

            {selectedReceipt.adminNote && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs">
                <span className="text-sky-300 font-semibold block mb-0.5">Admin Note</span>
                <p className="text-slate-100">{selectedReceipt.adminNote}</p>
              </div>
            )}

            {selectedReceipt.screenshotUrl && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300 block">
                  {t(lang, 'paymentSlipLabel')}
                </span>
                <div className="rounded-2xl bg-black/50 border border-white/15 p-2">
                  <img
                    src={selectedReceipt.screenshotUrl}
                    alt="Full payment receipt slip"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[52vh] object-contain rounded-xl mx-auto"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
