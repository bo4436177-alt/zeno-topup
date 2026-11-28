import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  Gamepad2,
  Image as ImageIcon,
  LayoutDashboard,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STATUS_LABELS, t } from '../i18n';
import { compressImageToDataUrl, formatMmk, resolveAssetUrl } from '../lib/utils';
import { GAME_ARTWORK } from '../data/defaultCatalogData';
import {
  Banner,
  Category,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  WalletTopupRequest,
} from '../types';
import { StatusBadge } from './StatusBadge';

type AdminSection =
  | 'overview'
  | 'orders'
  | 'wallet'
  | 'products'
  | 'categories'
  | 'settings'
  | 'customers';

export const AdminDashboard: React.FC = () => {
  const {
    lang,
    isAdmin,
    orders,
    walletTopups,
    products,
    categories,
    banners,
    paymentMethods,
    allUsers,
    adminVerifyPayment,
    adminUpdateOrderStatus,
    adminApproveWalletTopup,
    adminRejectWalletTopup,
    saveProduct,
    toggleProductVisibility,
    deleteProduct,
    saveCategory,
    deleteCategory,
    saveBanner,
    deleteBanner,
    savePaymentMethod,
    grantAdminAccess,
    revokeAdminAccess,
    initializeCatalog,
    refreshAllData,
    openConfirm,
    showToast,
  } = useApp();

  const [section, setSection] = useState<AdminSection>('overview');
  const [walletAdminNotes, setWalletAdminNotes] = useState<Record<string, string>>({});
  const [inspectTopup, setInspectTopup] = useState<WalletTopupRequest | null>(null);
  const [previewSlip, setPreviewSlip] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Orders filters & detail modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [inspectOrder, setInspectOrder] = useState<Order | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');

  // Product modal
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [productCatFilter, setProductCatFilter] = useState<string>('ALL');

  // Category modal
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);

  // Banner modal
  const [editingBanner, setEditingBanner] = useState<Partial<Banner> | null>(null);

  // Payment method inline editing
  const [editingPm, setEditingPm] = useState<PaymentMethod | null>(null);

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto glass-card-elevated rounded-3xl p-8 text-center space-y-4">
        <Shield className="w-10 h-10 text-rose-400 mx-auto" />
        <h1 className="font-display text-xl font-bold text-white">Unauthorized Access</h1>
        <p className="text-sm text-slate-300">
          Only authorized ZENO TOPUP administrators can access the Admin Dashboard.
        </p>
      </div>
    );
  }

  // Stats
  const stats = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter(
      (o) =>
        o.status === 'Pending' ||
        o.status === 'Payment Submitted' ||
        o.status === 'Payment Verified' ||
        o.status === 'Processing'
    ).length;
    const completed = orders.filter((o) => o.status === 'Completed').length;
    const totalSales = orders
      .filter((o) => o.status !== 'Cancelled' && (o.paymentVerified || o.status === 'Completed'))
      .reduce((acc, o) => acc + (o.totalPriceMmk || 0), 0);
    return { total, pending, completed, totalSales };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.playerId.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.senderPhone || '').toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.senderName || '').toLowerCase().includes(q) ||
        (o.paymentReference || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredProducts = useMemo(() => {
    if (productCatFilter === 'ALL') return products;
    return products.filter((p) => p.categoryId === productCatFilter);
  }, [products, productCatFilter]);

  const handleImageUpload = async (
    file: File | undefined,
    onLoaded: (dataUrl: string) => void
  ) => {
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 520);
      onLoaded(compressed);
      showToast('success', 'Image compressed and ready to save.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Image upload failed.';
      showToast('error', msg);
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      showToast('error', 'Unable to copy automatically.');
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllData();
      showToast('success', lang === 'mm' ? 'ဒေတာများ ပြန်လည်စစ်ဆေးပြီးပါပြီ။' : 'Orders & top-ups refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const pendingWalletTopups = walletTopups.filter((w) => w.status === 'Pending');
  const pendingWalletCount = pendingWalletTopups.length;

  const sectionTabs: {
    id: AdminSection;
    label: string;
    Icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: t(lang, 'adminOverview'), Icon: LayoutDashboard },
    { id: 'orders', label: t(lang, 'adminOrders'), Icon: ReceiptText, badge: stats.pending },
    { id: 'wallet', label: t(lang, 'adminWalletTab'), Icon: Wallet, badge: pendingWalletCount },
    { id: 'products', label: t(lang, 'adminProducts'), Icon: Package },
    { id: 'categories', label: t(lang, 'adminCategories'), Icon: Gamepad2 },
    { id: 'settings', label: t(lang, 'adminSettings'), Icon: CreditCard },
    { id: 'customers', label: t(lang, 'adminCustomers'), Icon: Users },
  ];

  const liveInspectOrder = inspectOrder
    ? orders.find((o) => o.id === inspectOrder.id) || inspectOrder
    : null;

  const liveInspectTopup = inspectTopup
    ? walletTopups.find((w) => w.id === inspectTopup.id) || inspectTopup
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-violet-400" />
            {t(lang, 'adminDashboard')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Manage orders, verify manual payments & wallet top-ups, edit packages, categories, and banners.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="px-4 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-300 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{lang === 'mm' ? 'ပြန်စစ်မည်' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => initializeCatalog(false)}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
            <span>{t(lang, 'seedCatalogBtn')}</span>
          </button>
        </div>
      </div>

      {/* Section Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {sectionTabs.map(({ id, label, Icon, badge }) => {
          const active = section === id;
          return (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'neon-glow-btn text-white'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {badge && badge > 0 ? (
                <span className="font-mono-num px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <span className="text-xs text-slate-400">{t(lang, 'totalOrders')}</span>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1.5">
                {stats.total}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="glass-card hover:border-amber-400/50 rounded-2xl p-4 sm:p-5 text-left transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-400">{t(lang, 'pendingOrders')}</span>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-300 mt-1.5">
                {stats.pending}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setSection('wallet')}
              className={`glass-card rounded-2xl p-4 sm:p-5 text-left transition-colors cursor-pointer ${
                pendingWalletCount > 0 ? 'border-emerald-400/50 bg-emerald-500/10' : 'hover:border-sky-400/45'
              }`}
            >
              <span className="text-xs text-slate-400">{t(lang, 'adminWalletTab')}</span>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-cyan-300 mt-1.5">
                {pendingWalletCount}
              </p>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {walletTopups.length} {lang === 'mm' ? 'စုစုပေါင်း' : 'Total'}
              </span>
            </button>
            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <span className="text-xs text-slate-400">{t(lang, 'completedOrders')}</span>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-emerald-300 mt-1.5">
                {stats.completed}
              </p>
            </div>
            <div className="glass-card rounded-2xl p-4 sm:p-5 col-span-2 sm:col-span-1">
              <span className="text-xs text-slate-400">{t(lang, 'totalSales')}</span>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-blue-300 mt-1.5">
                {formatMmk(stats.totalSales)} {t(lang, 'mmk')}
              </p>
            </div>
          </div>

          {/* Pending Wallet Top-Ups Panel right on Overview */}
          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-sky-400/30">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-cyan-300" />
                <span>
                  {t(lang, 'adminWalletTab')} ({pendingWalletCount})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setSection('wallet')}
                className="text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer shrink-0"
              >
                {lang === 'mm' ? 'အားလုံးကြည့်မည်' : 'Open Wallet Top-Ups'}
              </button>
            </div>

            {pendingWalletTopups.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-400 py-4 text-center">
                {lang === 'mm'
                  ? 'စစ်ဆေးရန်ကျန် ငွေဖြည့်အော်ဒါ မရှိသေးပါ။'
                  : 'No pending wallet top-up requests right now.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {pendingWalletTopups.slice(0, 6).map((wt) => (
                  <div
                    key={wt.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectTopup(wt)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectTopup(wt);
                      }
                    }}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 hover:bg-white/[0.08] border border-sky-400/25 hover:border-sky-400/55 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-num text-xs font-bold text-cyan-300">
                          {wt.requestCode}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-semibold">
                          {wt.status}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-400">
                          {new Date(wt.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white truncate">
                        {wt.senderName || wt.customerName} ·{' '}
                        <span className="font-mono-num text-emerald-300">
                          {wt.senderPhone || wt.customerPhone || '—'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-300 truncate">
                        {wt.paymentMethodName} · Ref:{' '}
                        <span className="font-mono-num text-sky-300">{wt.paymentReference}</span>
                        {wt.screenshotUrl ? ' · [Receipt Slip]' : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-mono-num text-sm sm:text-base font-extrabold text-emerald-300">
                        +{formatMmk(wt.amountMmk)} {t(lang, 'mmk')}
                      </span>
                      <span className="px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/35 text-xs font-semibold text-sky-200">
                        {t(lang, 'viewFullReceiptBtn')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Orders Requiring Verification / Fulfillment
              </h2>
              <button
                type="button"
                onClick={() => setSection('orders')}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Open All Orders
              </button>
            </div>
            {orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                All active orders have been processed.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orders
                  .filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled')
                  .slice(0, 8)
                  .map((ord) => (
                    <div
                      key={ord.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setInspectOrder(ord);
                        setAdminNoteInput(ord.adminNote || '');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectOrder(ord);
                          setAdminNoteInput(ord.adminNote || '');
                        }
                      }}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 hover:bg-white/[0.08] border border-white/10 hover:border-violet-400/45 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-mono-num text-xs font-bold text-violet-300">
                            {ord.orderCode}
                          </span>
                          <StatusBadge status={ord.status} lang={lang} compact />
                          {ord.screenshotUrl && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-[10px] font-semibold text-sky-300">
                              Slip
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-white truncate">
                          {ord.productName} × {ord.quantity} · {ord.senderName || ord.customerName}
                        </p>
                        <p className="text-xs text-slate-400">
                          Player: <span className="font-mono-num text-slate-200">{ord.playerId}</span>
                          {ord.serverId ? ` (${ord.serverId})` : ''} · Phone:{' '}
                          <span className="font-mono-num text-slate-200">
                            {ord.senderPhone || ord.customerPhone}
                          </span>
                          {ord.paymentReference ? ` · Ref: ${ord.paymentReference}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span className="font-mono-num text-sm font-bold text-blue-300 mr-2">
                          {formatMmk(ord.totalPriceMmk)} {t(lang, 'mmk')}
                        </span>
                        <span className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white">
                          {lang === 'mm' ? 'အသေးစိတ်ကြည့်' : 'Manage'}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. ORDERS MANAGEMENT */}
      {section === 'orders' && (
        <div className="space-y-4">
          {pendingWalletCount > 0 && (
            <button
              type="button"
              onClick={() => setSection('wallet')}
              className="w-full rounded-2xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-emerald-200">
                <Wallet className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>
                  {lang === 'mm'
                    ? `စစ်ဆေးရန်ကျန် ငွေဖြည့်အော်ဒါ (${pendingWalletCount}) ခု ရောက်ရှိနေပါသည်`
                    : `${pendingWalletCount} pending wallet top-up order(s) waiting for verification`}
                </span>
              </div>
              <span className="text-xs font-bold text-emerald-300 shrink-0">
                {lang === 'mm' ? 'ဝင်ကြည့်မည် →' : 'View Top-Ups →'}
              </span>
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={t(lang, 'searchOrdersPlaceholder')}
                className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#0D1326] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                ['ALL', 'Pending', 'Payment Submitted', 'Payment Verified', 'Processing', 'Completed', 'Cancelled'] as const
              ).map((st) => (
                <button
                  key={st}
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    orderStatusFilter === st
                      ? 'bg-violet-600 text-white'
                      : 'bg-white/5 text-slate-300 border border-white/10'
                  }`}
                >
                  {st === 'ALL' ? 'All' : STATUS_LABELS[st][lang]}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Tappable Order Cards (no hidden horizontal scroll columns) */}
          <div className="md:hidden space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
                No orders match your filter.
              </div>
            ) : (
              filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setInspectOrder(ord);
                    setAdminNoteInput(ord.adminNote || '');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectOrder(ord);
                      setAdminNoteInput(ord.adminNote || '');
                    }
                  }}
                  className="glass-card rounded-2xl p-4 space-y-2.5 border border-white/10 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-violet-300">
                      {ord.orderCode}
                    </span>
                    <StatusBadge status={ord.status} lang={lang} compact />
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {ord.productName} × {ord.quantity}
                      </p>
                      <p className="text-xs text-slate-300 truncate mt-0.5">
                        {ord.categoryName} · ID:{' '}
                        <span className="font-mono-num text-sky-300">
                          {ord.playerId}
                          {ord.serverId ? ` (${ord.serverId})` : ''}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-extrabold text-blue-300 shrink-0">
                      {formatMmk(ord.totalPriceMmk)} {t(lang, 'mmk')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-white/10">
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t(lang, 'senderNameLabel')} &amp; {t(lang, 'phoneNumber')}
                      </span>
                      <span className="text-white font-semibold truncate block">
                        {ord.senderName || ord.customerName}
                      </span>
                      <span className="font-mono-num text-emerald-300 text-[11px] block">
                        {ord.senderPhone || ord.customerPhone || '—'}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-[10px] text-slate-400 block">
                        {ord.paymentMethodName}
                      </span>
                      <span className="font-mono-num text-sky-300 text-[11px] truncate block">
                        {ord.paymentReference || 'Not submitted'}
                      </span>
                      {ord.screenshotUrl && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-sky-500/20 text-[10px] font-semibold text-sky-200">
                          {t(lang, 'paymentSlipLabel')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <span className="px-3 py-1.5 rounded-lg bg-violet-600/30 border border-violet-400/40 text-xs font-semibold text-violet-100">
                      {lang === 'mm' ? 'အသေးစိတ် ဝင်ကြည့်မည် →' : 'View Order Details →'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Orders Table (entire row clickable) */}
          <div className="hidden md:block glass-card rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white/5 text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Order ID</th>
                    <th className="py-3.5 px-4 font-semibold">Customer & Phone</th>
                    <th className="py-3.5 px-4 font-semibold">Game & Package</th>
                    <th className="py-3.5 px-4 font-semibold">Payment Ref</th>
                    <th className="py-3.5 px-4 font-semibold">Total</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        No orders match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((ord) => (
                      <tr
                        key={ord.id}
                        onClick={() => {
                          setInspectOrder(ord);
                          setAdminNoteInput(ord.adminNote || '');
                        }}
                        className="hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-mono-num font-bold text-violet-300 whitespace-nowrap">
                          {ord.orderCode}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-white">
                            {ord.senderName || ord.customerName}
                          </p>
                          {ord.senderName && ord.senderName !== ord.customerName && (
                            <p className="text-[11px] text-slate-400">
                              Acct: {ord.customerName}
                            </p>
                          )}
                          <p className="font-mono-num text-xs text-slate-300">
                            {ord.senderPhone || ord.customerPhone || '—'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-white">
                            {ord.productName} × {ord.quantity}
                          </p>
                          <p className="font-mono-num text-xs text-slate-400">
                            {ord.categoryName} · {ord.playerId}
                            {ord.serverId ? ` (${ord.serverId})` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-200">{ord.paymentMethodName}</p>
                          <p className="font-mono-num text-xs text-sky-300">
                            {ord.paymentReference || 'Not submitted'}
                            {ord.screenshotUrl ? ' · [Slip]' : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold text-white whitespace-nowrap">
                          {formatMmk(ord.totalPriceMmk)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={ord.status} lang={lang} compact />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectOrder(ord);
                              setAdminNoteInput(ord.adminNote || '');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-xs font-semibold text-violet-200 cursor-pointer"
                          >
                            {lang === 'mm' ? 'ကြည့်မည်' : 'Inspect'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2b. WALLET TOP-UPS MANAGEMENT */}
      {section === 'wallet' && (
        <div className="space-y-4">
          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-violet-400" />
                {t(lang, 'adminWalletTab')}
              </h2>
              <span className="font-mono-num text-xs text-slate-400">
                {pendingWalletCount} Pending · {walletTopups.length} Total
              </span>
            </div>

            {walletTopups.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                No wallet top-up requests submitted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {walletTopups.map((wt) => {
                  const noteVal = walletAdminNotes[wt.id] || '';
                  return (
                    <div
                      key={wt.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setInspectTopup(wt)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectTopup(wt);
                        }
                      }}
                      className="rounded-2xl bg-white/5 hover:bg-white/[0.08] border border-white/10 hover:border-sky-400/40 p-4 space-y-3 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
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
                            <span className="font-mono-num text-[11px] text-slate-400">
                              {new Date(wt.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                            <p className="text-slate-300">
                              <span className="text-slate-400">{t(lang, 'senderNameLabel')}: </span>
                              <span className="font-semibold text-white">
                                {wt.senderName || wt.customerName}
                              </span>
                              {wt.senderName && wt.senderName !== wt.customerName && (
                                <span className="text-slate-400 ml-1">({wt.customerName})</span>
                              )}
                            </p>
                            <p className="text-slate-300">
                              <span className="text-slate-400">{t(lang, 'phoneNumber')}: </span>
                              <span className="font-mono-num font-semibold text-emerald-300">
                                {wt.senderPhone || wt.customerPhone || '—'}
                              </span>
                              {wt.customerEmail && (
                                <span className="text-slate-400 ml-1.5">· {wt.customerEmail}</span>
                              )}
                            </p>
                          </div>

                          <p className="text-xs text-slate-300">
                            {wt.paymentMethodName} · Ref:{' '}
                            <span className="font-mono-num text-sky-300 font-semibold">
                              {wt.paymentReference}
                            </span>
                            {wt.note ? ` · Note: ${wt.note}` : ''}
                          </p>

                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            {wt.screenshotUrl && (
                              <button
                                type="button"
                                onClick={() => setInspectTopup(wt)}
                                className="inline-flex items-center gap-2 p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-sky-400/35 cursor-pointer"
                              >
                                <img
                                  src={resolveAssetUrl(wt.screenshotUrl)}
                                  alt="Payment receipt slip"
                                  referrerPolicy="no-referrer"
                                  className="w-16 h-16 rounded-lg object-cover"
                                />
                                <span className="text-[11px] font-semibold text-sky-300 pr-2">
                                  {t(lang, 'paymentSlipLabel')}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setInspectTopup(wt)}
                              className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ReceiptText className="w-3.5 h-3.5" />
                              <span>{t(lang, 'viewFullReceiptBtn')}</span>
                            </button>
                          </div>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <span className="text-xs text-slate-400 block">Requested Top-Up</span>
                          <span className="font-mono-num text-lg font-extrabold text-blue-300">
                            +{formatMmk(wt.amountMmk)} {t(lang, 'mmk')}
                          </span>
                        </div>
                      </div>

                      {wt.status === 'Pending' ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10"
                        >
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setWalletAdminNotes((prev) => ({
                                ...prev,
                                [wt.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional admin verification note..."
                            className="flex-1 h-10 px-3.5 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              openConfirm({
                                title: t(lang, 'approveCreditBtn'),
                                message: `Verify ${wt.paymentMethodName} ref "${wt.paymentReference}" and credit +${formatMmk(wt.amountMmk)} MMK to ${wt.customerName}?`,
                                onConfirm: () => adminApproveWalletTopup(wt.id, noteVal),
                              })
                            }
                            className="px-4 h-10 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t(lang, 'approveCreditBtn')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openConfirm({
                                title: t(lang, 'rejectBtn'),
                                message: `Reject wallet top-up ${wt.requestCode} from ${wt.customerName}?`,
                                onConfirm: () => adminRejectWalletTopup(wt.id, noteVal),
                              })
                            }
                            className="px-4 h-10 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/35 text-xs font-semibold text-rose-200 cursor-pointer shrink-0"
                          >
                            {t(lang, 'rejectBtn')}
                          </button>
                        </div>
                      ) : wt.adminNote ? (
                        <p className="text-xs text-slate-400 pt-1 border-t border-white/10">
                          Admin Note: {wt.adminNote}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PRODUCTS MANAGEMENT */}
      {section === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                onClick={() => setProductCatFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  productCatFilter === 'ALL'
                    ? 'bg-violet-600 text-white'
                    : 'bg-white/5 text-slate-300 border border-white/10'
                }`}
              >
                All Games ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setProductCatFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    productCatFilter === cat.id
                      ? 'bg-violet-600 text-white'
                      : 'bg-white/5 text-slate-300 border border-white/10'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <button
              onClick={() =>
                setEditingProduct({
                  categoryId: categories[0]?.id || 'cat_mlbb',
                  name: '',
                  nameMm: '',
                  packageType: 'Diamonds',
                  amountLabel: '',
                  priceMmk: 5000,
                  originalPriceMmk: 0,
                  imageUrl: categories[0]?.imageUrl || GAME_ARTWORK.mlbb,
                  description: '',
                  descriptionMm: '',
                  isPopular: false,
                  isFeatured: false,
                  isVisible: true,
                  sortOrder: products.length + 1,
                })
              }
              className="neon-glow-btn px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addProduct')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((prod) => (
              <div
                key={prod.id}
                className={`glass-card rounded-2xl p-4 space-y-3 ${
                  !prod.isVisible ? 'opacity-60 border-dashed border-slate-600' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <img
                    src={resolveAssetUrl(prod.imageUrl || GAME_ARTWORK.mlbb)}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] text-blue-300 truncate">
                      {prod.categoryName} · {prod.packageType}
                    </p>
                    <h3 className="font-display text-sm font-bold text-white truncate">
                      {prod.name}
                    </h3>
                    <p className="font-mono-num text-sm font-bold text-violet-300 mt-1">
                      {formatMmk(prod.priceMmk)} {t(lang, 'mmk')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  <button
                    onClick={() => setEditingProduct(prod)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => toggleProductVisibility(prod)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {prod.isVisible ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-amber-300" />
                        <span>{t(lang, 'hideProduct')}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{t(lang, 'showProduct')}</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() =>
                      openConfirm({
                        title: 'Delete Product',
                        message: `Delete "${prod.name}" permanently?`,
                        onConfirm: () => deleteProduct(prod.id),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'deleteProduct')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. CATEGORIES MANAGEMENT */}
      {section === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() =>
                setEditingCategory({
                  name: '',
                  nameMm: '',
                  slug: '',
                  description: '',
                  descriptionMm: '',
                  imageUrl: GAME_ARTWORK.mlbb,
                  requiresServerId: false,
                  playerIdLabel: 'Player ID',
                  playerIdLabelMm: 'Player ID',
                  serverIdLabel: '',
                  serverIdLabelMm: '',
                  sortOrder: categories.length + 1,
                  isActive: true,
                })
              }
              className="neon-glow-btn px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Game Category</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div key={cat.id} className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={resolveAssetUrl(cat.imageUrl)}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-white truncate">{cat.name}</h3>
                    <p className="text-xs text-slate-400 truncate">
                      {cat.requiresServerId ? 'Requires Server ID' : 'Player ID Only'} ·{' '}
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setEditingCategory(cat)}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                    aria-label="Edit category"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      openConfirm({
                        title: 'Delete Category',
                        message: `Delete "${cat.name}"?`,
                        onConfirm: () => deleteCategory(cat.id),
                      })
                    }
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                    aria-label="Delete category"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. PAYMENTS & BANNERS */}
      {section === 'settings' && (
        <div className="space-y-8">
          {/* Payment Accounts */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Local Payment Accounts (KPay, WavePay, AYA Pay)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {paymentMethods.map((pm) => (
                <div key={pm.id} className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-white">{pm.name}</h3>
                    <span className="text-xs font-semibold text-blue-300">
                      {pm.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <div className="text-xs space-y-1">
                    <p className="text-slate-400">Account Name: <span className="text-white font-medium">{pm.accountName}</span></p>
                    <p className="text-slate-400">Number: <span className="font-mono-num text-white font-bold">{pm.accountNumber}</span></p>
                  </div>
                  <button
                    onClick={() => setEditingPm(pm)}
                    className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                  >
                    Edit Payment Info
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Banners */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Promotional Banners
              </h2>
              <button
                onClick={() =>
                  setEditingBanner({
                    title: '',
                    titleMm: '',
                    subtitle: '',
                    subtitleMm: '',
                    ctaText: 'Top Up Now',
                    ctaTextMm: 'ယခုဝယ်ယူမည်',
                    targetCategoryId: categories[0]?.id || '',
                    imageUrl: GAME_ARTWORK.hero,
                    isActive: true,
                    sortOrder: banners.length + 1,
                  })
                }
                className="neon-glow-btn px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Banner</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {banners.map((b) => (
                <div key={b.id} className="glass-card rounded-2xl overflow-hidden">
                  <div className="h-36 relative">
                    <img
                      src={resolveAssetUrl(b.imageUrl)}
                      alt={b.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4">
                      <h3 className="font-display text-sm font-bold text-white truncate">{b.title}</h3>
                      <p className="text-xs text-slate-300 truncate">{b.subtitle}</p>
                    </div>
                  </div>
                  <div className="p-3 flex items-center justify-between text-xs">
                    <span className={b.isActive ? 'text-emerald-300' : 'text-slate-400'}>
                      {b.isActive ? 'Active on Home' : 'Inactive'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditingBanner(b)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() =>
                          openConfirm({
                            title: 'Delete Banner',
                            message: `Remove banner "${b.title}"?`,
                            onConfirm: () => deleteBanner(b.id),
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. CUSTOMERS */}
      {section === 'customers' && (
        <div className="glass-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white/5 text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Email & Phone</th>
                  <th className="py-3.5 px-4 font-semibold">Wallet</th>
                  <th className="py-3.5 px-4 font-semibold">Orders</th>
                  <th className="py-3.5 px-4 font-semibold">Role</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {allUsers.map((u) => {
                  const userOrderCount = orders.filter((o) => o.userId === u.uid).length;
                  return (
                    <tr key={u.uid} className="hover:bg-white/[0.03]">
                      <td className="py-3.5 px-4 font-semibold text-white">{u.displayName}</td>
                      <td className="py-3.5 px-4">
                        <p className="text-slate-200">{u.email}</p>
                        <p className="font-mono-num text-xs text-slate-400">{u.phone || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-blue-300 whitespace-nowrap">
                        {formatMmk(u.walletBalanceMmk ?? 0)} {t(lang, 'mmk')}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-white">{userOrderCount}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            u.role === 'admin' ? 'text-violet-300' : 'text-slate-300'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Customer'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {u.role === 'admin' ? (
                          <button
                            onClick={() => revokeAdminAccess(u.uid)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-300 cursor-pointer"
                          >
                            Revoke Admin
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              openConfirm({
                                title: 'Grant Admin Access',
                                message: `Promote ${u.displayName} (${u.email}) to Admin?`,
                                onConfirm: () => grantAdminAccess(u),
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-xs font-semibold text-violet-200 cursor-pointer"
                          >
                            Make Admin
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Inspect & Verify Order */}
      {liveInspectOrder && (
        <div
          onClick={() => setInspectOrder(null)}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card-elevated rounded-3xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto border border-sky-400/35"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-sm font-bold text-violet-300">
                    {liveInspectOrder.orderCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(liveInspectOrder.orderCode, 'ordCode')}
                    aria-label="Copy order code"
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copiedKey === 'ordCode' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <StatusBadge status={liveInspectOrder.status} lang={lang} compact />
                </div>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  {liveInspectOrder.productName} × {liveInspectOrder.quantity}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectOrder(null)}
                aria-label={t(lang, 'close')}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">
                  {t(lang, 'senderNameLabel')} &amp; {t(lang, 'phoneNumber')}
                </span>
                <span className="text-white font-semibold block mt-0.5">
                  {liveInspectOrder.senderName || liveInspectOrder.customerName}
                </span>
                {liveInspectOrder.senderName &&
                  liveInspectOrder.senderName !== liveInspectOrder.customerName && (
                    <span className="text-[11px] text-slate-400 block">
                      {t(lang, 'accountHolderLabel')}: {liveInspectOrder.customerName}
                    </span>
                  )}
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-mono-num text-emerald-300 font-semibold">
                    {liveInspectOrder.senderPhone || liveInspectOrder.customerPhone || '—'}
                  </span>
                  {(liveInspectOrder.senderPhone || liveInspectOrder.customerPhone) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          liveInspectOrder.senderPhone || liveInspectOrder.customerPhone || '',
                          'ordPhone'
                        )
                      }
                      className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'ordPhone' ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedKey === 'ordPhone' ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                    </button>
                  )}
                </div>
                {liveInspectOrder.customerEmail && (
                  <span className="text-[11px] text-slate-400 block truncate mt-0.5">
                    {liveInspectOrder.customerEmail}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">Game / Service Account</span>
                <span className="text-white font-semibold block mt-0.5">
                  {liveInspectOrder.categoryName}
                </span>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-mono-num text-blue-300 font-semibold break-all">
                    {liveInspectOrder.playerId}
                    {liveInspectOrder.serverId ? ` (${liveInspectOrder.serverId})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        liveInspectOrder.serverId
                          ? `${liveInspectOrder.playerId} (${liveInspectOrder.serverId})`
                          : liveInspectOrder.playerId,
                        'ordPlayer'
                      )
                    }
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'ordPlayer' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedKey === 'ordPlayer' ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                  </button>
                </div>
                <span className="font-mono-num text-[11px] text-slate-400 block mt-0.5">
                  {liveInspectOrder.createdAt
                    ? new Date(String(liveInspectOrder.createdAt)).toLocaleString()
                    : ''}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">Payment Method</span>
                <span className="text-white font-semibold block mt-0.5">
                  {liveInspectOrder.paymentMethodName}
                </span>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-mono-num text-sky-300 break-all">
                    Ref: {liveInspectOrder.paymentReference || 'None submitted'}
                  </span>
                  {liveInspectOrder.paymentReference && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(liveInspectOrder.paymentReference || '', 'ordRef')}
                      className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'ordRef' ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedKey === 'ordRef' ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">Amount &amp; Verification</span>
                <span className="font-mono-num text-white font-bold block mt-0.5">
                  {formatMmk(liveInspectOrder.totalPriceMmk)} {t(lang, 'mmk')}
                </span>
                <span
                  className={`block font-semibold mt-0.5 ${
                    liveInspectOrder.paymentVerified ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {liveInspectOrder.paymentVerified ? 'Verified' : 'Not Verified Yet'}
                </span>
                {Boolean(liveInspectOrder.paymentVerifiedAt) && (
                  <span className="font-mono-num text-[11px] text-slate-400 block mt-0.5">
                    {new Date(String(liveInspectOrder.paymentVerifiedAt)).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            {liveInspectOrder.screenshotUrl && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    {t(lang, 'paymentSlipLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSlip(liveInspectOrder.screenshotUrl || null)}
                    className="text-xs font-semibold text-sky-300 hover:underline cursor-pointer"
                  >
                    Zoom Full Size
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(liveInspectOrder.screenshotUrl || null)}
                  className="w-full rounded-2xl bg-black/50 border border-white/15 p-2 cursor-pointer"
                >
                  <img
                    src={resolveAssetUrl(liveInspectOrder.screenshotUrl)}
                    alt="Order payment receipt slip"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-60 object-contain rounded-xl mx-auto"
                  />
                </button>
              </div>
            )}

            {liveInspectOrder.paymentNote && (
              <p className="text-xs text-slate-300 bg-white/5 border border-white/10 p-3 rounded-xl">
                Customer Note: {liveInspectOrder.paymentNote}
              </p>
            )}

            {liveInspectOrder.statusHistory && liveInspectOrder.statusHistory.length > 0 && (
              <div className="rounded-xl bg-[#070B16]/75 border border-white/10 p-3 space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t(lang, 'orderTimeline')}</span>
                </span>
                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {liveInspectOrder.statusHistory
                    .slice()
                    .reverse()
                    .map((entry, idx) => (
                      <div key={idx} className="text-[11px] text-slate-300">
                        <span className="font-semibold text-white">
                          {STATUS_LABELS[entry.status]?.[lang] || entry.status}
                        </span>
                        <span className="text-slate-500 ml-1.5 font-mono-num">
                          {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}
                        </span>
                        <p className="text-slate-400">{entry.note}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Admin Note (sent to customer)
              </label>
              <input
                type="text"
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="e.g. Payment verified via KPay, Diamonds sent!"
                className="w-full h-10 px-3.5 rounded-xl bg-[#070B16] border border-white/15 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {!liveInspectOrder.paymentVerified && liveInspectOrder.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => adminVerifyPayment(liveInspectOrder, adminNoteInput)}
                  className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t(lang, 'verifyPaymentBtn')}</span>
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => adminUpdateOrderStatus(liveInspectOrder, 'Processing', adminNoteInput)}
                  className="py-2.5 px-3 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/40 text-xs font-semibold text-violet-200 cursor-pointer"
                >
                  {t(lang, 'markProcessingBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => adminUpdateOrderStatus(liveInspectOrder, 'Completed', adminNoteInput)}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'markCompletedBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => adminUpdateOrderStatus(liveInspectOrder, 'Cancelled', adminNoteInput)}
                  className="py-2.5 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/35 text-xs font-semibold text-rose-200 cursor-pointer"
                >
                  {t(lang, 'markCancelledBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Product */}
      {editingProduct && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveProduct(editingProduct);
              setEditingProduct(null);
            }}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                {editingProduct.id ? t(lang, 'editProduct') : t(lang, 'addProduct')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Game Category</label>
                <select
                  value={editingProduct.categoryId || ''}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.id === e.target.value);
                    setEditingProduct({
                      ...editingProduct,
                      categoryId: e.target.value,
                      categoryName: cat?.name || '',
                    });
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Package Type</label>
                <input
                  type="text"
                  required
                  value={editingProduct.packageType || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, packageType: e.target.value })
                  }
                  placeholder="Diamonds, Weekly Pass, UC..."
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Product Name (EN)</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Product Name (MM)</label>
                <input
                  type="text"
                  required
                  value={editingProduct.nameMm || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, nameMm: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Quantity / Amount</label>
                <input
                  type="text"
                  required
                  value={editingProduct.amountLabel || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, amountLabel: e.target.value })
                  }
                  placeholder="86 Diamonds"
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Price (MMK)</label>
                <input
                  type="number"
                  required
                  min={100}
                  value={editingProduct.priceMmk || 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, priceMmk: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Original Price</label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.originalPriceMmk || 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      originalPriceMmk: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-300">Product Image (Upload or URL)</label>
              <div className="flex items-center gap-3">
                {editingProduct.imageUrl && (
                  <img
                    src={resolveAssetUrl(editingProduct.imageUrl)}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                )}
                <input
                  type="text"
                  value={editingProduct.imageUrl || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  placeholder="/src/assets/images/..."
                  className="flex-1 h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
                <label className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t(lang, 'uploadImage')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) =>
                        setEditingProduct((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.isFeatured)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                  }
                />
                Featured
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.isPopular)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isPopular: e.target.checked })
                  }
                />
                Popular
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProduct.isVisible !== false}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isVisible: e.target.checked })
                  }
                />
                Visible in Store
              </label>
            </div>

            <button
              type="submit"
              className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              Save Product Package
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Add / Edit Category */}
      {editingCategory && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveCategory(editingCategory);
              setEditingCategory(null);
            }}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                {editingCategory.id ? 'Edit Game Category' : 'Add Game Category'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Name (EN)</label>
                <input
                  type="text"
                  required
                  value={editingCategory.name || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Name (MM)</label>
                <input
                  type="text"
                  required
                  value={editingCategory.nameMm || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, nameMm: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Slug</label>
                <input
                  type="text"
                  required
                  value={editingCategory.slug || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value })}
                  placeholder="mobile-legends"
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Sort Order</label>
                <input
                  type="number"
                  value={editingCategory.sortOrder ?? 1}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-300">Category Logo / Artwork</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={editingCategory.imageUrl || ''}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, imageUrl: e.target.value })
                  }
                  className="flex-1 h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
                <label className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{t(lang, 'uploadImage')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) =>
                        setEditingCategory((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingCategory.requiresServerId)}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      requiresServerId: e.target.checked,
                    })
                  }
                />
                Requires Server ID
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCategory.isActive !== false}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, isActive: e.target.checked })
                  }
                />
                Active
              </label>
            </div>

            <button
              type="submit"
              className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              Save Category
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Edit Payment Method */}
      {editingPm && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await savePaymentMethod(editingPm);
              setEditingPm(null);
            }}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Edit {editingPm.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPm(null)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  value={editingPm.accountName}
                  onChange={(e) => setEditingPm({ ...editingPm, accountName: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Account / Phone Number</label>
                <input
                  type="text"
                  required
                  value={editingPm.accountNumber}
                  onChange={(e) => setEditingPm({ ...editingPm, accountNumber: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Instructions (EN)</label>
              <textarea
                rows={2}
                value={editingPm.instructions}
                onChange={(e) => setEditingPm({ ...editingPm, instructions: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Instructions (MM)</label>
              <textarea
                rows={2}
                value={editingPm.instructionsMm}
                onChange={(e) => setEditingPm({ ...editingPm, instructionsMm: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={editingPm.isActive}
                onChange={(e) => setEditingPm({ ...editingPm, isActive: e.target.checked })}
              />
              Payment Method Active
            </label>
            <button
              type="submit"
              className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              Save Payment Method
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Add / Edit Banner */}
      {editingBanner && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveBanner(editingBanner);
              setEditingBanner(null);
            }}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                {editingBanner.id ? 'Edit Banner' : 'Add Promotional Banner'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Title (EN)</label>
              <input
                type="text"
                required
                value={editingBanner.title || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Title (MM)</label>
              <input
                type="text"
                required
                value={editingBanner.titleMm || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, titleMm: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Subtitle (EN)</label>
              <input
                type="text"
                value={editingBanner.subtitle || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Subtitle (MM)</label>
              <input
                type="text"
                value={editingBanner.subtitleMm || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitleMm: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Target Game</label>
                <select
                  value={editingBanner.targetCategoryId || ''}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, targetCategoryId: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                >
                  <option value="">All Games</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Sort Order</label>
                <input
                  type="number"
                  value={editingBanner.sortOrder ?? 1}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, sortOrder: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={editingBanner.imageUrl || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, imageUrl: e.target.value })}
                placeholder="Banner image URL"
                className="flex-1 h-10 px-3 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white"
              />
              <label className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{t(lang, 'uploadImage')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) =>
                      setEditingBanner((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                    )
                  }
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={editingBanner.isActive !== false}
                onChange={(e) => setEditingBanner({ ...editingBanner, isActive: e.target.checked })}
              />
              Banner Active
            </label>
            <button
              type="submit"
              className="neon-glow-btn w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              Save Banner
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Inspect Full Wallet Top-Up Receipt */}
      {liveInspectTopup && (
        <div
          onClick={() => setInspectTopup(null)}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card-elevated rounded-3xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto border border-sky-400/35"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
                  {t(lang, 'fullReceiptTitle')}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono-num text-lg font-bold text-white">
                    {liveInspectTopup.requestCode}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${
                      liveInspectTopup.status === 'Approved'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : liveInspectTopup.status === 'Rejected'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {liveInspectTopup.status}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectTopup(null)}
                aria-label="Close receipt"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#07112B] border border-sky-400/25 p-4 text-center">
              <span className="text-xs text-slate-400 block">Requested Wallet Top-Up</span>
              <span className="font-mono-num text-2xl font-extrabold text-emerald-300">
                +{formatMmk(liveInspectTopup.amountMmk)} {t(lang, 'mmk')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'senderNameLabel')}</span>
                <span className="text-white font-semibold mt-0.5 block">
                  {liveInspectTopup.senderName || liveInspectTopup.customerName}
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  {t(lang, 'accountHolderLabel')}: {liveInspectTopup.customerName}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'senderPhoneLabel')}</span>
                <span className="font-mono-num text-emerald-300 font-semibold mt-0.5 block">
                  {liveInspectTopup.senderPhone || liveInspectTopup.customerPhone || '—'}
                </span>
                {liveInspectTopup.customerEmail && (
                  <span className="text-[11px] text-slate-400 block truncate mt-0.5">
                    {liveInspectTopup.customerEmail}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">Payment Method</span>
                <span className="text-white font-semibold mt-0.5 block">
                  {liveInspectTopup.paymentMethodName}
                </span>
                <span className="font-mono-num text-sky-300 block mt-0.5 break-all">
                  Ref: {liveInspectTopup.paymentReference}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-slate-400 block">{t(lang, 'submittedAtLabel')}</span>
                <span className="font-mono-num text-white mt-0.5 block">
                  {new Date(liveInspectTopup.createdAt).toLocaleString()}
                </span>
                {liveInspectTopup.verifiedAt && (
                  <span className="font-mono-num text-[11px] text-emerald-300 block mt-0.5">
                    {t(lang, 'verifiedAtLabel')}: {new Date(liveInspectTopup.verifiedAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            {liveInspectTopup.note && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                <span className="text-slate-400 block mb-0.5">Customer Note</span>
                <p className="text-slate-100">{liveInspectTopup.note}</p>
              </div>
            )}

            {liveInspectTopup.screenshotUrl && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    {t(lang, 'paymentSlipLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSlip(liveInspectTopup.screenshotUrl || null)}
                    className="text-xs font-semibold text-sky-300 hover:underline cursor-pointer"
                  >
                    Zoom Full Size
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(liveInspectTopup.screenshotUrl || null)}
                  className="w-full rounded-2xl bg-black/50 border border-white/15 p-2 cursor-pointer"
                >
                  <img
                    src={resolveAssetUrl(liveInspectTopup.screenshotUrl)}
                    alt="Full payment screenshot"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[48vh] object-contain rounded-xl mx-auto"
                  />
                </button>
              </div>
            )}

            {liveInspectTopup.status === 'Pending' ? (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <input
                  type="text"
                  value={walletAdminNotes[liveInspectTopup.id] || ''}
                  onChange={(e) =>
                    setWalletAdminNotes((prev) => ({
                      ...prev,
                      [liveInspectTopup.id]: e.target.value,
                    }))
                  }
                  placeholder="Optional admin verification note..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#070B16] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openConfirm({
                        title: t(lang, 'approveCreditBtn'),
                        message: `Verify ${liveInspectTopup.paymentMethodName} ref "${liveInspectTopup.paymentReference}" and credit +${formatMmk(liveInspectTopup.amountMmk)} MMK to ${liveInspectTopup.customerName}?`,
                        onConfirm: async () => {
                          await adminApproveWalletTopup(
                            liveInspectTopup.id,
                            walletAdminNotes[liveInspectTopup.id] || ''
                          );
                          setInspectTopup(null);
                        },
                      })
                    }
                    className="flex-1 h-10 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'approveCreditBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openConfirm({
                        title: t(lang, 'rejectBtn'),
                        message: `Reject wallet top-up ${liveInspectTopup.requestCode} from ${liveInspectTopup.customerName}?`,
                        onConfirm: async () => {
                          await adminRejectWalletTopup(
                            liveInspectTopup.id,
                            walletAdminNotes[liveInspectTopup.id] || ''
                          );
                          setInspectTopup(null);
                        },
                      })
                    }
                    className="px-5 h-10 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/35 text-xs font-semibold text-rose-200 cursor-pointer"
                  >
                    {t(lang, 'rejectBtn')}
                  </button>
                </div>
              </div>
            ) : liveInspectTopup.adminNote ? (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs">
                <span className="text-sky-300 font-semibold block mb-0.5">Admin Note</span>
                <p className="text-slate-100">{liveInspectTopup.adminNote}</p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* MODAL: Inspect Uploaded Payment Slip */}
      {previewSlip && (
        <div
          onClick={() => setPreviewSlip(null)}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card-elevated rounded-3xl max-w-lg w-full p-4 space-y-3 relative"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">
                Payment Screenshot
              </span>
              <button
                type="button"
                onClick={() => setPreviewSlip(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={resolveAssetUrl(previewSlip)}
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
