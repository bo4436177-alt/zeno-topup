import {
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
} from '../data/defaultCatalogData';
import {
  Banner,
  Category,
  Language,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  TopBuyerEntry,
  UserProfile,
  WalletTopupRequest,
} from '../types';

const DEMO_STORAGE_KEY = 'zeno_demo_store_v1';

interface StoredDemoUser extends UserProfile {
  passwordDigest: string;
  passwordSalt: string;
}

interface DemoStoreState {
  users: StoredDemoUser[];
  categories: Category[];
  products: Product[];
  banners: Banner[];
  paymentMethods: PaymentMethod[];
  orders: Order[];
  walletTopups: WalletTopupRequest[];
  notifications: NotificationItem[];
  adminConfig: {
    claimedAdminUid?: string;
    claimedAdminEmail?: string;
    claimedDigest?: string;
    claimedSalt?: string;
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function randomHex(bytes = 8): string {
  try {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
  }
}

async function hashWithSalt(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below if subtle crypto is unavailable
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function buildSeedState(): DemoStoreState {
  const ts = nowIso();
  return {
    users: [],
    categories: INITIAL_CATEGORIES.map((c) => ({ ...c, createdAt: ts, updatedAt: ts })),
    products: INITIAL_PRODUCTS.map((p) => ({ ...p, createdAt: ts, updatedAt: ts })),
    banners: INITIAL_BANNERS.map((b) => ({ ...b, createdAt: ts, updatedAt: ts })),
    paymentMethods: INITIAL_PAYMENT_METHODS.map((pm) => ({ ...pm, updatedAt: ts })),
    orders: [],
    walletTopups: [],
    notifications: [],
    adminConfig: {},
  };
}

function loadDemoStore(): DemoStoreState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = buildSeedState();
      saveDemoStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DemoStoreState>;
    const seed = buildSeedState();
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : seed.categories,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : seed.products,
      banners:
        Array.isArray(parsed.banners) && parsed.banners.length > 0
          ? parsed.banners
          : seed.banners,
      paymentMethods:
        Array.isArray(parsed.paymentMethods) && parsed.paymentMethods.length > 0
          ? parsed.paymentMethods
          : seed.paymentMethods,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      walletTopups: Array.isArray(parsed.walletTopups) ? parsed.walletTopups : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      adminConfig:
        parsed.adminConfig && typeof parsed.adminConfig === 'object' ? parsed.adminConfig : {},
    };
  } catch {
    return buildSeedState();
  }
}

function saveDemoStore(state: DemoStoreState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // If localStorage is near quota (e.g., many receipt images), trim older screenshots and retry
    try {
      const trimmed: DemoStoreState = {
        ...state,
        orders: state.orders.map((o, idx) => (idx < state.orders.length - 5 ? { ...o, screenshotUrl: '' } : o)),
        walletTopups: state.walletTopups.map((w, idx) =>
          idx < state.walletTopups.length - 5 ? { ...w, screenshotUrl: '' } : w
        ),
      };
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage errors
    }
  }
}

function sanitizeUser(u: StoredDemoUser): UserProfile {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    preferredLanguage: u.preferredLanguage === 'mm' ? 'mm' : 'en',
    walletBalanceMmk: Number(u.walletBalanceMmk || 0),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function normalizeEmail(val?: string): string {
  return (val || '').trim().toLowerCase();
}

function normalizePhone(val?: string): string {
  return (val || '').replace(/\s+/g, '').trim();
}

function pushAdminNotification(
  store: DemoStoreState,
  input: {
    title: string;
    titleMm: string;
    message: string;
    messageMm: string;
    type: 'order' | 'payment' | 'promo';
    orderId?: string;
    orderCode?: string;
  }
) {
  const ts = nowIso();
  const recipientIds = new Set<string>();
  for (const u of store.users) {
    if (u.role === 'admin') recipientIds.add(u.uid);
  }
  if (store.adminConfig.claimedAdminUid) {
    recipientIds.add(store.adminConfig.claimedAdminUid);
  }
  for (const uid of recipientIds) {
    store.notifications.push({
      id: `notif_${Date.now()}_${randomHex(3)}`,
      userId: uid,
      ...(input.orderId ? { orderId: input.orderId } : {}),
      ...(input.orderCode ? { orderCode: input.orderCode } : {}),
      title: input.title,
      titleMm: input.titleMm,
      message: input.message,
      messageMm: input.messageMm,
      type: input.type,
      isRead: false,
      createdAt: ts,
    });
  }
}

export const demoStore = {
  getCatalog() {
    const store = loadDemoStore();
    return {
      categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      products: [...store.products].sort((a, b) => a.sortOrder - b.sortOrder),
      banners: [...store.banners].sort((a, b) => a.sortOrder - b.sortOrder),
      paymentMethods: store.paymentMethods,
    };
  },

  getAdminStatus() {
    const store = loadDemoStore();
    return {
      adminClaimed: Boolean(store.adminConfig.claimedAdminUid),
      envPasscodeSet: false,
    };
  },

  getTopBuyers(): TopBuyerEntry[] {
    const store = loadDemoStore();
    const totals = new Map<string, { displayName: string; orderCount: number; totalSpentMmk: number }>();
    for (const o of store.orders) {
      if (o.status === 'Cancelled') continue;
      if (!o.paymentVerified && o.status !== 'Completed') continue;
      const key = o.userId || o.customerName;
      const current = totals.get(key) || {
        displayName: o.customerName || 'Player',
        orderCount: 0,
        totalSpentMmk: 0,
      };
      current.orderCount += 1;
      current.totalSpentMmk += Number(o.totalPriceMmk || 0);
      totals.set(key, current);
    }
    return Array.from(totals.values())
      .sort((a, b) => b.totalSpentMmk - a.totalSpentMmk)
      .slice(0, 10)
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }));
  },

  async signUp(input: {
    displayName: string;
    email?: string;
    phone?: string;
    password: string;
    preferredLanguage: Language;
  }): Promise<{ token: string; user: UserProfile }> {
    const store = loadDemoStore();
    const name = input.displayName.trim();
    const email = normalizeEmail(input.email);
    const phone = normalizePhone(input.phone);
    if (!name) throw new Error('Display name is required.');
    if (!email && !phone) throw new Error('Email or phone number is required.');
    if (!input.password || input.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    if (email && store.users.some((u) => u.email === email)) {
      throw new Error('An account with this email already exists.');
    }
    if (phone && store.users.some((u) => u.phone === phone)) {
      throw new Error('An account with this phone number already exists.');
    }

    const salt = randomHex(8);
    const passwordDigest = await hashWithSalt(input.password, salt);
    const ts = nowIso();
    const newUser: StoredDemoUser = {
      uid: `demo_${Date.now()}_${randomHex(4)}`,
      displayName: name,
      email,
      phone,
      role: 'customer',
      preferredLanguage: input.preferredLanguage === 'mm' ? 'mm' : 'en',
      walletBalanceMmk: 0,
      passwordDigest,
      passwordSalt: salt,
      createdAt: ts,
      updatedAt: ts,
    };
    store.users.push(newUser);
    saveDemoStore(store);
    return { token: `demo-token:${newUser.uid}`, user: sanitizeUser(newUser) };
  },

  async login(identifier: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const store = loadDemoStore();
    const idNorm = identifier.trim().toLowerCase();
    const phoneNorm = normalizePhone(identifier);
    if (!idNorm || !password) {
      throw new Error('Please enter your email or phone and password.');
    }
    const found = store.users.find(
      (u) => (u.email && u.email === idNorm) || (u.phone && u.phone === phoneNorm)
    );
    if (!found) {
      if (store.users.length === 0) {
        throw new Error('Demo mode: Please tap Sign Up first to create your local demo account.');
      }
      throw new Error('Invalid email/phone or password.');
    }
    const digest = await hashWithSalt(password, found.passwordSalt);
    if (digest !== found.passwordDigest) {
      throw new Error('Invalid email/phone or password.');
    }
    return { token: `demo-token:${found.uid}`, user: sanitizeUser(found) };
  },

  async claimAdmin(input: {
    displayName?: string;
    email?: string;
    password: string;
  }): Promise<{ token: string; user: UserProfile }> {
    const store = loadDemoStore();
    if (store.adminConfig.claimedAdminUid) {
      throw new Error('Admin account has already been set up in this browser.');
    }
    const email = normalizeEmail(input.email);
    if (!email) throw new Error('Admin email is required.');
    if (!input.password || input.password.length < 6) {
      throw new Error('Admin password must be at least 6 characters.');
    }
    const salt = randomHex(8);
    const passwordDigest = await hashWithSalt(input.password, salt);
    const ts = nowIso();
    const uid = `admin_${Date.now()}_${randomHex(3)}`;
    const adminUser: StoredDemoUser = {
      uid,
      displayName: (input.displayName || '').trim() || 'Zeno Admin',
      email,
      phone: '',
      role: 'admin',
      preferredLanguage: 'en',
      walletBalanceMmk: 0,
      passwordDigest,
      passwordSalt: salt,
      createdAt: ts,
      updatedAt: ts,
    };
    store.users.push(adminUser);
    store.adminConfig = {
      claimedAdminUid: uid,
      claimedAdminEmail: email,
      claimedDigest: passwordDigest,
      claimedSalt: salt,
    };
    saveDemoStore(store);
    return { token: `demo-token:${uid}`, user: sanitizeUser(adminUser) };
  },

  async adminLogin(identifier: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const store = loadDemoStore();
    const idNorm = normalizeEmail(identifier);
    const phoneNorm = normalizePhone(identifier);
    if (!password) throw new Error('Password is required.');
    const adminUser = store.users.find(
      (u) =>
        u.role === 'admin' &&
        ((!idNorm && u.uid === store.adminConfig.claimedAdminUid) ||
          (idNorm && (u.email === idNorm || u.phone === phoneNorm)))
    );
    if (!adminUser) {
      throw new Error('Invalid admin credentials.');
    }
    const digest = await hashWithSalt(password, adminUser.passwordSalt);
    if (digest !== adminUser.passwordDigest) {
      throw new Error('Invalid admin credentials.');
    }
    return { token: `demo-token:${adminUser.uid}`, user: sanitizeUser(adminUser) };
  },

  getAuthedSnapshot(uid: string) {
    const store = loadDemoStore();
    const current = store.users.find((u) => u.uid === uid);
    if (!current) {
      throw new Error('Authentication required (401)');
    }
    const isAdmin = current.role === 'admin';
    const orders = (isAdmin
      ? store.orders
      : store.orders.filter((o) => o.userId === uid)
    ).sort((a, b) => Date.parse(String(b.createdAt)) - Date.parse(String(a.createdAt)));
    const topups = (isAdmin
      ? store.walletTopups
      : store.walletTopups.filter((w) => w.userId === uid)
    ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const notifications = store.notifications
      .filter((n) => n.userId === uid)
      .sort((a, b) => Date.parse(String(b.createdAt)) - Date.parse(String(a.createdAt)));

    return {
      user: sanitizeUser(current),
      orders,
      topups,
      notifications,
      customers: isAdmin ? store.users.map(sanitizeUser) : [],
    };
  },

  updateProfile(
    uid: string,
    data: { displayName?: string; phone?: string; email?: string; preferredLanguage?: Language }
  ): UserProfile {
    const store = loadDemoStore();
    const user = store.users.find((u) => u.uid === uid);
    if (!user) throw new Error('User not found.');
    if (typeof data.displayName === 'string' && data.displayName.trim()) {
      user.displayName = data.displayName.trim();
    }
    if (typeof data.phone === 'string') {
      user.phone = normalizePhone(data.phone);
    }
    if (typeof data.email === 'string') {
      user.email = normalizeEmail(data.email);
    }
    if (data.preferredLanguage === 'en' || data.preferredLanguage === 'mm') {
      user.preferredLanguage = data.preferredLanguage;
    }
    user.updatedAt = nowIso();
    saveDemoStore(store);
    return sanitizeUser(user);
  },

  placeOrder(
    uid: string,
    input: {
      categoryId: string;
      productId: string;
      playerId: string;
      serverId?: string;
      customerPhone: string;
      senderName?: string;
      senderPhone?: string;
      quantity: number;
      paymentMethodId: string;
      paymentReference?: string;
      paymentNote?: string;
      screenshotUrl?: string;
    }
  ): Order {
    const store = loadDemoStore();
    const customer = store.users.find((u) => u.uid === uid);
    if (!customer) throw new Error('Please sign in first.');
    const cat = store.categories.find((c) => c.id === input.categoryId && c.isActive);
    const prod = store.products.find((p) => p.id === input.productId && p.isVisible);
    const isWalletPay = input.paymentMethodId === 'pm_wallet';
    const pm = isWalletPay
      ? { id: 'pm_wallet', name: 'ZENO Wallet' }
      : store.paymentMethods.find((m) => m.id === input.paymentMethodId && m.isActive);

    if (!cat || !prod || !pm) {
      throw new Error('Invalid game, package, or payment method.');
    }

    const qty = Math.max(1, Math.min(50, Math.floor(Number(input.quantity) || 1)));
    const totalPriceMmk = prod.priceMmk * qty;
    const ts = nowIso();
    const orderId = `ord_${Date.now()}_${randomHex(3)}`;
    const orderCode = `ZN-${Math.floor(100000 + Math.random() * 900000)}`;
    const hasSlipOrRef = Boolean(input.screenshotUrl || (input.paymentReference || '').trim());

    let initialStatus: OrderStatus = 'Pending';
    let paymentVerified = false;
    let initialNote = 'Order created.';

    if (isWalletPay) {
      const balance = Number(customer.walletBalanceMmk || 0);
      if (balance < totalPriceMmk) {
        throw new Error('Insufficient ZENO Wallet balance.');
      }
      customer.walletBalanceMmk = balance - totalPriceMmk;
      customer.updatedAt = ts;
      initialStatus = 'Payment Verified';
      paymentVerified = true;
      initialNote = `Paid ${totalPriceMmk} MMK via ZENO Wallet.`;
    } else if (hasSlipOrRef) {
      initialStatus = 'Payment Submitted';
      initialNote = input.screenshotUrl
        ? 'Payment receipt screenshot submitted.'
        : 'Payment reference submitted.';
    }

    const order: Order = {
      id: orderId,
      orderCode,
      userId: uid,
      customerName: customer.displayName,
      customerEmail: customer.email || '',
      customerPhone: input.customerPhone || customer.phone || '',
      senderName: input.senderName || customer.displayName,
      senderPhone: input.senderPhone || input.customerPhone || customer.phone || '',
      categoryId: cat.id,
      categoryName: cat.name,
      productId: prod.id,
      productName: prod.name,
      productAmountLabel: prod.amountLabel,
      unitPriceMmk: prod.priceMmk,
      quantity: qty,
      totalPriceMmk,
      playerId: input.playerId.trim() || customer.phone || customer.email || customer.displayName,
      serverId: (input.serverId || '').trim(),
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      paymentReference: (input.paymentReference || '').trim(),
      screenshotUrl: input.screenshotUrl || '',
      paymentNote: (input.paymentNote || '').trim(),
      ...(hasSlipOrRef ? { paymentSubmittedAt: ts } : {}),
      paymentVerified,
      ...(paymentVerified ? { paymentVerifiedBy: 'wallet-auto', paymentVerifiedAt: ts } : {}),
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          note: initialNote,
          timestamp: ts,
          updatedBy: uid,
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    };

    store.orders.push(order);
    pushAdminNotification(store, {
      orderId: order.id,
      orderCode: order.orderCode,
      title: `New Order · ${order.orderCode}`,
      titleMm: `အော်ဒါအသစ် · ${order.orderCode}`,
      message: `${customer.displayName} ordered ${prod.name} (${totalPriceMmk} MMK).`,
      messageMm: `${customer.displayName} မှ ${prod.name} (${totalPriceMmk} ကျပ်) မှာယူထားပါသည်။`,
      type: 'order',
    });
    saveDemoStore(store);
    return order;
  },

  submitPaymentReference(
    uid: string,
    orderId: string,
    paymentReference: string,
    paymentNote?: string,
    extra?: { senderName?: string; senderPhone?: string; screenshotUrl?: string }
  ) {
    const store = loadDemoStore();
    const order = store.orders.find((o) => o.id === orderId && o.userId === uid);
    if (!order) throw new Error('Order not found.');
    const ts = nowIso();
    if (paymentReference.trim()) order.paymentReference = paymentReference.trim();
    if (paymentNote?.trim()) order.paymentNote = paymentNote.trim();
    if (extra?.senderName?.trim()) order.senderName = extra.senderName.trim();
    if (extra?.senderPhone?.trim()) order.senderPhone = extra.senderPhone.trim();
    if (extra?.screenshotUrl) order.screenshotUrl = extra.screenshotUrl;
    order.paymentSubmittedAt = ts;
    order.status = 'Payment Submitted';
    order.updatedAt = ts;
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'Payment Submitted',
        note: 'Payment receipt submitted by customer.',
        timestamp: ts,
        updatedBy: uid,
      },
    ];
    saveDemoStore(store);
  },

  cancelCustomerOrder(uid: string, orderId: string) {
    const store = loadDemoStore();
    const order = store.orders.find((o) => o.id === orderId && o.userId === uid);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Pending') {
      throw new Error('Only pending orders can be cancelled.');
    }
    const ts = nowIso();
    order.status = 'Cancelled';
    order.updatedAt = ts;
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'Cancelled',
        note: 'Cancelled by customer.',
        timestamp: ts,
        updatedBy: uid,
      },
    ];
    saveDemoStore(store);
  },

  submitWalletTopup(
    uid: string,
    input: {
      amountMmk: number;
      paymentMethodId: string;
      paymentReference?: string;
      screenshotUrl?: string;
      note?: string;
      senderName?: string;
      senderPhone?: string;
    }
  ) {
    const store = loadDemoStore();
    const customer = store.users.find((u) => u.uid === uid);
    if (!customer) throw new Error('Please sign in first.');
    const pm = store.paymentMethods.find((m) => m.id === input.paymentMethodId && m.isActive);
    if (!pm) throw new Error('Invalid payment method.');
    const amount = Math.round(Number(input.amountMmk || 0));
    if (amount < 500) throw new Error('Minimum top-up amount is 500 MMK.');

    const ts = nowIso();
    const reqItem: WalletTopupRequest = {
      id: `wt_${Date.now()}_${randomHex(3)}`,
      requestCode: `WT-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: uid,
      customerName: customer.displayName,
      customerEmail: customer.email || '',
      customerPhone: customer.phone || input.senderPhone || '',
      senderName: input.senderName || customer.displayName,
      senderPhone: input.senderPhone || customer.phone || '',
      amountMmk: amount,
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      paymentReference: (input.paymentReference || '').trim(),
      screenshotUrl: input.screenshotUrl || '',
      note: (input.note || '').trim(),
      status: 'Pending',
      createdAt: ts,
      updatedAt: ts,
    };
    store.walletTopups.push(reqItem);
    pushAdminNotification(store, {
      title: `Wallet Top-Up · ${reqItem.requestCode}`,
      titleMm: `ပိုက်ဆံအိတ် ငွေဖြည့်တောင်းဆိုမှု · ${reqItem.requestCode}`,
      message: `${customer.displayName} requested +${amount} MMK via ${pm.name}.`,
      messageMm: `${customer.displayName} မှ ${pm.name} ဖြင့် +${amount} ကျပ် တင်ထားပါသည်။`,
      type: 'payment',
    });
    saveDemoStore(store);
  },

  markNotificationRead(uid: string, notifId: string) {
    const store = loadDemoStore();
    const item = store.notifications.find((n) => n.id === notifId && n.userId === uid);
    if (item) {
      item.isRead = true;
      saveDemoStore(store);
    }
  },

  markAllNotificationsRead(uid: string) {
    const store = loadDemoStore();
    for (const n of store.notifications) {
      if (n.userId === uid) n.isRead = true;
    }
    saveDemoStore(store);
  },

  adminVerifyPayment(adminUid: string, orderId: string, adminNote?: string) {
    const store = loadDemoStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found.');
    const ts = nowIso();
    order.paymentVerified = true;
    order.paymentVerifiedBy = adminUid;
    order.paymentVerifiedAt = ts;
    order.status = 'Payment Verified';
    if (adminNote?.trim()) order.adminNote = adminNote.trim();
    order.updatedAt = ts;
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'Payment Verified',
        note: adminNote?.trim() || 'Payment verified by Admin.',
        timestamp: ts,
        updatedBy: adminUid,
      },
    ];
    store.notifications.push({
      id: `notif_${Date.now()}_${randomHex(3)}`,
      userId: order.userId,
      orderId: order.id,
      orderCode: order.orderCode,
      title: `Payment Verified · ${order.orderCode}`,
      titleMm: `ငွေပေးချေမှု အတည်ပြုပြီး · ${order.orderCode}`,
      message: `Your payment for ${order.productName} has been verified.`,
      messageMm: `${order.productName} အတွက် ငွေပေးချေမှုကို အတည်ပြုပြီးပါပြီ။`,
      type: 'payment',
      isRead: false,
      createdAt: ts,
    });
    saveDemoStore(store);
  },

  adminUpdateOrderStatus(adminUid: string, orderId: string, nextStatus: OrderStatus, adminNote?: string) {
    const store = loadDemoStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found.');
    const ts = nowIso();
    order.status = nextStatus;
    if (nextStatus === 'Payment Verified' || nextStatus === 'Processing' || nextStatus === 'Completed') {
      order.paymentVerified = true;
    }
    if (adminNote?.trim()) order.adminNote = adminNote.trim();
    order.updatedAt = ts;
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: nextStatus,
        note: adminNote?.trim() || `Status updated to ${nextStatus}.`,
        timestamp: ts,
        updatedBy: adminUid,
      },
    ];
    store.notifications.push({
      id: `notif_${Date.now()}_${randomHex(3)}`,
      userId: order.userId,
      orderId: order.id,
      orderCode: order.orderCode,
      title: `Order ${nextStatus} · ${order.orderCode}`,
      titleMm: `အော်ဒါ ${order.orderCode} · ${nextStatus}`,
      message: adminNote?.trim() || `${order.productName} status updated to ${nextStatus}.`,
      messageMm: adminNote?.trim() || `${order.productName} အခြေအနေ: ${nextStatus}`,
      type: 'order',
      isRead: false,
      createdAt: ts,
    });
    saveDemoStore(store);
  },

  adminApproveWalletTopup(adminUid: string, topupId: string, adminNote?: string) {
    const store = loadDemoStore();
    const topup = store.walletTopups.find((w) => w.id === topupId);
    if (!topup) throw new Error('Wallet top-up request not found.');
    if (topup.status !== 'Pending') throw new Error(`Already ${topup.status}.`);
    const customer = store.users.find((u) => u.uid === topup.userId);
    if (!customer) throw new Error('Customer account not found.');
    const ts = nowIso();
    customer.walletBalanceMmk = Number(customer.walletBalanceMmk || 0) + topup.amountMmk;
    customer.updatedAt = ts;
    topup.status = 'Approved';
    topup.adminNote = adminNote?.trim() || '';
    topup.verifiedBy = adminUid;
    topup.verifiedAt = ts;
    topup.updatedAt = ts;
    store.notifications.push({
      id: `notif_${Date.now()}_${randomHex(3)}`,
      userId: customer.uid,
      title: `Wallet Credited · +${topup.amountMmk} MMK`,
      titleMm: `ပိုက်ဆံအိတ်ထဲသို့ +${topup.amountMmk} ကျပ် ထည့်သွင်းပြီးပါပြီ`,
      message: `${topup.requestCode} approved. New balance: ${customer.walletBalanceMmk} MMK.`,
      messageMm: `${topup.requestCode} အတည်ပြုပြီးပါပြီ။ လက်ကျန်ငွေ: ${customer.walletBalanceMmk} ကျပ်။`,
      type: 'payment',
      isRead: false,
      createdAt: ts,
    });
    saveDemoStore(store);
  },

  adminRejectWalletTopup(adminUid: string, topupId: string, adminNote?: string) {
    const store = loadDemoStore();
    const topup = store.walletTopups.find((w) => w.id === topupId);
    if (!topup) throw new Error('Wallet top-up request not found.');
    if (topup.status !== 'Pending') throw new Error(`Already ${topup.status}.`);
    const ts = nowIso();
    const note = adminNote?.trim() || 'Payment reference could not be verified.';
    topup.status = 'Rejected';
    topup.adminNote = note;
    topup.verifiedBy = adminUid;
    topup.verifiedAt = ts;
    topup.updatedAt = ts;
    store.notifications.push({
      id: `notif_${Date.now()}_${randomHex(3)}`,
      userId: topup.userId,
      title: `Wallet Top-Up Rejected · ${topup.requestCode}`,
      titleMm: `ငွေဖြည့်တောင်းဆိုမှု ${topup.requestCode} ငြင်းပယ်ခံရသည်`,
      message: note,
      messageMm: note,
      type: 'payment',
      isRead: false,
      createdAt: ts,
    });
    saveDemoStore(store);
  },

  saveCategory(cat: Partial<Category> & { id?: string }) {
    const store = loadDemoStore();
    const ts = nowIso();
    if (cat.id) {
      const idx = store.categories.findIndex((c) => c.id === cat.id);
      if (idx >= 0) {
        store.categories[idx] = { ...store.categories[idx], ...cat, updatedAt: ts };
        saveDemoStore(store);
        return;
      }
    }
    store.categories.push({
      id: cat.id || `cat_${Date.now()}`,
      name: cat.name || 'New Game',
      nameMm: cat.nameMm || cat.name || 'New Game',
      slug: cat.slug || `game-${Date.now()}`,
      description: cat.description || '',
      descriptionMm: cat.descriptionMm || '',
      imageUrl: cat.imageUrl || INITIAL_CATEGORIES[0].imageUrl,
      requiresServerId: Boolean(cat.requiresServerId),
      playerIdLabel: cat.playerIdLabel || 'Player ID',
      playerIdLabelMm: cat.playerIdLabelMm || 'Player ID',
      serverIdLabel: cat.serverIdLabel || '',
      serverIdLabelMm: cat.serverIdLabelMm || '',
      sortOrder: Number(cat.sortOrder ?? store.categories.length + 1),
      isActive: cat.isActive ?? true,
      createdAt: ts,
      updatedAt: ts,
    });
    saveDemoStore(store);
  },

  deleteCategory(id: string) {
    const store = loadDemoStore();
    store.categories = store.categories.filter((c) => c.id !== id);
    saveDemoStore(store);
  },

  saveProduct(prod: Partial<Product> & { id?: string }) {
    const store = loadDemoStore();
    const ts = nowIso();
    const cat = store.categories.find((c) => c.id === prod.categoryId);
    if (prod.id) {
      const idx = store.products.findIndex((p) => p.id === prod.id);
      if (idx >= 0) {
        store.products[idx] = {
          ...store.products[idx],
          ...prod,
          categoryName: cat?.name || store.products[idx].categoryName,
          updatedAt: ts,
        };
        saveDemoStore(store);
        return;
      }
    }
    store.products.push({
      id: prod.id || `prod_${Date.now()}`,
      categoryId: prod.categoryId || store.categories[0]?.id || 'cat_mlbb',
      categoryName: cat?.name || prod.categoryName || 'Game',
      name: prod.name || 'New Package',
      nameMm: prod.nameMm || prod.name || 'New Package',
      packageType: prod.packageType || 'Diamonds',
      amountLabel: prod.amountLabel || prod.name || 'Package',
      priceMmk: Number(prod.priceMmk || 0),
      originalPriceMmk: Number(prod.originalPriceMmk || 0),
      imageUrl: prod.imageUrl || cat?.imageUrl || INITIAL_CATEGORIES[0].imageUrl,
      description: prod.description || '',
      descriptionMm: prod.descriptionMm || '',
      isPopular: Boolean(prod.isPopular),
      isFeatured: Boolean(prod.isFeatured),
      isVisible: prod.isVisible ?? true,
      sortOrder: Number(prod.sortOrder ?? store.products.length + 1),
      createdAt: ts,
      updatedAt: ts,
    });
    saveDemoStore(store);
  },

  toggleProductVisibility(id: string) {
    const store = loadDemoStore();
    const prod = store.products.find((p) => p.id === id);
    if (prod) {
      prod.isVisible = !prod.isVisible;
      prod.updatedAt = nowIso();
      saveDemoStore(store);
    }
  },

  deleteProduct(id: string) {
    const store = loadDemoStore();
    store.products = store.products.filter((p) => p.id !== id);
    saveDemoStore(store);
  },

  saveBanner(banner: Partial<Banner> & { id?: string }) {
    const store = loadDemoStore();
    const ts = nowIso();
    if (banner.id) {
      const idx = store.banners.findIndex((b) => b.id === banner.id);
      if (idx >= 0) {
        store.banners[idx] = { ...store.banners[idx], ...banner, updatedAt: ts };
        saveDemoStore(store);
        return;
      }
    }
    store.banners.push({
      id: banner.id || `banner_${Date.now()}`,
      title: banner.title || 'Announcement',
      titleMm: banner.titleMm || banner.title || 'ကြေညာချက်',
      subtitle: banner.subtitle || '',
      subtitleMm: banner.subtitleMm || '',
      ctaText: banner.ctaText || 'Top Up Now',
      ctaTextMm: banner.ctaTextMm || 'ယခုဝယ်ယူမည်',
      targetCategoryId: banner.targetCategoryId || '',
      imageUrl: banner.imageUrl || INITIAL_BANNERS[0].imageUrl,
      isActive: banner.isActive ?? true,
      sortOrder: Number(banner.sortOrder ?? store.banners.length + 1),
      createdAt: ts,
      updatedAt: ts,
    });
    saveDemoStore(store);
  },

  deleteBanner(id: string) {
    const store = loadDemoStore();
    store.banners = store.banners.filter((b) => b.id !== id);
    saveDemoStore(store);
  },

  savePaymentMethod(pm: PaymentMethod) {
    const store = loadDemoStore();
    const idx = store.paymentMethods.findIndex((item) => item.id === pm.id);
    const updated = { ...pm, updatedAt: nowIso() };
    if (idx >= 0) {
      store.paymentMethods[idx] = updated;
    } else {
      store.paymentMethods.push(updated);
    }
    saveDemoStore(store);
  },

  setUserRole(targetUid: string, role: 'customer' | 'admin') {
    const store = loadDemoStore();
    const target = store.users.find((u) => u.uid === targetUid);
    if (target) {
      target.role = role;
      target.updatedAt = nowIso();
      saveDemoStore(store);
    }
  },

  restoreDefaultCatalog() {
    const store = loadDemoStore();
    const seed = buildSeedState();
    store.categories = seed.categories;
    store.products = seed.products;
    store.banners = seed.banners;
    store.paymentMethods = seed.paymentMethods;
    saveDemoStore(store);
  },
};
