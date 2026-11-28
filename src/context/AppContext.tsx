import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { demoStore } from '../lib/demoStore';
import { resolveAssetUrl } from '../lib/utils';
import {
  AppTab,
  Banner,
  Category,
  Language,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ToastMessage,
  TopBuyerEntry,
  UserProfile,
  WalletTopupRequest,
} from '../types';

function normalizeCatalogPayload(data: {
  categories: Category[];
  products: Product[];
  banners: Banner[];
  paymentMethods: PaymentMethod[];
}) {
  return {
    categories: (data.categories || []).map((c) => ({
      ...c,
      imageUrl: resolveAssetUrl(c.imageUrl),
    })),
    products: (data.products || []).map((p) => ({
      ...p,
      imageUrl: resolveAssetUrl(p.imageUrl),
    })),
    banners: (data.banners || []).map((b) => ({
      ...b,
      imageUrl: resolveAssetUrl(b.imageUrl),
    })),
    paymentMethods: data.paymentMethods || [],
  };
}

function getDemoUid(activeToken: string | null | undefined): string {
  if (!activeToken || !activeToken.startsWith('demo-token:')) {
    throw new Error('Authentication required (401)');
  }
  return activeToken.slice('demo-token:'.length);
}

async function handleDemoApi<T>(
  url: string,
  options: RequestInit,
  activeToken: string | null | undefined
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body =
    typeof options.body === 'string' && options.body
      ? (JSON.parse(options.body) as Record<string, unknown>)
      : {};

  if (url === '/api/catalog' && method === 'GET') {
    return demoStore.getCatalog() as T;
  }
  if (url === '/api/admin/status' && method === 'GET') {
    return demoStore.getAdminStatus() as T;
  }
  if (url === '/api/top-buyers' && method === 'GET') {
    return { topBuyers: demoStore.getTopBuyers() } as T;
  }
  if (url === '/api/auth/signup' && method === 'POST') {
    return (await demoStore.signUp(
      body as {
        displayName: string;
        email?: string;
        phone?: string;
        password: string;
        preferredLanguage: Language;
      }
    )) as T;
  }
  if (url === '/api/auth/login' && method === 'POST') {
    return (await demoStore.login(
      String(body.identifier || ''),
      String(body.password || '')
    )) as T;
  }
  if (url === '/api/admin/claim' && method === 'POST') {
    return (await demoStore.claimAdmin(
      body as { displayName?: string; email?: string; password: string }
    )) as T;
  }
  if (url === '/api/admin/login' && method === 'POST') {
    return (await demoStore.adminLogin(
      String(body.identifier || ''),
      String(body.password || '')
    )) as T;
  }

  const uid = getDemoUid(activeToken);

  if (url === '/api/auth/me' && method === 'GET') {
    return { user: demoStore.getAuthedSnapshot(uid).user } as T;
  }
  if (url === '/api/orders' && method === 'GET') {
    return { orders: demoStore.getAuthedSnapshot(uid).orders } as T;
  }
  if (url === '/api/wallet/topups' && method === 'GET') {
    return { topups: demoStore.getAuthedSnapshot(uid).topups } as T;
  }
  if (url === '/api/notifications' && method === 'GET') {
    return { notifications: demoStore.getAuthedSnapshot(uid).notifications } as T;
  }
  if (url === '/api/admin/customers' && method === 'GET') {
    return { customers: demoStore.getAuthedSnapshot(uid).customers } as T;
  }
  if (url === '/api/profile' && method === 'PATCH') {
    return { user: demoStore.updateProfile(uid, body) } as T;
  }
  if (url === '/api/orders' && method === 'POST') {
    return {
      order: demoStore.placeOrder(
        uid,
        body as Parameters<typeof demoStore.placeOrder>[1]
      ),
    } as T;
  }
  if (url === '/api/wallet/topup' && method === 'POST') {
    demoStore.submitWalletTopup(
      uid,
      body as Parameters<typeof demoStore.submitWalletTopup>[1]
    );
    return { ok: true } as T;
  }
  if (url === '/api/notifications/read-all' && method === 'POST') {
    demoStore.markAllNotificationsRead(uid);
    return { ok: true } as T;
  }
  if (url === '/api/admin/seed' && method === 'POST') {
    demoStore.restoreDefaultCatalog();
    return { ok: true } as T;
  }
  if (url === '/api/admin/categories' && method === 'POST') {
    demoStore.saveCategory(body as Partial<Category>);
    return { ok: true } as T;
  }
  if (url === '/api/admin/products' && method === 'POST') {
    demoStore.saveProduct(body as Partial<Product>);
    return { ok: true } as T;
  }
  if (url === '/api/admin/banners' && method === 'POST') {
    demoStore.saveBanner(body as Partial<Banner>);
    return { ok: true } as T;
  }

  let match: RegExpMatchArray | null = null;

  if ((match = url.match(/^\/api\/orders\/([^/]+)\/payment$/)) && method === 'PATCH') {
    demoStore.submitPaymentReference(
      uid,
      match[1],
      String(body.paymentReference || ''),
      body.paymentNote ? String(body.paymentNote) : undefined,
      {
        senderName: body.senderName ? String(body.senderName) : undefined,
        senderPhone: body.senderPhone ? String(body.senderPhone) : undefined,
        screenshotUrl: body.screenshotUrl ? String(body.screenshotUrl) : undefined,
      }
    );
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/orders\/([^/]+)\/cancel$/)) && method === 'PATCH') {
    demoStore.cancelCustomerOrder(uid, match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/notifications\/([^/]+)\/read$/)) && method === 'PATCH') {
    demoStore.markNotificationRead(uid, match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/orders\/([^/]+)\/verify-payment$/)) && method === 'POST') {
    demoStore.adminVerifyPayment(uid, match[1], body.adminNote ? String(body.adminNote) : undefined);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/orders\/([^/]+)\/status$/)) && method === 'PATCH') {
    demoStore.adminUpdateOrderStatus(
      uid,
      match[1],
      body.status as OrderStatus,
      body.adminNote ? String(body.adminNote) : undefined
    );
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/wallet\/topups\/([^/]+)\/approve$/)) && method === 'POST') {
    demoStore.adminApproveWalletTopup(
      uid,
      match[1],
      body.adminNote ? String(body.adminNote) : undefined
    );
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/wallet\/topups\/([^/]+)\/reject$/)) && method === 'POST') {
    demoStore.adminRejectWalletTopup(
      uid,
      match[1],
      body.adminNote ? String(body.adminNote) : undefined
    );
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/categories\/([^/]+)$/)) && method === 'DELETE') {
    demoStore.deleteCategory(match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/products\/([^/]+)\/visibility$/)) && method === 'PATCH') {
    demoStore.toggleProductVisibility(match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/products\/([^/]+)$/)) && method === 'DELETE') {
    demoStore.deleteProduct(match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/banners\/([^/]+)$/)) && method === 'DELETE') {
    demoStore.deleteBanner(match[1]);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/payment-methods\/([^/]+)$/)) && method === 'PUT') {
    demoStore.savePaymentMethod(body as unknown as PaymentMethod);
    return { ok: true } as T;
  }
  if ((match = url.match(/^\/api\/admin\/customers\/([^/]+)\/role$/)) && method === 'PATCH') {
    demoStore.setUserRole(match[1], body.role === 'admin' ? 'admin' : 'customer');
    return { ok: true } as T;
  }

  throw new Error('Action not supported in demo mode.');
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void> | void;
}

interface PlaceOrderInput {
  category: Category;
  product: Product;
  playerId: string;
  serverId?: string;
  customerPhone: string;
  senderName?: string;
  senderPhone?: string;
  quantity: number;
  paymentMethod: Pick<PaymentMethod, 'id' | 'name'>;
  paymentReference?: string;
  paymentNote?: string;
  screenshotUrl?: string;
}

interface AdminStatus {
  adminClaimed: boolean;
  envPasscodeSet: boolean;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  selectedCategoryId: string | null;
  setSelectedCategoryId: (id: string | null) => void;
  selectedProductId: string | null;
  setSelectedProductId: (id: string | null) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  user: UserProfile | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  adminStatus: AdminStatus;
  catalogLoading: boolean;
  categories: Category[];
  products: Product[];
  banners: Banner[];
  paymentMethods: PaymentMethod[];
  orders: Order[];
  walletTopups: WalletTopupRequest[];
  allUsers: UserProfile[];
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogState | null;
  openConfirm: (dialog: ConfirmDialogState) => void;
  closeConfirm: () => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  topBuyers: TopBuyerEntry[];
  refreshAllData: () => Promise<void>;
  submitWalletTopup: (input: {
    amountMmk: number;
    paymentMethodId: string;
    paymentReference?: string;
    screenshotUrl?: string;
    note?: string;
    senderName?: string;
    senderPhone?: string;
  }) => Promise<void>;
  adminApproveWalletTopup: (topupId: string, adminNote?: string) => Promise<void>;
  adminRejectWalletTopup: (topupId: string, adminNote?: string) => Promise<void>;
  signUp: (input: { displayName: string; email?: string; phone?: string; password: string }) => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  claimAdmin: (input: { displayName?: string; email?: string; password: string }) => Promise<void>;
  adminLogin: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfileData: (data: {
    displayName: string;
    phone: string;
    email?: string;
    preferredLanguage: Language;
  }) => Promise<void>;
  placeOrder: (input: PlaceOrderInput) => Promise<Order>;
  submitPaymentReference: (
    order: Order,
    paymentReference: string,
    paymentNote?: string,
    extra?: { senderName?: string; senderPhone?: string; screenshotUrl?: string }
  ) => Promise<void>;
  cancelCustomerOrder: (order: Order) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  adminVerifyPayment: (order: Order, adminNote?: string) => Promise<void>;
  adminUpdateOrderStatus: (order: Order, nextStatus: OrderStatus, adminNote?: string) => Promise<void>;
  saveCategory: (cat: Partial<Category> & { id?: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveProduct: (prod: Partial<Product> & { id?: string }) => Promise<void>;
  toggleProductVisibility: (prod: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveBanner: (banner: Partial<Banner> & { id?: string }) => Promise<void>;
  deleteBanner: (id: string) => Promise<void>;
  savePaymentMethod: (pm: PaymentMethod) => Promise<void>;
  grantAdminAccess: (targetUser: UserProfile) => Promise<void>;
  revokeAdminAccess: (uid: string) => Promise<void>;
  initializeCatalog: (force?: boolean) => Promise<void>;
  navigateToGame: (categoryId: string, productId?: string) => void;
  navigateToOrder: (orderId: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('zeno_lang');
      return saved === 'mm' ? 'mm' : 'en';
    } catch {
      return 'en';
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Token is held strictly in React state / memory (never localStorage or sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    adminClaimed: false,
    envPasscodeSet: false,
  });

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [walletTopups, setWalletTopups] = useState<WalletTopupRequest[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [topBuyers, setTopBuyers] = useState<TopBuyerEntry[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const isAdmin = user?.role === 'admin';

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const demoModeRef = useRef(false);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string): Promise<T> => {
      const activeToken = overrideToken ?? token;
      if (demoModeRef.current) {
        return handleDemoApi<T>(url, options, activeToken);
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      let res: Response;
      try {
        res = await fetch(url, { ...options, headers });
      } catch {
        // Network failure -> switch cleanly into local browser demo mode
        demoModeRef.current = true;
        return handleDemoApi<T>(url, options, activeToken);
      }
      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      if (!isJson) {
        // Static host (e.g., GitHub Pages returning HTML 404/200) -> use safe local demo mode
        demoModeRef.current = true;
        return handleDemoApi<T>(url, options, activeToken);
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (data as { error?: string }).error || `Request failed (${res.status})`
        );
      }
      return data as T;
    },
    [token]
  );

  const refreshCatalog = useCallback(
    async (overrideToken?: string) => {
      try {
        const data = await apiFetch<{
          categories: Category[];
          products: Product[];
          banners: Banner[];
          paymentMethods: PaymentMethod[];
        }>('/api/catalog', {}, overrideToken);
        const normalized = normalizeCatalogPayload(data);
        setCategories(normalized.categories);
        setProducts(normalized.products);
        setBanners(normalized.banners);
        setPaymentMethods(normalized.paymentMethods);
      } catch {
        demoModeRef.current = true;
        const normalized = normalizeCatalogPayload(demoStore.getCatalog());
        setCategories(normalized.categories);
        setProducts(normalized.products);
        setBanners(normalized.banners);
        setPaymentMethods(normalized.paymentMethods);
      } finally {
        setCatalogLoading(false);
      }
    },
    [apiFetch]
  );

  const refreshAdminStatus = useCallback(async () => {
    try {
      const status = await apiFetch<AdminStatus>('/api/admin/status');
      setAdminStatus(status);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  const refreshAuthedData = useCallback(
    async (overrideToken?: string, overrideRole?: 'customer' | 'admin') => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) {
        setOrders([]);
        setWalletTopups([]);
        setNotifications([]);
        setAllUsers([]);
        return;
      }
      try {
        const [ordersRes, topupsRes, notifsRes, meRes] = await Promise.all([
          apiFetch<{ orders: Order[] }>('/api/orders', {}, activeToken),
          apiFetch<{ topups: WalletTopupRequest[] }>('/api/wallet/topups', {}, activeToken),
          apiFetch<{ notifications: NotificationItem[] }>('/api/notifications', {}, activeToken),
          apiFetch<{ user: UserProfile }>('/api/auth/me', {}, activeToken),
        ]);
        setOrders(ordersRes.orders);
        setWalletTopups(topupsRes.topups);
        setNotifications(notifsRes.notifications);
        setUser(meRes.user);

        if ((overrideRole ?? meRes.user.role) === 'admin') {
          const custRes = await apiFetch<{ customers: UserProfile[] }>(
            '/api/admin/customers',
            {},
            activeToken
          );
          setAllUsers(custRes.customers);
        } else {
          setAllUsers([]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('authentication required') || msg.includes('401')) {
          setToken(null);
          setUser(null);
          setOrders([]);
          setWalletTopups([]);
          setNotifications([]);
          setAllUsers([]);
        }
        console.error('Failed to sync authenticated data:', err);
      }
    },
    [apiFetch, token]
  );

  const refreshTopBuyers = useCallback(async () => {
    try {
      const res = await apiFetch<{ topBuyers: TopBuyerEntry[] }>('/api/top-buyers');
      setTopBuyers(res.topBuyers || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  const refreshAllData = useCallback(async () => {
    await Promise.all([refreshCatalog(), refreshTopBuyers(), refreshAuthedData()]);
  }, [refreshCatalog, refreshTopBuyers, refreshAuthedData]);

  useEffect(() => {
    (async () => {
      await refreshCatalog();
      await Promise.all([refreshAdminStatus(), refreshTopBuyers()]);
    })();
  }, []);

  // Poll live order & notification updates while signed in
  useEffect(() => {
    if (!token || !user) return;
    refreshAuthedData();
    const timer = setInterval(() => {
      refreshAuthedData();
    }, 6000);
    return () => clearInterval(timer);
  }, [token, user?.uid, user?.role]);

  const setLang = (nextLang: Language) => {
    setLangState(nextLang);
    try {
      localStorage.setItem('zeno_lang', nextLang);
    } catch {
      // ignore
    }
    if (token && user && user.uid !== 'env-admin') {
      apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ preferredLanguage: nextLang }),
      }).catch(() => {});
    }
  };

  const signUp = async (input: {
    displayName: string;
    email?: string;
    phone?: string;
    password: string;
  }) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ ...input, preferredLanguage: lang }),
    });
    setToken(res.token);
    setUser(res.user);
    setAuthReady(true);
    setAuthModalOpen(false);
    await Promise.all([
      refreshCatalog(res.token),
      refreshAuthedData(res.token, res.user.role),
    ]);
    showToast(
      'success',
      lang === 'mm' ? 'အကောင့်ဖွင့်ပြီး ဝင်ရောက်မှု အောင်မြင်ပါသည်။' : 'Account created and signed in!'
    );
  };

  const login = async (identifier: string, password: string) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setToken(res.token);
    setUser(res.user);
    if (res.user.preferredLanguage === 'en' || res.user.preferredLanguage === 'mm') {
      setLangState(res.user.preferredLanguage);
    }
    setAuthReady(true);
    setAuthModalOpen(false);
    await Promise.all([
      refreshCatalog(res.token),
      refreshAuthedData(res.token, res.user.role),
    ]);
    showToast('success', lang === 'mm' ? 'အကောင့်ဝင်ရောက်မှု အောင်မြင်ပါသည်။' : 'Logged in successfully.');
  };

  const claimAdmin = async (input: { displayName?: string; email?: string; password: string }) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setToken(res.token);
    setUser(res.user);
    setAuthModalOpen(false);
    await refreshAdminStatus();
    await Promise.all([
      refreshCatalog(res.token),
      refreshAuthedData(res.token, 'admin'),
    ]);
    showToast('success', 'Admin account claimed and signed in.');
  };

  const adminLogin = async (identifier: string, password: string) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setToken(res.token);
    setUser(res.user);
    setAuthModalOpen(false);
    await Promise.all([
      refreshCatalog(res.token),
      refreshAuthedData(res.token, 'admin'),
    ]);
    showToast('success', 'Admin signed in.');
  };

  const signOut = async () => {
    setToken(null);
    setUser(null);
    setOrders([]);
    setWalletTopups([]);
    setNotifications([]);
    setAllUsers([]);
    setActiveTab('home');
    await refreshCatalog('');
    showToast('info', lang === 'mm' ? 'အကောင့်မှ ထွက်လိုက်ပါပြီ။' : 'Signed out.');
  };

  const updateProfileData = async (data: {
    displayName: string;
    phone: string;
    email?: string;
    preferredLanguage: Language;
  }) => {
    if (!token) return;
    const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    setUser(res.user);
    setLang(data.preferredLanguage);
    showToast('success', lang === 'mm' ? 'ပရိုဖိုင် သိမ်းဆည်းပြီးပါပြီ။' : 'Profile updated successfully.');
  };

  const placeOrder = async (input: PlaceOrderInput): Promise<Order> => {
    if (!token) {
      throw new Error('Authentication required to place an order.');
    }
    const res = await apiFetch<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        categoryId: input.category.id,
        productId: input.product.id,
        playerId: input.playerId,
        serverId: input.serverId || '',
        customerPhone: input.customerPhone,
        senderName: input.senderName || '',
        senderPhone: input.senderPhone || '',
        quantity: input.quantity,
        paymentMethodId: input.paymentMethod.id,
        paymentReference: input.paymentReference || '',
        paymentNote: input.paymentNote || '',
        screenshotUrl: input.screenshotUrl || '',
      }),
    });
    await refreshAuthedData();
    return res.order;
  };

  const submitPaymentReference = async (
    order: Order,
    paymentReference: string,
    paymentNote?: string,
    extra?: { senderName?: string; senderPhone?: string; screenshotUrl?: string }
  ) => {
    await apiFetch(`/api/orders/${order.id}/payment`, {
      method: 'PATCH',
      body: JSON.stringify({
        paymentReference,
        paymentNote,
        senderName: extra?.senderName,
        senderPhone: extra?.senderPhone,
        screenshotUrl: extra?.screenshotUrl,
      }),
    });
    await refreshAuthedData();
    showToast(
      'success',
      lang === 'mm'
        ? 'ငွေလွှဲပြေစာ တင်ပြီးပါပြီ။ Admin စစ်ဆေးပြီးပါက အတည်ပြုပေးပါမည်။'
        : 'Payment reference submitted. Pending manual admin verification.'
    );
  };

  const cancelCustomerOrder = async (order: Order) => {
    await apiFetch(`/api/orders/${order.id}/cancel`, { method: 'PATCH' });
    await refreshAuthedData();
    showToast('info', lang === 'mm' ? 'အော်ဒါကို ပယ်ဖျက်လိုက်ပါပြီ။' : 'Order cancelled.');
  };

  const markNotificationRead = async (notifId: string) => {
    await apiFetch(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const adminVerifyPayment = async (order: Order, adminNote?: string) => {
    await apiFetch(`/api/admin/orders/${order.id}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify({ adminNote }),
    });
    await refreshAuthedData();
    showToast('success', `Order ${order.orderCode} payment verified.`);
  };

  const adminUpdateOrderStatus = async (
    order: Order,
    nextStatus: OrderStatus,
    adminNote?: string
  ) => {
    await apiFetch(`/api/admin/orders/${order.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, adminNote }),
    });
    await refreshAuthedData();
    showToast('success', `Order ${order.orderCode} marked as ${nextStatus}.`);
  };

  const saveCategory = async (cat: Partial<Category> & { id?: string }) => {
    await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    });
    await refreshCatalog();
    showToast('success', 'Category saved.');
  };

  const deleteCategory = async (id: string) => {
    await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
    await refreshCatalog();
    showToast('info', 'Category deleted.');
  };

  const saveProduct = async (prod: Partial<Product> & { id?: string }) => {
    await apiFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(prod),
    });
    await refreshCatalog();
    showToast('success', 'Product package saved.');
  };

  const toggleProductVisibility = async (prod: Product) => {
    await apiFetch(`/api/admin/products/${prod.id}/visibility`, { method: 'PATCH' });
    await refreshCatalog();
    showToast('info', prod.isVisible ? 'Product hidden from store.' : 'Product is now visible.');
  };

  const deleteProduct = async (id: string) => {
    await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    await refreshCatalog();
    showToast('info', 'Product deleted.');
  };

  const saveBanner = async (banner: Partial<Banner> & { id?: string }) => {
    await apiFetch('/api/admin/banners', {
      method: 'POST',
      body: JSON.stringify(banner),
    });
    await refreshCatalog();
    showToast('success', 'Promotional banner saved.');
  };

  const deleteBanner = async (id: string) => {
    await apiFetch(`/api/admin/banners/${id}`, { method: 'DELETE' });
    await refreshCatalog();
    showToast('info', 'Banner deleted.');
  };

  const savePaymentMethod = async (pm: PaymentMethod) => {
    await apiFetch(`/api/admin/payment-methods/${pm.id}`, {
      method: 'PUT',
      body: JSON.stringify(pm),
    });
    await refreshCatalog();
    showToast('success', `${pm.name} settings updated.`);
  };

  const grantAdminAccess = async (targetUser: UserProfile) => {
    await apiFetch(`/api/admin/customers/${targetUser.uid}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'admin' }),
    });
    await refreshAuthedData();
    showToast('success', `${targetUser.displayName} granted Admin access.`);
  };

  const revokeAdminAccess = async (uid: string) => {
    await apiFetch(`/api/admin/customers/${uid}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'customer' }),
    });
    await refreshAuthedData();
    showToast('info', 'Admin access revoked.');
  };

  const initializeCatalog = async () => {
    await apiFetch('/api/admin/seed', { method: 'POST' });
    await refreshCatalog();
    showToast('success', 'Default catalog restored.');
  };

  const submitWalletTopup = async (input: {
    amountMmk: number;
    paymentMethodId: string;
    paymentReference?: string;
    screenshotUrl?: string;
    note?: string;
    senderName?: string;
    senderPhone?: string;
  }) => {
    await apiFetch('/api/wallet/topup', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await refreshAuthedData();
    showToast(
      'success',
      lang === 'mm'
        ? 'ငွေဖြည့်တောင်းဆိုမှု တင်ပြီးပါပြီ။ Admin စစ်ဆေးပြီးပါက လက်ကျန်ငွေထဲသို့ ထည့်သွင်းပေးပါမည်။'
        : 'Wallet top-up request submitted! Pending manual Admin verification.'
    );
  };

  const adminApproveWalletTopup = async (topupId: string, adminNote?: string) => {
    await apiFetch(`/api/admin/wallet/topups/${topupId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ adminNote }),
    });
    await refreshAuthedData();
    showToast('success', 'Wallet top-up verified and balance credited.');
  };

  const adminRejectWalletTopup = async (topupId: string, adminNote?: string) => {
    await apiFetch(`/api/admin/wallet/topups/${topupId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ adminNote }),
    });
    await refreshAuthedData();
    showToast('info', 'Wallet top-up request rejected.');
  };

  const navigateToGame = (categoryId: string, productId?: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedProductId(productId ?? null);
    setActiveTab(categoryId === 'cat_vpn' ? 'vpn' : 'game');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveTab('orders');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const value: AppContextValue = {
    lang,
    setLang,
    activeTab,
    setActiveTab,
    selectedCategoryId,
    setSelectedCategoryId,
    selectedProductId,
    setSelectedProductId,
    selectedOrderId,
    setSelectedOrderId,
    user,
    profile: user,
    authReady,
    isAdmin,
    adminStatus,
    catalogLoading,
    categories,
    products,
    banners,
    paymentMethods,
    orders,
    walletTopups,
    allUsers,
    notifications,
    unreadCount,
    toasts,
    showToast,
    dismissToast,
    confirmDialog,
    openConfirm: setConfirmDialog,
    closeConfirm: () => setConfirmDialog(null),
    authModalOpen,
    setAuthModalOpen,
    topBuyers,
    refreshAllData,
    submitWalletTopup,
    adminApproveWalletTopup,
    adminRejectWalletTopup,
    signUp,
    login,
    claimAdmin,
    adminLogin,
    signOut,
    updateProfileData,
    placeOrder,
    submitPaymentReference,
    cancelCustomerOrder,
    markNotificationRead,
    markAllNotificationsRead,
    adminVerifyPayment,
    adminUpdateOrderStatus,
    saveCategory,
    deleteCategory,
    saveProduct,
    toggleProductVisibility,
    deleteProduct,
    saveBanner,
    deleteBanner,
    savePaymentMethod,
    grantAdminAccess,
    revokeAdminAccess,
    initializeCatalog,
    navigateToGame,
    navigateToOrder,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
