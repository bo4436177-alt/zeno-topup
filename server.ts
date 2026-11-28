import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
} from './src/data/defaultCatalogData.ts';

type OrderStatus =
  | 'Pending'
  | 'Payment Submitted'
  | 'Payment Verified'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

interface StoredUser {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  preferredLanguage: 'en' | 'mm';
  walletBalanceMmk: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredWalletTopup {
  id: string;
  requestCode: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  senderName?: string;
  senderPhone?: string;
  amountMmk: number;
  paymentMethodId: string;
  paymentMethodName: string;
  paymentReference: string;
  screenshotUrl?: string;
  note?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  adminNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredCategory {
  id: string;
  name: string;
  nameMm: string;
  slug: string;
  description?: string;
  descriptionMm?: string;
  imageUrl: string;
  requiresServerId: boolean;
  playerIdLabel?: string;
  playerIdLabelMm?: string;
  serverIdLabel?: string;
  serverIdLabelMm?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface StoredProduct {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  nameMm: string;
  packageType: string;
  amountLabel: string;
  priceMmk: number;
  originalPriceMmk?: number;
  imageUrl?: string;
  description?: string;
  descriptionMm?: string;
  isPopular: boolean;
  isFeatured: boolean;
  isVisible: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredBanner {
  id: string;
  title: string;
  titleMm: string;
  subtitle?: string;
  subtitleMm?: string;
  ctaText?: string;
  ctaTextMm?: string;
  targetCategoryId?: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredPaymentMethod {
  id: string;
  code: 'KPAY' | 'WAVEPAY' | 'AYAPAY';
  name: string;
  nameMm: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  instructionsMm: string;
  isActive: boolean;
  updatedAt: string;
}

interface StoredOrder {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  senderName?: string;
  senderPhone?: string;
  categoryId: string;
  categoryName: string;
  productId: string;
  productName: string;
  productAmountLabel: string;
  unitPriceMmk: number;
  quantity: number;
  totalPriceMmk: number;
  playerId: string;
  serverId?: string;
  paymentMethodId: string;
  paymentMethodName: string;
  paymentReference?: string;
  screenshotUrl?: string;
  paymentNote?: string;
  paymentSubmittedAt?: string;
  paymentVerified: boolean;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: string;
  status: OrderStatus;
  adminNote?: string;
  statusHistory: { status: OrderStatus; note: string; timestamp: string; updatedBy: string }[];
  createdAt: string;
  updatedAt: string;
}

interface StoredNotification {
  id: string;
  userId: string;
  orderId?: string;
  orderCode?: string;
  title: string;
  titleMm: string;
  message: string;
  messageMm: string;
  type: 'order' | 'payment' | 'promo';
  isRead: boolean;
  createdAt: string;
}

interface StoreDatabase {
  users: StoredUser[];
  categories: StoredCategory[];
  products: StoredProduct[];
  banners: StoredBanner[];
  paymentMethods: StoredPaymentMethod[];
  orders: StoredOrder[];
  walletTopups: StoredWalletTopup[];
  notifications: StoredNotification[];
  adminConfig: {
    claimedAdminUid?: string;
    claimedAdminEmail?: string;
    claimedPasswordHash?: string;
    sessionSecret?: string;
  };
}

interface AuthPayload {
  uid: string;
  role: 'customer' | 'admin';
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: AuthPayload;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'zeno_store.json');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function buildDefaultSeedData(): Omit<
  StoreDatabase,
  'users' | 'orders' | 'walletTopups' | 'notifications' | 'adminConfig'
> {
  const now = new Date().toISOString();
  return {
    categories: INITIAL_CATEGORIES.map((c) => ({ ...c, createdAt: now, updatedAt: now })),
    products: INITIAL_PRODUCTS.map((p) => ({ ...p, createdAt: now, updatedAt: now })),
    banners: INITIAL_BANNERS.map((b) => ({ ...b, createdAt: now, updatedAt: now })),
    paymentMethods: INITIAL_PAYMENT_METHODS.map((pm) => ({ ...pm, updatedAt: now })),
  };
}

function loadStore(): StoreDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = buildDefaultSeedData();
    const initialDb: StoreDatabase = {
      users: [],
      orders: [],
      walletTopups: [],
      notifications: [],
      adminConfig: {},
      ...seed,
    };
    saveStoreSync(initialDb);
    return initialDb;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as StoreDatabase;
  let changed = false;
  if (!Array.isArray(parsed.walletTopups)) {
    parsed.walletTopups = [];
    changed = true;
  }
  if (!parsed.adminConfig || typeof parsed.adminConfig !== 'object') {
    parsed.adminConfig = {};
    changed = true;
  }
  if (parsed.adminConfig.sessionSecret) {
    delete parsed.adminConfig.sessionSecret;
    changed = true;
  }
  if (!parsed.categories || parsed.categories.length === 0) {
    const seed = buildDefaultSeedData();
    parsed.categories = seed.categories;
    parsed.products = parsed.products?.length ? parsed.products : seed.products;
    parsed.banners = parsed.banners?.length ? parsed.banners : seed.banners;
    parsed.paymentMethods = parsed.paymentMethods?.length ? parsed.paymentMethods : seed.paymentMethods;
    changed = true;
  }
  if (changed) {
    saveStoreSync(parsed);
  }
  return parsed;
}

function loadOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const secretPath = path.join(DATA_DIR, '.session_secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf-8').trim();
      if (existing) return existing;
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

function saveStoreSync(dbData: StoreDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

let dbState: StoreDatabase = loadStore();
const SESSION_SECRET = loadOrCreateSessionSecret();

function commitDb(): void {
  saveStoreSync(dbState);
}

function notifyAdmins(input: {
  title: string;
  titleMm: string;
  message: string;
  messageMm: string;
  type: 'order' | 'payment' | 'promo';
  orderId?: string;
  orderCode?: string;
}): void {
  const now = new Date().toISOString();
  const recipientIds = new Set<string>();
  for (const u of dbState.users) {
    if (u.role === 'admin') {
      recipientIds.add(u.uid);
    }
  }
  if (dbState.adminConfig?.claimedAdminUid) {
    recipientIds.add(dbState.adminConfig.claimedAdminUid);
  }
  if ((process.env.ADMIN_PASSCODE || '').trim().length > 0) {
    recipientIds.add('env-admin');
  }
  for (const uid of recipientIds) {
    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: uid,
      ...(input.orderId ? { orderId: input.orderId } : {}),
      ...(input.orderCode ? { orderCode: input.orderCode } : {}),
      title: input.title,
      titleMm: input.titleMm,
      message: input.message,
      messageMm: input.messageMm,
      type: input.type,
      isRead: false,
      createdAt: now,
    });
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(payload: AuthPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as AuthPayload;
    if (!parsed.uid || !parsed.role || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser) {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    preferredLanguage: u.preferredLanguage,
    walletBalanceMmk: u.walletBalanceMmk ?? 0,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `ZN-${y}${m}${d}-${suffix}`;
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const parsed = verifyToken(token);
    if (parsed) {
      const dbUser = dbState.users.find((u) => u.uid === parsed.uid);
      if (dbUser) {
        req.auth = { uid: dbUser.uid, role: dbUser.role, exp: parsed.exp };
      } else if (parsed.uid === 'env-admin' && parsed.role === 'admin') {
        req.auth = parsed;
      }
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  optionalAuth(req, res, () => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }
    next();
  });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Admin privileges required.' });
      return;
    }
    next();
  });
}

function normalizeIdentifier(val: unknown): string {
  return typeof val === 'string' ? val.trim().toLowerCase() : '';
}

const VALID_STATUSES: OrderStatus[] = [
  'Pending',
  'Payment Submitted',
  'Payment Verified',
  'Processing',
  'Completed',
  'Cancelled',
];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/top-buyers', (_req, res) => {
    const totals = new Map<string, { displayName: string; orderCount: number; totalSpentMmk: number }>();
    for (const ord of dbState.orders) {
      if (ord.status === 'Cancelled' || (!ord.paymentVerified && ord.status !== 'Completed')) continue;
      const key = ord.userId || ord.customerName;
      const existing = totals.get(key) || {
        displayName: ord.customerName || 'Player',
        orderCount: 0,
        totalSpentMmk: 0,
      };
      existing.orderCount += 1;
      existing.totalSpentMmk += ord.totalPriceMmk || 0;
      totals.set(key, existing);
    }
    const topBuyers = Array.from(totals.values())
      .sort((a, b) => b.totalSpentMmk - a.totalSpentMmk)
      .slice(0, 10)
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }));
    res.json({ topBuyers });
  });

  // Public & Admin Catalog
  app.get('/api/catalog', optionalAuth, (req: AuthedRequest, res) => {
    const isAdmin = req.auth?.role === 'admin';
    const categories = dbState.categories
      .filter((c) => isAdmin || c.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const products = dbState.products
      .filter((p) => isAdmin || p.isVisible)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const banners = dbState.banners
      .filter((b) => isAdmin || b.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const paymentMethods = dbState.paymentMethods.filter((pm) => isAdmin || pm.isActive);

    res.json({ categories, products, banners, paymentMethods });
  });

  // Customer Sign Up (Email or Phone + Password)
  app.post('/api/auth/signup', (req, res) => {
    const { displayName, email, phone, password, preferredLanguage } = req.body || {};
    const nameStr = typeof displayName === 'string' ? displayName.trim().slice(0, 100) : '';
    const emailStr = normalizeIdentifier(email).slice(0, 160);
    const phoneStr = typeof phone === 'string' ? phone.trim().slice(0, 30) : '';
    const passStr = typeof password === 'string' ? password : '';

    if (nameStr.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (!emailStr && phoneStr.length < 6) {
      res.status(400).json({ error: 'Please provide a valid email address or phone number.' });
      return;
    }
    if (passStr.length < 6 || passStr.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const duplicate = dbState.users.find(
      (u) => (emailStr && u.email === emailStr) || (phoneStr && u.phone === phoneStr)
    );
    if (duplicate) {
      res.status(409).json({ error: 'An account with this email or phone number already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const uid = `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const newUser: StoredUser = {
      uid,
      displayName: nameStr,
      email: emailStr,
      phone: phoneStr,
      passwordHash: hashPassword(passStr),
      role: 'customer',
      preferredLanguage: preferredLanguage === 'mm' ? 'mm' : 'en',
      walletBalanceMmk: 0,
      createdAt: now,
      updatedAt: now,
    };

    dbState.users.push(newUser);
    commitDb();

    const token = signToken({ uid: newUser.uid, role: newUser.role, exp: Date.now() + TOKEN_TTL_MS });
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  // Customer / Promoted Admin Login (Email or Phone + Password)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body || {};
    const idNorm = normalizeIdentifier(identifier);
    const idRaw = typeof identifier === 'string' ? identifier.trim() : '';
    const passStr = typeof password === 'string' ? password : '';

    if (!idNorm || !passStr) {
      res.status(400).json({ error: 'Email/phone and password are required.' });
      return;
    }

    const found = dbState.users.find(
      (u) => (u.email && u.email === idNorm) || (u.phone && u.phone === idRaw)
    );
    if (!found || !verifyPassword(passStr, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email/phone or password.' });
      return;
    }

    const token = signToken({ uid: found.uid, role: found.role, exp: Date.now() + TOKEN_TTL_MS });
    res.json({ token, user: sanitizeUser(found) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth!.uid === 'env-admin') {
      res.json({
        user: {
          uid: 'env-admin',
          displayName: 'Store Administrator',
          email: 'admin@zenotopup.local',
          phone: '',
          role: 'admin',
          preferredLanguage: 'en',
        },
      });
      return;
    }
    const found = dbState.users.find((u) => u.uid === req.auth!.uid);
    if (!found) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(found) });
  });

  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth!.uid === 'env-admin') {
      res.status(400).json({ error: 'Environment admin profile is managed by server config.' });
      return;
    }
    const found = dbState.users.find((u) => u.uid === req.auth!.uid);
    if (!found) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { displayName, phone, email, preferredLanguage } = req.body || {};
    if (typeof displayName === 'string' && displayName.trim().length >= 2) {
      found.displayName = displayName.trim().slice(0, 100);
    }
    if (typeof phone === 'string') {
      found.phone = phone.trim().slice(0, 30);
    }
    if (typeof email === 'string' && email.trim()) {
      const nextEmail = normalizeIdentifier(email).slice(0, 160);
      const conflict = dbState.users.find((u) => u.uid !== found.uid && u.email === nextEmail);
      if (conflict) {
        res.status(409).json({ error: 'Email is already used by another account.' });
        return;
      }
      found.email = nextEmail;
    }
    if (preferredLanguage === 'en' || preferredLanguage === 'mm') {
      found.preferredLanguage = preferredLanguage;
    }
    found.updatedAt = new Date().toISOString();
    commitDb();
    res.json({ user: sanitizeUser(found) });
  });

  // Admin Status & First-Run Claim / Passcode Login
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const envPasscodeSet = envPasscode.length > 0;
    const adminClaimed = Boolean(dbState.adminConfig?.claimedPasswordHash);
    res.json({
      adminClaimed,
      envPasscodeSet,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(403).json({ error: 'Admin passcode is already configured via environment secrets.' });
      return;
    }
    if (dbState.adminConfig?.claimedPasswordHash) {
      res.status(403).json({ error: 'Admin account has already been claimed.' });
      return;
    }

    const { displayName, email, password } = req.body || {};
    const nameStr = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 100) : 'Zeno Admin';
    const emailStr = normalizeIdentifier(email).slice(0, 160) || 'admin@zenotopup.local';
    const passStr = typeof password === 'string' ? password : '';
    if (passStr.length < 6 || passStr.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
      return;
    }

    const now = new Date().toISOString();
    const uid = `adm_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const passHash = hashPassword(passStr);

    const existingUser = dbState.users.find((u) => u.email === emailStr);
    if (existingUser) {
      existingUser.role = 'admin';
      existingUser.passwordHash = passHash;
      existingUser.updatedAt = now;
      dbState.adminConfig = {
        claimedAdminUid: existingUser.uid,
        claimedAdminEmail: existingUser.email,
        claimedPasswordHash: passHash,
      };
      commitDb();
      const token = signToken({ uid: existingUser.uid, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
      res.status(201).json({ token, user: sanitizeUser(existingUser) });
      return;
    }

    const adminUser: StoredUser = {
      uid,
      displayName: nameStr,
      email: emailStr,
      phone: '',
      passwordHash: passHash,
      role: 'admin',
      preferredLanguage: 'en',
      walletBalanceMmk: 0,
      createdAt: now,
      updatedAt: now,
    };
    dbState.users.push(adminUser);
    dbState.adminConfig = {
      claimedAdminUid: uid,
      claimedAdminEmail: emailStr,
      claimedPasswordHash: passHash,
    };
    commitDb();

    const token = signToken({ uid, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
    res.status(201).json({ token, user: sanitizeUser(adminUser) });
  });

  app.post('/api/admin/login', (req, res) => {
    const { identifier, password } = req.body || {};
    const passStr = typeof password === 'string' ? password : '';
    const idNorm = normalizeIdentifier(identifier);

    if (!passStr) {
      res.status(400).json({ error: 'Password / passcode is required.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      const a = Buffer.from(passStr);
      const b = Buffer.from(envPasscode);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const token = signToken({ uid: 'env-admin', role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
        res.json({
          token,
          user: {
            uid: 'env-admin',
            displayName: 'Store Administrator',
            email: 'admin@zenotopup.local',
            phone: '',
            role: 'admin',
            preferredLanguage: 'en',
          },
        });
        return;
      }
    }

    // Also allow any admin user account in DB to sign in with identifier + password
    const adminUser = dbState.users.find(
      (u) =>
        u.role === 'admin' &&
        ((!idNorm && u.uid === dbState.adminConfig.claimedAdminUid) ||
          (idNorm && (u.email === idNorm || u.phone === idNorm)))
    );

    if (adminUser && verifyPassword(passStr, adminUser.passwordHash)) {
      const token = signToken({ uid: adminUser.uid, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
      res.json({ token, user: sanitizeUser(adminUser) });
      return;
    }

    if (
      dbState.adminConfig?.claimedPasswordHash &&
      verifyPassword(passStr, dbState.adminConfig.claimedPasswordHash) &&
      (!idNorm || idNorm === dbState.adminConfig.claimedAdminEmail)
    ) {
      const uid = dbState.adminConfig.claimedAdminUid || 'claimed-admin';
      const userObj = dbState.users.find((u) => u.uid === uid);
      const token = signToken({ uid, role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
      res.json({
        token,
        user: userObj
          ? sanitizeUser(userObj)
          : {
              uid,
              displayName: 'Store Administrator',
              email: dbState.adminConfig.claimedAdminEmail || 'admin@zenotopup.local',
              phone: '',
              role: 'admin',
              preferredLanguage: 'en',
            },
      });
      return;
    }

    res.status(401).json({ error: 'Invalid admin credentials.' });
  });

  // Orders (Scoped to customer or all for Admin)
  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const isAdmin = req.auth!.role === 'admin';
    const list = isAdmin
      ? dbState.orders
      : dbState.orders.filter((o) => o.userId === req.auth!.uid);
    const sorted = [...list].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    res.json({ orders: sorted });
  });

  app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const {
      categoryId,
      productId,
      playerId,
      serverId,
      customerPhone,
      senderName,
      senderPhone,
      quantity,
      paymentMethodId,
      paymentReference,
      paymentNote,
      screenshotUrl,
    } = req.body || {};

    const cat = dbState.categories.find((c) => c.id === categoryId && c.isActive);
    const prod = dbState.products.find((p) => p.id === productId && p.isVisible);
    const isWalletPay = paymentMethodId === 'pm_wallet';
    const pm = isWalletPay
      ? { id: 'pm_wallet', name: 'ZENO Wallet' }
      : dbState.paymentMethods.find((m) => m.id === paymentMethodId && m.isActive);

    if (!cat || !prod || !pm) {
      res.status(400).json({ error: 'Invalid game, package, or payment method.' });
      return;
    }

    const customer = dbState.users.find((u) => u.uid === req.auth!.uid);
    const rawPlayerStr = typeof playerId === 'string' ? playerId.trim().slice(0, 80) : '';
    const serverStr = typeof serverId === 'string' ? serverId.trim().slice(0, 40) : '';
    const rawPhone = typeof customerPhone === 'string' ? customerPhone.trim().slice(0, 30) : '';
    const rawSenderPhone = typeof senderPhone === 'string' ? senderPhone.trim().slice(0, 30) : '';
    const rawSenderName = typeof senderName === 'string' ? senderName.trim().slice(0, 100) : '';
    const shotStr =
      typeof screenshotUrl === 'string' &&
      screenshotUrl.startsWith('data:image/') &&
      screenshotUrl.length <= 1200000
        ? screenshotUrl
        : '';
    const isStreamlinedVpn = cat.id === 'cat_vpn' && Boolean(shotStr);
    const playerStr =
      rawPlayerStr ||
      (isStreamlinedVpn
        ? customer?.phone || customer?.email || customer?.displayName || 'VPN Order'
        : '');
    const phoneStr =
      rawSenderPhone ||
      rawPhone ||
      customer?.phone ||
      (isWalletPay || isStreamlinedVpn ? customer?.email || customer?.displayName || 'KPay Receipt' : '');
    const senderNameStr = rawSenderName || customer?.displayName || 'Customer';
    const qty = Number(quantity);

    if (!playerStr) {
      res.status(400).json({ error: 'Player ID is required.' });
      return;
    }
    if (cat.requiresServerId && !serverStr) {
      res.status(400).json({ error: 'Server / Zone ID is required for this game.' });
      return;
    }
    if (!isWalletPay && !isStreamlinedVpn && phoneStr.length < 6) {
      res.status(400).json({ error: 'Valid phone number is required.' });
      return;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      res.status(400).json({ error: 'Quantity must be between 1 and 50.' });
      return;
    }

    const refStr = typeof paymentReference === 'string' ? paymentReference.trim().slice(0, 120) : '';
    const noteStr = typeof paymentNote === 'string' ? paymentNote.trim().slice(0, 300) : '';
    if (!isWalletPay && refStr.length > 0 && refStr.length < 3) {
      res.status(400).json({ error: 'Payment reference must be at least 3 characters.' });
      return;
    }

    const unitPriceMmk = prod.priceMmk;
    const totalPriceMmk = unitPriceMmk * qty;

    if (isWalletPay) {
      const currentBal = customer?.walletBalanceMmk ?? 0;
      if (!customer || currentBal < totalPriceMmk) {
        res.status(400).json({ error: 'Insufficient wallet balance. Please top up your wallet first.' });
        return;
      }
      customer.walletBalanceMmk = currentBal - totalPriceMmk;
    }

    const hasRef = !isWalletPay && (refStr.length >= 3 || Boolean(shotStr));
    const status: OrderStatus = isWalletPay
      ? 'Payment Verified'
      : hasRef
      ? 'Payment Submitted'
      : 'Pending';
    const now = new Date().toISOString();
    const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const orderCode = generateOrderCode();
    const finalRef = refStr || (shotStr ? `SLIP-${orderCode}` : '');

    if (customer && !customer.phone && rawPhone && rawPhone.length >= 6) {
      customer.phone = rawPhone;
      customer.updatedAt = now;
    }

    const newOrder: StoredOrder = {
      id: orderId,
      orderCode,
      userId: req.auth!.uid,
      customerName: customer?.displayName || 'Customer',
      customerEmail: customer?.email || '',
      customerPhone: phoneStr,
      senderName: senderNameStr,
      senderPhone: phoneStr,
      categoryId: cat.id,
      categoryName: cat.name,
      productId: prod.id,
      productName: prod.name,
      productAmountLabel: prod.amountLabel,
      unitPriceMmk,
      quantity: qty,
      totalPriceMmk,
      playerId: playerStr,
      ...(serverStr ? { serverId: serverStr } : {}),
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      ...(hasRef ? { paymentReference: finalRef, paymentSubmittedAt: now } : {}),
      ...(shotStr ? { screenshotUrl: shotStr, paymentSubmittedAt: now } : {}),
      ...(isWalletPay ? { paymentReference: `WALLET-${orderCode}`, paymentVerifiedAt: now, paymentVerifiedBy: 'wallet' } : {}),
      ...(noteStr ? { paymentNote: noteStr } : {}),
      paymentVerified: isWalletPay,
      status,
      statusHistory: [
        {
          status,
          note: isWalletPay
            ? `Paid ${totalPriceMmk} MMK using verified ZENO Wallet balance. Queued for delivery.`
            : hasRef
            ? `Order created with payment receipt ${finalRef} (awaiting manual admin verification).`
            : 'Order created. Waiting for customer payment transfer and reference submission.',
          timestamp: now,
          updatedBy: req.auth!.uid,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    dbState.orders.push(newOrder);
    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: req.auth!.uid,
      orderId: newOrder.id,
      orderCode: newOrder.orderCode,
      title: `Order ${newOrder.orderCode} Placed`,
      titleMm: `အော်ဒါ ${newOrder.orderCode} တင်ပြီးပါပြီ`,
      message: isWalletPay
        ? `Paid via ZENO Wallet (${totalPriceMmk} MMK). Delivery is queued.`
        : hasRef
        ? `Your payment reference (${refStr}) has been submitted for manual verification.`
        : `Complete your ${pm.name} transfer and submit your transaction reference to proceed.`,
      messageMm: isWalletPay
        ? `ZENO Wallet မှ ${totalPriceMmk} ကျပ် ဖြင့် ငွေပေးချေပြီးပါပြီ။`
        : hasRef
        ? `သင့်ငွေလွှဲပြေစာ (${refStr}) ကို Admin မှ ကိုယ်တိုင်စစ်ဆေးပေးပါမည်။`
        : `${pm.name} ဖြင့် ငွေလွှဲပြီး ငွေလွှဲပြေစာနံပါတ် တင်ပေးပါ။`,
      type: 'order',
      isRead: false,
      createdAt: now,
    });

    notifyAdmins({
      title: `New Order · ${newOrder.orderCode}`,
      titleMm: `အော်ဒါအသစ် · ${newOrder.orderCode}`,
      message: `${senderNameStr} (${phoneStr}) ordered ${prod.name} × ${qty} (${totalPriceMmk} MMK) via ${pm.name}.`,
      messageMm: `${senderNameStr} (${phoneStr}) မှ ${prod.name} × ${qty} (${totalPriceMmk} ကျပ်) အော်ဒါတင်ထားပါသည်။`,
      type: 'order',
      orderId: newOrder.id,
      orderCode: newOrder.orderCode,
    });

    commitDb();
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id/payment', requireAuth, (req: AuthedRequest, res) => {
    const order = dbState.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.userId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (['Completed', 'Cancelled', 'Payment Verified', 'Processing'].includes(order.status)) {
      res.status(400).json({ error: 'Payment reference can no longer be edited for this order.' });
      return;
    }

    const { paymentReference, paymentNote, senderName, senderPhone, screenshotUrl } = req.body || {};
    const refStr = typeof paymentReference === 'string' ? paymentReference.trim().slice(0, 120) : '';
    const noteStr = typeof paymentNote === 'string' ? paymentNote.trim().slice(0, 300) : '';
    const senderNameStr = typeof senderName === 'string' ? senderName.trim().slice(0, 100) : '';
    const senderPhoneStr = typeof senderPhone === 'string' ? senderPhone.trim().slice(0, 30) : '';
    const shotStr =
      typeof screenshotUrl === 'string' &&
      screenshotUrl.startsWith('data:image/') &&
      screenshotUrl.length <= 1200000
        ? screenshotUrl
        : '';

    if (refStr.length < 3 && !shotStr && !order.screenshotUrl) {
      res.status(400).json({ error: 'Please enter a payment reference (min 3 chars) or attach a receipt slip.' });
      return;
    }

    const now = new Date().toISOString();
    const finalRef = refStr || order.paymentReference || `SLIP-${order.orderCode}`;
    order.paymentReference = finalRef;
    if (noteStr) order.paymentNote = noteStr;
    if (senderNameStr) order.senderName = senderNameStr;
    if (senderPhoneStr) {
      order.senderPhone = senderPhoneStr;
      order.customerPhone = senderPhoneStr;
    }
    if (shotStr) order.screenshotUrl = shotStr;
    order.paymentSubmittedAt = now;
    order.status = 'Payment Submitted';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Payment Submitted',
      note: `Payment receipt submitted: ${finalRef}${senderNameStr ? ` (${senderNameStr})` : ''}. Pending manual admin verification.`,
      timestamp: now,
      updatedBy: req.auth!.uid,
    });

    notifyAdmins({
      title: `Payment Submitted · ${order.orderCode}`,
      titleMm: `ငွေလွှဲပြေစာ တင်ပြီး · ${order.orderCode}`,
      message: `${order.senderName || order.customerName} submitted payment receipt (${finalRef}) for ${order.productName}.`,
      messageMm: `${order.senderName || order.customerName} မှ ${order.orderCode} အတွက် ငွေလွှဲပြေစာ (${finalRef}) တင်ထားပါသည်။`,
      type: 'payment',
      orderId: order.id,
      orderCode: order.orderCode,
    });

    commitDb();
    res.json({ order });
  });

  app.patch('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const order = dbState.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.userId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (order.status !== 'Pending') {
      res.status(400).json({ error: 'Only Pending orders can be cancelled by the customer.' });
      return;
    }

    const now = new Date().toISOString();
    order.status = 'Cancelled';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Cancelled',
      note: 'Cancelled by customer before payment verification.',
      timestamp: now,
      updatedBy: req.auth!.uid,
    });

    commitDb();
    res.json({ order });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const list = dbState.notifications
      .filter((n) => n.userId === req.auth!.uid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.json({ notifications: list });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const notif = dbState.notifications.find((n) => n.id === req.params.id);
    if (!notif || notif.userId !== req.auth!.uid) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.isRead = true;
    commitDb();
    res.json({ notification: notif });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    dbState.notifications.forEach((n) => {
      if (n.userId === req.auth!.uid) {
        n.isRead = true;
      }
    });
    commitDb();
    res.json({ ok: true });
  });

  // Admin: Orders Verification & Status Management
  app.post('/api/admin/orders/:id/verify-payment', requireAdmin, (req: AuthedRequest, res) => {
    const order = dbState.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const now = new Date().toISOString();
    const noteText =
      typeof req.body?.adminNote === 'string' && req.body.adminNote.trim()
        ? req.body.adminNote.trim().slice(0, 300)
        : 'Payment manually verified by Admin.';

    order.paymentVerified = true;
    order.paymentVerifiedBy = req.auth!.uid;
    order.paymentVerifiedAt = now;
    order.status = 'Payment Verified';
    order.adminNote = noteText;
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'Payment Verified',
      note: noteText,
      timestamp: now,
      updatedBy: req.auth!.uid,
    });

    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: order.userId,
      orderId: order.id,
      orderCode: order.orderCode,
      title: `Payment Verified · ${order.orderCode}`,
      titleMm: `ငွေလွှဲ အတည်ပြုပြီး · ${order.orderCode}`,
      message: `Admin verified your payment for ${order.productName}. Your top-up is queued next.`,
      messageMm: `${order.productName} အတွက် ငွေလွှဲကို Admin မှ အတည်ပြုပြီးပါပြီ။`,
      type: 'payment',
      isRead: false,
      createdAt: now,
    });

    commitDb();
    res.json({ order });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req: AuthedRequest, res) => {
    const order = dbState.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const nextStatus = req.body?.status as OrderStatus;
    if (!VALID_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const now = new Date().toISOString();
    const noteText =
      typeof req.body?.adminNote === 'string' && req.body.adminNote.trim()
        ? req.body.adminNote.trim().slice(0, 300)
        : `Order status updated to ${nextStatus}.`;

    order.status = nextStatus;
    order.adminNote = noteText;
    order.updatedAt = now;
    if (nextStatus === 'Payment Verified' && !order.paymentVerified) {
      order.paymentVerified = true;
      order.paymentVerifiedBy = req.auth!.uid;
      order.paymentVerifiedAt = now;
    }
    order.statusHistory.push({
      status: nextStatus,
      note: noteText,
      timestamp: now,
      updatedBy: req.auth!.uid,
    });

    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: order.userId,
      orderId: order.id,
      orderCode: order.orderCode,
      title: `Order ${order.orderCode}: ${nextStatus}`,
      titleMm: `အော်ဒါ ${order.orderCode} အခြေအနေ: ${nextStatus}`,
      message: noteText,
      messageMm: noteText,
      type: 'order',
      isRead: false,
      createdAt: now,
    });

    commitDb();
    res.json({ order });
  });

  // Admin: Products CRUD
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body || {};
    const cat = dbState.categories.find((c) => c.id === body.categoryId) || dbState.categories[0];
    if (!cat) {
      res.status(400).json({ error: 'Category is required.' });
      return;
    }
    const now = new Date().toISOString();
    const id = typeof body.id === 'string' && body.id ? body.id : `prod_${Date.now()}`;
    const product: StoredProduct = {
      id,
      categoryId: cat.id,
      categoryName: cat.name,
      name: String(body.name || '').trim().slice(0, 120),
      nameMm: String(body.nameMm || body.name || '').trim().slice(0, 180),
      packageType: String(body.packageType || 'Standard').trim().slice(0, 60),
      amountLabel: String(body.amountLabel || body.name || '').trim().slice(0, 80),
      priceMmk: Math.max(100, Number(body.priceMmk || 1000)),
      originalPriceMmk: Number(body.originalPriceMmk || 0),
      imageUrl: String(body.imageUrl || cat.imageUrl || '').slice(0, 200000),
      description: String(body.description || '').slice(0, 500),
      descriptionMm: String(body.descriptionMm || '').slice(0, 600),
      isPopular: Boolean(body.isPopular),
      isFeatured: Boolean(body.isFeatured),
      isVisible: body.isVisible !== false,
      sortOrder: Number(body.sortOrder ?? dbState.products.length + 1),
      createdAt: now,
      updatedAt: now,
    };

    const existingIdx = dbState.products.findIndex((p) => p.id === id);
    if (existingIdx >= 0) {
      product.createdAt = dbState.products[existingIdx].createdAt;
      dbState.products[existingIdx] = product;
    } else {
      dbState.products.push(product);
    }
    commitDb();
    res.json({ product });
  });

  app.patch('/api/admin/products/:id/visibility', requireAdmin, (req, res) => {
    const prod = dbState.products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    prod.isVisible = !prod.isVisible;
    prod.updatedAt = new Date().toISOString();
    commitDb();
    res.json({ product: prod });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    dbState.products = dbState.products.filter((p) => p.id !== req.params.id);
    commitDb();
    res.json({ ok: true });
  });

  // Admin: Categories CRUD
  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const body = req.body || {};
    const now = new Date().toISOString();
    const id = typeof body.id === 'string' && body.id ? body.id : `cat_${Date.now()}`;
    const slug =
      String(body.slug || body.name || 'game')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 64) || 'game';
    const category: StoredCategory = {
      id,
      name: String(body.name || '').trim().slice(0, 100),
      nameMm: String(body.nameMm || body.name || '').trim().slice(0, 150),
      slug,
      description: String(body.description || '').slice(0, 500),
      descriptionMm: String(body.descriptionMm || '').slice(0, 600),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      requiresServerId: Boolean(body.requiresServerId),
      playerIdLabel: String(body.playerIdLabel || 'Player ID').slice(0, 60),
      playerIdLabelMm: String(body.playerIdLabelMm || 'Player ID').slice(0, 100),
      serverIdLabel: String(body.serverIdLabel || '').slice(0, 60),
      serverIdLabelMm: String(body.serverIdLabelMm || '').slice(0, 100),
      sortOrder: Number(body.sortOrder ?? dbState.categories.length + 1),
      isActive: body.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };

    const idx = dbState.categories.findIndex((c) => c.id === id);
    if (idx >= 0) {
      category.createdAt = dbState.categories[idx].createdAt;
      dbState.categories[idx] = category;
    } else {
      dbState.categories.push(category);
    }
    commitDb();
    res.json({ category });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    dbState.categories = dbState.categories.filter((c) => c.id !== req.params.id);
    commitDb();
    res.json({ ok: true });
  });

  // Admin: Banners CRUD
  app.post('/api/admin/banners', requireAdmin, (req, res) => {
    const body = req.body || {};
    const now = new Date().toISOString();
    const id = typeof body.id === 'string' && body.id ? body.id : `banner_${Date.now()}`;
    const banner: StoredBanner = {
      id,
      title: String(body.title || '').trim().slice(0, 120),
      titleMm: String(body.titleMm || body.title || '').trim().slice(0, 180),
      subtitle: String(body.subtitle || '').slice(0, 240),
      subtitleMm: String(body.subtitleMm || '').slice(0, 320),
      ctaText: String(body.ctaText || 'Top Up Now').slice(0, 40),
      ctaTextMm: String(body.ctaTextMm || 'ယခုဝယ်ယူမည်').slice(0, 60),
      targetCategoryId: String(body.targetCategoryId || '').slice(0, 128),
      imageUrl: String(body.imageUrl || '').slice(0, 200000),
      isActive: body.isActive !== false,
      sortOrder: Number(body.sortOrder ?? dbState.banners.length + 1),
      createdAt: now,
      updatedAt: now,
    };

    const idx = dbState.banners.findIndex((b) => b.id === id);
    if (idx >= 0) {
      banner.createdAt = dbState.banners[idx].createdAt;
      dbState.banners[idx] = banner;
    } else {
      dbState.banners.push(banner);
    }
    commitDb();
    res.json({ banner });
  });

  app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
    dbState.banners = dbState.banners.filter((b) => b.id !== req.params.id);
    commitDb();
    res.json({ ok: true });
  });

  // Admin: Payment Methods
  app.put('/api/admin/payment-methods/:id', requireAdmin, (req, res) => {
    const pm = dbState.paymentMethods.find((m) => m.id === req.params.id);
    if (!pm) {
      res.status(404).json({ error: 'Payment method not found.' });
      return;
    }
    const body = req.body || {};
    pm.accountName = String(body.accountName || pm.accountName).trim().slice(0, 100);
    pm.accountNumber = String(body.accountNumber || pm.accountNumber).trim().slice(0, 40);
    pm.instructions = String(body.instructions ?? pm.instructions).trim().slice(0, 500);
    pm.instructionsMm = String(body.instructionsMm ?? pm.instructionsMm).trim().slice(0, 600);
    pm.isActive = body.isActive !== false;
    pm.updatedAt = new Date().toISOString();
    commitDb();
    res.json({ paymentMethod: pm });
  });

  // Admin: Customers & Role Management
  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    res.json({ customers: dbState.users.map(sanitizeUser) });
  });

  app.patch('/api/admin/customers/:uid/role', requireAdmin, (req: AuthedRequest, res) => {
    if (req.params.uid === req.auth!.uid) {
      res.status(400).json({ error: 'You cannot modify your own role.' });
      return;
    }
    const target = dbState.users.find((u) => u.uid === req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const nextRole = req.body?.role === 'admin' ? 'admin' : 'customer';
    target.role = nextRole;
    target.updatedAt = new Date().toISOString();
    commitDb();
    res.json({ user: sanitizeUser(target) });
  });

  // Admin: Restore Default Catalog
  app.post('/api/admin/seed', requireAdmin, (_req, res) => {
    const seed = buildDefaultSeedData();
    dbState.categories = seed.categories;
    dbState.products = seed.products;
    dbState.banners = seed.banners;
    dbState.paymentMethods = seed.paymentMethods;
    commitDb();
    res.json({ ok: true });
  });

  // Wallet Top-Up Requests (Customer submit + Admin manual verify & credit)
  app.get('/api/wallet/topups', requireAuth, (req: AuthedRequest, res) => {
    const isAdmin = req.auth!.role === 'admin';
    const list = isAdmin
      ? dbState.walletTopups
      : dbState.walletTopups.filter((w) => w.userId === req.auth!.uid);
    const sorted = [...list].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    res.json({ topups: sorted });
  });

  app.post('/api/wallet/topup', requireAuth, (req: AuthedRequest, res) => {
    const {
      amountMmk,
      paymentMethodId,
      paymentReference,
      screenshotUrl,
      note,
      senderName,
      senderPhone,
    } = req.body || {};
    const amount = Number(amountMmk);
    const pm = dbState.paymentMethods.find((m) => m.id === paymentMethodId && m.isActive);
    const refStr = typeof paymentReference === 'string' ? paymentReference.trim().slice(0, 120) : '';
    const shotStr =
      typeof screenshotUrl === 'string' &&
      screenshotUrl.startsWith('data:image/') &&
      screenshotUrl.length <= 1200000
        ? screenshotUrl
        : '';
    const noteStr = typeof note === 'string' ? note.trim().slice(0, 300) : '';
    const senderNameStr = typeof senderName === 'string' ? senderName.trim().slice(0, 100) : '';
    const senderPhoneStr = typeof senderPhone === 'string' ? senderPhone.trim().slice(0, 30) : '';

    if (!Number.isFinite(amount) || amount < 1000 || amount > 10000000) {
      res.status(400).json({ error: 'Top-up amount must be between 1,000 and 10,000,000 MMK.' });
      return;
    }
    if (!pm) {
      res.status(400).json({ error: 'Please select a valid payment method.' });
      return;
    }
    if (refStr.length < 3 && !shotStr) {
      res.status(400).json({
        error: 'Please upload a payment screenshot or enter a Transaction ID (min 3 chars).',
      });
      return;
    }

    let customer = dbState.users.find((u) => u.uid === req.auth!.uid);
    if (!customer && req.auth!.role === 'admin') {
      const nowInit = new Date().toISOString();
      customer = {
        uid: req.auth!.uid,
        displayName: senderNameStr || 'Store Administrator',
        email: dbState.adminConfig?.claimedAdminEmail || 'admin@zenotopup.local',
        phone: senderPhoneStr,
        passwordHash: '',
        role: 'admin',
        preferredLanguage: 'en',
        walletBalanceMmk: 0,
        createdAt: nowInit,
        updatedAt: nowInit,
      };
      dbState.users.push(customer);
    }
    if (!customer) {
      res.status(400).json({ error: 'Customer account not found.' });
      return;
    }

    const finalSenderName = senderNameStr || customer.displayName;
    const finalSenderPhone = senderPhoneStr || customer.phone || '';
    if (finalSenderPhone.length < 6) {
      res.status(400).json({ error: 'Please enter a valid sender phone number (min 6 digits).' });
      return;
    }

    const now = new Date().toISOString();
    const id = `top_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const requestCode = `WT-${crypto.randomInt(100000, 999999)}`;
    const finalRef = refStr || (shotStr ? `SLIP-${requestCode}` : '');

    if (!customer.phone && finalSenderPhone.length >= 6) {
      customer.phone = finalSenderPhone;
      customer.updatedAt = now;
    }

    const topup: StoredWalletTopup = {
      id,
      requestCode,
      userId: customer.uid,
      customerName: customer.displayName,
      customerEmail: customer.email || '',
      customerPhone: finalSenderPhone,
      senderName: finalSenderName,
      senderPhone: finalSenderPhone,
      amountMmk: Math.round(amount),
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      paymentReference: finalRef,
      ...(shotStr ? { screenshotUrl: shotStr } : {}),
      ...(noteStr ? { note: noteStr } : {}),
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
    };

    dbState.walletTopups.push(topup);
    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: customer.uid,
      title: `Wallet Top-Up ${requestCode} Submitted`,
      titleMm: `ငွေဖြည့်တောင်းဆိုမှု ${requestCode} တင်ပြီးပါပြီ`,
      message: `Your ${Math.round(amount)} MMK top-up (${finalRef}, Sender: ${finalSenderName}) is awaiting manual Admin verification.`,
      messageMm: `${Math.round(amount)} ကျပ် ငွေဖြည့်မှု (${finalRef} · ပို့သူ: ${finalSenderName}) ကို Admin မှ စစ်ဆေးပြီးမှ ထည့်သွင်းပေးပါမည်။`,
      type: 'payment',
      isRead: false,
      createdAt: now,
    });

    notifyAdmins({
      title: `New Wallet Top-Up · ${requestCode}`,
      titleMm: `ငွေဖြည့်အော်ဒါအသစ် · ${requestCode}`,
      message: `${finalSenderName} (${finalSenderPhone}) requested +${Math.round(amount)} MMK via ${pm.name} (${finalRef}).`,
      messageMm: `${finalSenderName} (${finalSenderPhone}) မှ ${pm.name} ဖြင့် +${Math.round(amount)} ကျပ် ငွေဖြည့်တောင်းဆိုထားပါသည်။`,
      type: 'payment',
    });

    commitDb();
    res.status(201).json({ topup });
  });

  app.post('/api/admin/wallet/topups/:id/approve', requireAdmin, (req: AuthedRequest, res) => {
    const topup = dbState.walletTopups.find((w) => w.id === req.params.id);
    if (!topup) {
      res.status(404).json({ error: 'Wallet top-up request not found.' });
      return;
    }
    if (topup.status !== 'Pending') {
      res.status(400).json({ error: `Top-up request is already ${topup.status}.` });
      return;
    }

    const customer = dbState.users.find((u) => u.uid === topup.userId);
    if (!customer) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }

    const now = new Date().toISOString();
    const adminNote =
      typeof req.body?.adminNote === 'string' && req.body.adminNote.trim()
        ? req.body.adminNote.trim().slice(0, 300)
        : 'Payment verified and wallet balance credited.';

    customer.walletBalanceMmk = (customer.walletBalanceMmk ?? 0) + topup.amountMmk;
    customer.updatedAt = now;

    topup.status = 'Approved';
    topup.adminNote = adminNote;
    topup.verifiedBy = req.auth!.uid;
    topup.verifiedAt = now;
    topup.updatedAt = now;

    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: customer.uid,
      title: `Wallet Credited · +${topup.amountMmk} MMK`,
      titleMm: `ပိုက်ဆံအိတ်ထဲသို့ +${topup.amountMmk} ကျပ် ထည့်သွင်းပြီးပါပြီ`,
      message: `${topup.requestCode} approved. New balance: ${customer.walletBalanceMmk} MMK.`,
      messageMm: `${topup.requestCode} အတည်ပြုပြီးပါပြီ။ လက်ကျန်ငွေ: ${customer.walletBalanceMmk} ကျပ်။`,
      type: 'payment',
      isRead: false,
      createdAt: now,
    });

    commitDb();
    res.json({ topup, walletBalanceMmk: customer.walletBalanceMmk });
  });

  app.post('/api/admin/wallet/topups/:id/reject', requireAdmin, (req: AuthedRequest, res) => {
    const topup = dbState.walletTopups.find((w) => w.id === req.params.id);
    if (!topup) {
      res.status(404).json({ error: 'Wallet top-up request not found.' });
      return;
    }
    if (topup.status !== 'Pending') {
      res.status(400).json({ error: `Top-up request is already ${topup.status}.` });
      return;
    }

    const now = new Date().toISOString();
    const adminNote =
      typeof req.body?.adminNote === 'string' && req.body.adminNote.trim()
        ? req.body.adminNote.trim().slice(0, 300)
        : 'Payment reference could not be verified.';

    topup.status = 'Rejected';
    topup.adminNote = adminNote;
    topup.verifiedBy = req.auth!.uid;
    topup.verifiedAt = now;
    topup.updatedAt = now;

    dbState.notifications.push({
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: topup.userId,
      title: `Wallet Top-Up Rejected · ${topup.requestCode}`,
      titleMm: `ငွေဖြည့်တောင်းဆိုမှု ${topup.requestCode} ငြင်းပယ်ခံရသည်`,
      message: adminNote,
      messageMm: adminNote,
      type: 'payment',
      isRead: false,
      createdAt: now,
    });

    commitDb();
    res.json({ topup });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use('/zeno-topup', express.static(distPath));
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZENO TOPUP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
