export type Language = 'en' | 'mm';

export type AppTab = 'home' | 'game' | 'vpn' | 'topup' | 'orders' | 'messages' | 'profile' | 'admin';

export type OrderStatus =
  | 'Pending'
  | 'Payment Submitted'
  | 'Payment Verified'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

export interface OrderTimelineEntry {
  status: OrderStatus;
  note: string;
  timestamp: string;
  updatedBy: string;
}

export interface Category {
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Banner {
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentMethod {
  id: string;
  code: 'KPAY' | 'WAVEPAY' | 'AYAPAY';
  name: string;
  nameMm: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  instructionsMm: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: 'customer' | 'admin';
  preferredLanguage: Language;
  walletBalanceMmk?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WalletTopupStatus = 'Pending' | 'Approved' | 'Rejected';

export interface WalletTopupRequest {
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
  status: WalletTopupStatus;
  adminNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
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
  paymentSubmittedAt?: unknown;
  paymentVerified: boolean;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: unknown;
  status: OrderStatus;
  adminNote?: string;
  statusHistory: OrderTimelineEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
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
  createdAt?: unknown;
}

export interface TopBuyerEntry {
  rank: number;
  displayName: string;
  orderCount: number;
  totalSpentMmk: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
