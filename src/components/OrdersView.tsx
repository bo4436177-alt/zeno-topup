import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  CloudUpload,
  Copy,
  CreditCard,
  FileCheck2,
  Phone,
  ReceiptText,
  Search,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STATUS_LABELS, t } from '../i18n';
import { compressImageToDataUrl, formatMmk, resolveAssetUrl } from '../lib/utils';
import { Order, OrderStatus } from '../types';
import { StatusBadge } from './StatusBadge';
import { AuthCard } from './AuthCard';

const TIMELINE_STEPS: OrderStatus[] = [
  'Pending',
  'Payment Submitted',
  'Payment Verified',
  'Processing',
  'Completed',
];

function formatDate(val: unknown): string {
  if (!val) return '';
  try {
    if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toLocaleString();
    }
    if (typeof val === 'string') {
      return new Date(val).toLocaleString();
    }
  } catch {
    return '';
  }
  return '';
}

export const OrdersView: React.FC = () => {
  const {
    lang,
    user,
    orders,
    paymentMethods,
    selectedOrderId,
    setSelectedOrderId,
    submitPaymentReference,
    cancelCustomerOrder,
    openConfirm,
    setActiveTab,
    showToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [refInput, setRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [senderNameInput, setSenderNameInput] = useState('');
  const [senderPhoneInput, setSenderPhoneInput] = useState('');
  const [slipInput, setSlipInput] = useState('');
  const [submittingRef, setSubmittingRef] = useState(false);
  const [copiedOrderCode, setCopiedOrderCode] = useState(false);
  const [fullReceiptOrder, setFullReceiptOrder] = useState<Order | null>(null);
  const [previewSlipUrl, setPreviewSlipUrl] = useState<string | null>(null);
  const orderDetailRef = useRef<HTMLDivElement | null>(null);

  const handleCopyText = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast('success', lang === 'mm' ? `${label} ကို ကူးယူပြီးပါပြီ` : `${label} copied`);
  };

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.playerId.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchTerm]);

  const activeOrder: Order | null = useMemo(() => {
    if (selectedOrderId) {
      const found = orders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return filteredOrders[0] || orders[0] || null;
  }, [orders, filteredOrders, selectedOrderId]);

  useEffect(() => {
    if (activeOrder) {
      setRefInput(activeOrder.paymentReference || '');
      setNoteInput(activeOrder.paymentNote || '');
      setSenderNameInput(activeOrder.senderName || activeOrder.customerName || '');
      setSenderPhoneInput(activeOrder.senderPhone || activeOrder.customerPhone || '');
      setSlipInput(activeOrder.screenshotUrl || '');
    }
  }, [activeOrder?.id]);

  const matchedPm = useMemo(
    () => paymentMethods.find((p) => p.id === activeOrder?.paymentMethodId) || null,
    [paymentMethods, activeOrder?.paymentMethodId]
  );

  if (!user) {
    return (
      <div className="space-y-4">
        <div className="text-center max-w-md mx-auto space-y-1">
          <h1 className="font-display text-2xl font-bold text-white">{t(lang, 'myOrders')}</h1>
          <p className="text-xs sm:text-sm text-slate-400">{t(lang, 'signInPrompt')}</p>
        </div>
        <AuthCard />
      </div>
    );
  }

  const handleRefSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    if (refInput.trim().length < 3 && !slipInput) {
      showToast('error', t(lang, 'paymentRefRequired'));
      return;
    }
    setSubmittingRef(true);
    try {
      await submitPaymentReference(activeOrder, refInput, noteInput, {
        senderName: senderNameInput.trim() || undefined,
        senderPhone: senderPhoneInput.trim() || undefined,
        screenshotUrl: slipInput || undefined,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to submit payment reference.';
      showToast('error', msg);
    } finally {
      setSubmittingRef(false);
    }
  };

  const handleCancelOrder = (order: Order) => {
    openConfirm({
      title: t(lang, 'cancelOrder'),
      message: t(lang, 'confirmCancelOrder'),
      confirmLabel: t(lang, 'confirmAction'),
      cancelLabel: t(lang, 'cancelAction'),
      onConfirm: async () => {
        await cancelCustomerOrder(order);
      },
    });
  };

  const canSubmitPayment =
    activeOrder &&
    (activeOrder.status === 'Pending' || activeOrder.status === 'Payment Submitted') &&
    !activeOrder.paymentVerified;

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t(lang, 'myOrders')}</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {t(lang, 'orderHistory')} · {orders.length}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t(lang, 'searchOrdersPlaceholder')}
            className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#0D1326] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          />
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['ALL', ...TIMELINE_STEPS, 'Cancelled'] as const).map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-violet-600 text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              {st === 'ALL' ? t(lang, 'allPackages') : STATUS_LABELS[st][lang]}
            </button>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-4">
          <ReceiptText className="w-10 h-10 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white">{t(lang, 'noOrdersYet')}</h2>
            <p className="text-sm text-slate-400">{t(lang, 'noOrdersDesc')}</p>
          </div>
          <button
            onClick={() => setActiveTab('home')}
            className="neon-glow-btn px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
          >
            {t(lang, 'browseGames')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Orders List */}
          <div className="lg:col-span-5 space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-slate-400">
                {lang === 'mm' ? 'ကိုက်ညီသော အော်ဒါမတွေ့ပါ။' : 'No matching orders.'}
              </div>
            ) : (
              filteredOrders.map((ord) => {
                const isSelected = activeOrder?.id === ord.id;
                const handleSelectOrder = () => {
                  setSelectedOrderId(ord.id);
                  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                    requestAnimationFrame(() => {
                      orderDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    });
                  }
                };
                return (
                  <div
                    key={ord.id}
                    role="button"
                    tabIndex={0}
                    onClick={handleSelectOrder}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectOrder();
                      }
                    }}
                    className={`w-full text-left rounded-2xl p-4 transition-all cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'glass-card-elevated border-violet-400/70'
                        : 'glass-card hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-violet-300">
                        {ord.orderCode}
                      </span>
                      <StatusBadge status={ord.status} lang={lang} compact />
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {ord.productName} × {ord.quantity}
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {ord.categoryName} · ID: <span className="font-mono-num">{ord.playerId}</span>
                        {ord.serverId ? ` (${ord.serverId})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                      <span className="text-slate-400 truncate">{formatDate(ord.createdAt)}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(ord.id);
                            setFullReceiptOrder(ord);
                          }}
                          className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-semibold text-sky-200 cursor-pointer"
                        >
                          {t(lang, 'viewFullReceiptBtn')}
                        </button>
                        <span className="font-mono-num font-bold text-white">
                          {formatMmk(ord.totalPriceMmk)} {t(lang, 'mmk')}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Order Details & Timeline */}
          {activeOrder && (
            <div
              ref={orderDetailRef}
              className="lg:col-span-7 scroll-mt-20 glass-card-elevated rounded-3xl p-5 sm:p-6 space-y-6"
            >
              {/* Top Summary */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-base font-bold text-white">
                      {activeOrder.orderCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(activeOrder.orderCode);
                        setCopiedOrderCode(true);
                        setTimeout(() => setCopiedOrderCode(false), 1500);
                      }}
                      aria-label="Copy Order ID"
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      {copiedOrderCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{formatDate(activeOrder.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setFullReceiptOrder(activeOrder)}
                    className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ReceiptText className="w-3.5 h-3.5" />
                    <span>{t(lang, 'viewFullReceiptBtn')}</span>
                  </button>
                  <StatusBadge status={activeOrder.status} lang={lang} />
                </div>
              </div>

              {/* Order Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block">Game</span>
                  <span className="font-semibold text-white mt-0.5 block truncate">
                    {activeOrder.categoryName}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block">Package</span>
                  <span className="font-semibold text-white mt-0.5 block truncate">
                    {activeOrder.productName} × {activeOrder.quantity}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block">{t(lang, 'totalPrice')}</span>
                  <span className="font-mono-num font-bold text-blue-300 mt-0.5 block">
                    {formatMmk(activeOrder.totalPriceMmk)} {t(lang, 'mmk')}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-400 block">{t(lang, 'playerId')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          activeOrder.serverId
                            ? `${activeOrder.playerId} (${activeOrder.serverId})`
                            : activeOrder.playerId,
                          t(lang, 'playerId')
                        )
                      }
                      aria-label="Copy Player ID"
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="font-mono-num font-semibold text-white mt-0.5 block truncate">
                    {activeOrder.playerId}
                    {activeOrder.serverId ? ` (${activeOrder.serverId})` : ''}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block">{t(lang, 'senderNameLabel')}</span>
                  <span className="font-semibold text-white mt-0.5 block truncate">
                    {activeOrder.senderName || activeOrder.customerName}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-400 block">{t(lang, 'phoneNumber')}</span>
                    {(activeOrder.senderPhone || activeOrder.customerPhone) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            activeOrder.senderPhone || activeOrder.customerPhone || '',
                            t(lang, 'phoneNumber')
                          )
                        }
                        aria-label="Copy Phone"
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <span className="font-mono-num font-semibold text-white mt-0.5 block truncate">
                    {activeOrder.senderPhone || activeOrder.customerPhone || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 col-span-2 sm:col-span-3 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <span className="text-slate-400 block">Payment</span>
                    <span className="font-semibold text-white">
                      {activeOrder.paymentMethodName}
                    </span>
                    {activeOrder.paymentReference && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(activeOrder.paymentReference || '', 'Reference')
                        }
                        className="font-mono-num text-sky-300 ml-2 inline-flex items-center gap-1 hover:text-sky-200 cursor-pointer"
                      >
                        <span>({activeOrder.paymentReference})</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {activeOrder.screenshotUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewSlipUrl(activeOrder.screenshotUrl || null)}
                      className="inline-flex items-center gap-2 p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-sky-400/35 cursor-pointer"
                    >
                      <img
                        src={resolveAssetUrl(activeOrder.screenshotUrl)}
                        alt="Payment receipt slip"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                      <span className="text-[11px] font-semibold text-sky-300 pr-1.5">
                        {t(lang, 'paymentSlipLabel')}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Payment Verification Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
                  activeOrder.paymentVerified
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : activeOrder.paymentReference
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-200'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                }`}
              >
                {activeOrder.paymentVerified ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : activeOrder.paymentReference ? (
                  <FileCheck2 className="w-5 h-5 text-sky-400 shrink-0" />
                ) : (
                  <Clock className="w-5 h-5 text-amber-400 shrink-0" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold">
                    {activeOrder.paymentVerified
                      ? t(lang, 'paymentVerifiedTag')
                      : activeOrder.paymentReference
                      ? t(lang, 'paymentSubmittedTag')
                      : t(lang, 'paymentPendingTag')}
                  </p>
                  {activeOrder.paymentReference && (
                    <p className="font-mono-num">
                      Ref: <span className="font-bold">{activeOrder.paymentReference}</span>
                    </p>
                  )}
                  {activeOrder.paymentNote && (
                    <p className="text-slate-300">Note: {activeOrder.paymentNote}</p>
                  )}
                  {activeOrder.adminNote && (
                    <p className="text-slate-300">Admin Note: {activeOrder.adminNote}</p>
                  )}
                </div>
              </div>

              {/* Submit / Update Payment Reference Form */}
              {canSubmitPayment && (
                <form
                  onSubmit={handleRefSubmit}
                  className="p-4 rounded-2xl bg-[#070B16]/85 border border-white/10 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-blue-400" />
                      {activeOrder.paymentReference
                        ? t(lang, 'updatePaymentRef')
                        : t(lang, 'submitPaymentRef')}
                    </h3>
                    {matchedPm && (
                      <span className="font-mono-num text-xs text-slate-300">
                        {matchedPm.accountNumber} ({matchedPm.accountName})
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={senderNameInput}
                      onChange={(e) => setSenderNameInput(e.target.value)}
                      placeholder={t(lang, 'senderNamePlaceholder')}
                      className="h-10 px-3 rounded-xl bg-[#0D1326] border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                    <input
                      type="tel"
                      value={senderPhoneInput}
                      onChange={(e) => setSenderPhoneInput(e.target.value)}
                      placeholder={t(lang, 'senderPhonePlaceholder')}
                      className="h-10 px-3 rounded-xl bg-[#0D1326] border border-white/15 font-mono-num text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                    <input
                      type="text"
                      value={refInput}
                      onChange={(e) => setRefInput(e.target.value)}
                      placeholder={t(lang, 'paymentReferencePlaceholder')}
                      className="h-10 px-3 rounded-xl bg-[#0D1326] border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={t(lang, 'paymentNotePlaceholder')}
                      className="h-10 px-3 rounded-xl bg-[#0D1326] border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 h-10 px-3 rounded-xl bg-[#0D1326] border border-dashed border-sky-400/35 hover:border-sky-400 text-xs text-sky-200 flex items-center justify-center gap-2 cursor-pointer">
                      <CloudUpload className="w-4 h-4 text-sky-400" />
                      <span>
                        {slipInput
                          ? lang === 'mm'
                            ? 'ငွေလွှဲပြေစာပုံ ထည့်သွင်းပြီးပါပြီ'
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
                            setSlipInput(dataUrl);
                          } catch (err) {
                            showToast('error', err instanceof Error ? err.message : 'Image failed.');
                          }
                        }}
                      />
                    </label>
                    {slipInput && (
                      <button
                        type="button"
                        onClick={() => setSlipInput('')}
                        aria-label="Remove slip"
                        className="h-10 px-3 rounded-xl bg-rose-500/15 text-rose-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={submittingRef}
                      className="neon-glow-btn px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {submittingRef
                        ? t(lang, 'saving')
                        : activeOrder.paymentReference
                        ? t(lang, 'updatePaymentRef')
                        : t(lang, 'submitPaymentRef')}
                    </button>
                    {activeOrder.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(activeOrder)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 border border-rose-500/30 cursor-pointer"
                      >
                        {t(lang, 'cancelOrder')}
                      </button>
                    )}
                  </div>
                </form>
              )}

              {/* Order Status Timeline */}
              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-white">
                  {t(lang, 'orderTimeline')}
                </h3>
                {activeOrder.status === 'Cancelled' ? (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    <span>{STATUS_LABELS.Cancelled[lang]}</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const currentIdx = TIMELINE_STEPS.indexOf(activeOrder.status);
                      const reached = currentIdx >= idx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached
                                ? 'bg-gradient-to-r from-violet-500 to-blue-400'
                                : 'bg-white/10'
                            }`}
                          />
                          <p
                            className={`text-[10px] sm:text-[11px] font-medium leading-tight ${
                              reached ? 'text-white' : 'text-slate-500'
                            }`}
                          >
                            {STATUS_LABELS[step][lang]}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Detailed History Log */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  {(activeOrder.statusHistory || [])
                    .slice()
                    .reverse()
                    .map((entry, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-200">
                            {STATUS_LABELS[entry.status]?.[lang] || entry.status}
                            <span className="text-slate-500 font-normal ml-2">
                              {formatDate(entry.timestamp)}
                            </span>
                          </p>
                          <p className="text-slate-400">{entry.note}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Order Receipt Modal */}
      {fullReceiptOrder && (
        <div
          onClick={() => setFullReceiptOrder(null)}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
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
                  <span className="font-mono-num">{fullReceiptOrder.orderCode}</span>
                  <StatusBadge status={fullReceiptOrder.status} lang={lang} compact />
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFullReceiptOrder(null)}
                aria-label={t(lang, 'close')}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#07112B] border border-sky-400/25 p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-400 block">{fullReceiptOrder.categoryName}</span>
                <span className="font-display text-sm font-bold text-white">
                  {fullReceiptOrder.productName} × {fullReceiptOrder.quantity}
                </span>
                <span className="font-mono-num text-[11px] text-slate-400 block mt-0.5">
                  {formatMmk(fullReceiptOrder.unitPriceMmk)} × {fullReceiptOrder.quantity}
                </span>
              </div>
              <span className="font-mono-num text-xl font-extrabold text-blue-300 shrink-0">
                {formatMmk(fullReceiptOrder.totalPriceMmk)} {t(lang, 'mmk')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-sky-300" />
                  <span>{t(lang, 'senderNameLabel')}</span>
                </span>
                <span className="text-white font-semibold mt-1 block">
                  {fullReceiptOrder.senderName || fullReceiptOrder.customerName}
                </span>
                {fullReceiptOrder.senderName &&
                  fullReceiptOrder.senderName !== fullReceiptOrder.customerName && (
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t(lang, 'accountHolderLabel')}: {fullReceiptOrder.customerName}
                    </span>
                  )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-sky-300" />
                  <span>{t(lang, 'phoneNumber')}</span>
                </span>
                <span className="font-mono-num text-white font-semibold mt-1 block">
                  {fullReceiptOrder.senderPhone || fullReceiptOrder.customerPhone || '—'}
                </span>
                {fullReceiptOrder.customerEmail && (
                  <span className="text-[11px] text-slate-400 block truncate mt-0.5">
                    {fullReceiptOrder.customerEmail}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'playerId')}</span>
                <span className="font-mono-num text-blue-300 font-semibold mt-1 block">
                  {fullReceiptOrder.playerId}
                  {fullReceiptOrder.serverId ? ` (${fullReceiptOrder.serverId})` : ''}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'paymentMethod')}</span>
                <span className="text-white font-semibold mt-1 block">
                  {fullReceiptOrder.paymentMethodName}
                </span>
                <span className="font-mono-num text-sky-300 block mt-0.5 break-all">
                  Ref: {fullReceiptOrder.paymentReference || '—'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10 col-span-1 sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 block">{t(lang, 'submittedAtLabel')}</span>
                  <span className="font-mono-num text-white">
                    {formatDate(fullReceiptOrder.paymentSubmittedAt || fullReceiptOrder.createdAt)}
                  </span>
                </div>
                {Boolean(fullReceiptOrder.paymentVerifiedAt) && (
                  <div>
                    <span className="text-slate-400 block">{t(lang, 'verifiedAtLabel')}</span>
                    <span className="font-mono-num text-emerald-300">
                      {formatDate(fullReceiptOrder.paymentVerifiedAt)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {fullReceiptOrder.paymentNote && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                <span className="text-slate-400 block mb-0.5">Note</span>
                <p className="text-slate-100">{fullReceiptOrder.paymentNote}</p>
              </div>
            )}

            {fullReceiptOrder.adminNote && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs">
                <span className="text-sky-300 font-semibold block mb-0.5">Admin Note</span>
                <p className="text-slate-100">{fullReceiptOrder.adminNote}</p>
              </div>
            )}

            {fullReceiptOrder.screenshotUrl && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300 block">
                  {t(lang, 'paymentSlipLabel')}
                </span>
                <div className="rounded-2xl bg-black/50 border border-white/15 p-2">
                  <img
                    src={resolveAssetUrl(fullReceiptOrder.screenshotUrl)}
                    alt="Order payment receipt slip"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[50vh] object-contain rounded-xl mx-auto"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-size Slip Image Lightbox */}
      {previewSlipUrl && (
        <div
          onClick={() => setPreviewSlipUrl(null)}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">
                {t(lang, 'paymentSlipLabel')}
              </span>
              <button
                type="button"
                onClick={() => setPreviewSlipUrl(null)}
                aria-label={t(lang, 'close')}
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={resolveAssetUrl(previewSlipUrl)}
              alt="Full payment screenshot"
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-black/50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
