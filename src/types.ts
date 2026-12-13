export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type PaymentMethod = 'online';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  imageUrl: string;
  videoUrl?: string;
  shortDescription: string;
  fullDescription: string;
  style?: string;
  occasions?: string;
  careNote?: string;
  sellingPrice: number;
  originalPrice: number;
  discountPercent: number;
  stockQuantity: number;
  availability: AvailabilityStatus;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isVisible: boolean;
  priceApproved: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  code: string;
  name: string;
  category: string;
  imageUrl: string;
  sellingPrice: number;
  quantity: number;
}

export interface Order {
  orderId: string;
  userId: string;
  customerName: string;
  mobile: string;
  email: string;
  houseFlat: string;
  streetLocality: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  deliveryInstructions?: string;
  items: CartItem[];
  subtotal: number;
  shippingCharge: number;
  codCharge: number;
  discountCode?: string;
  discountAmount: number;
  totalAmount: number;
  codAdvancePaid?: number;
  remainingCodAmount?: number;
  transactionId?: string;
  idempotencyKey?: string;
  paymentGateway?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  cancellationRequested: boolean;
  cancellationReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Review {
  id: string;
  userId: string;
  productId?: string;
  productName?: string;
  customerName: string;
  city?: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  approved: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type VideoApprovalStatus =
  | 'approved'
  | 'pending_match'
  | 'rejected'
  | 'duplicate_flagged';

export type VideoDisplayAspectRatio = '1:1' | '4:5' | '3:4' | '9:16' | '16:9';

export interface VideoCandidateMatch {
  productId: string;
  confidence: number;
  reason: string;
}

export interface ProductVideo {
  id: string;
  originalFilename: string;
  videoUrl: string;
  croppedVideoUrl?: string;
  posterUrl: string;
  fileHash: string;
  format: string;
  width: number;
  height: number;
  aspectRatio: string;
  displayAspectRatio?: VideoDisplayAspectRatio;
  duration: number;
  productId: string | null;
  aiSuggestedProductId?: string | null;
  aiConfidence?: number;
  aiDetectedFeatures?: string;
  aiCandidates?: VideoCandidateMatch[];
  aiRecommendedAspectRatio?: VideoDisplayAspectRatio;
  aiMovementSummary?: string;
  aiProtectedDetails?: string;
  aiCompositionNotes?: string;
  autoCropFeasible?: boolean;
  approvalStatus: VideoApprovalStatus;
  bottomCropPercent: number;
  subjectFocusX?: number;
  subjectFocusY: number;
  cropZoom?: number;
  studioSlot?: number | null;
  ownerAuthorizedCrop: boolean;
  hasEmbeddedAttribution: boolean;
  isHeroSelected: boolean;
  heroOrder: number;
  displayOrder: number;
  uploadedAt?: string;
  updatedAt?: string;
}

export interface HeroSlide {
  id: string;
  mediaType: 'video' | 'image';
  imageUrl: string;
  posterWebpUrl?: string;
  videoUrl?: string;
  lowBandwidthVideoUrl?: string;
  sourceVideoUrl?: string;
  videoWebmUrl?: string;
  videoId?: string;
  subjectFocusY?: number;
  bottomCropPercent?: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  destination: string;
}

export interface PromoBannerConfig {
  eyebrow: string;
  headline: string;
  supportingText: string;
  code?: string;
  ctaLabel: string;
  destination: string;
}

export interface DiscountCode {
  code: string;
  discountPercent: number;
  active: boolean;
  description: string;
}

export interface ContactConfig {
  email: string;
  whatsapp: string;
  phone: string;
  address: string;
  instagramHandle: string;
  instagramUrl: string;
}

export interface StorefrontConfig {
  announcementText: string;
  heroSlides: HeroSlide[];
  promoBanner1: PromoBannerConfig;
  promoBanner2: PromoBannerConfig;
  discountCodes: DiscountCode[];
  contact: ContactConfig;
  updatedAt?: string;
}

export type InfoPageKey =
  | 'about'
  | 'karigar'
  | 'royal-collection'
  | 'heritage'
  | 'contact'
  | 'whatsapp-ordering'
  | 'shipping'
  | 'faq'
  | 'privacy'
  | 'terms'
  | 'returns';

export type CollectionFilter =
  | 'all'
  | 'featured'
  | 'new-arrivals'
  | 'best-sellers'
  | string;

export type AppView =
  | { type: 'home' }
  | {
      type: 'collection';
      filter: CollectionFilter;
      title: string;
      subtitle?: string;
    }
  | { type: 'search'; query: string }
  | { type: 'wishlist' }
  | { type: 'product'; productId: string }
  | { type: 'cart' }
  | { type: 'checkout'; buyNowItem?: CartItem }
  | { type: 'order-confirmation'; order: Order }
  | { type: 'account'; tab?: 'profile' | 'orders' | 'track' }
  | { type: 'info'; page: InfoPageKey }
  | { type: 'admin' };
