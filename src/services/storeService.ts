import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdminUser,
  OperationType,
} from '../lib/firebase';
import type { User } from 'firebase/auth';
import type {
  Order,
  Product,
  ProductVideo,
  Review,
  StorefrontConfig,
} from '../types';

function toIsoString(value: unknown): string {
  if (typeof value === 'object' && value !== null && value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function sanitizeProductPayload(
  product: Product,
  isCreate: boolean,
  existingCreatedAt?: unknown
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: product.id.slice(0, 128),
    code: product.code.trim().slice(0, 40),
    name: product.name.trim().slice(0, 160),
    category: product.category.trim().slice(0, 80),
    imageUrl: product.imageUrl.trim().slice(0, 1000),
    shortDescription: product.shortDescription.trim().slice(0, 400),
    fullDescription: product.fullDescription.trim().slice(0, 2000),
    sellingPrice: Math.max(0, Math.min(1000000, Number(product.sellingPrice) || 0)),
    originalPrice: Math.max(0, Math.min(1000000, Number(product.originalPrice) || 0)),
    discountPercent: Math.max(0, Math.min(90, Number(product.discountPercent) || 0)),
    stockQuantity: Math.max(
      0,
      Math.min(100000, Math.round(Number(product.stockQuantity) || 0))
    ),
    availability: product.availability,
    isFeatured: Boolean(product.isFeatured),
    isNewArrival: Boolean(product.isNewArrival),
    isBestSeller: Boolean(product.isBestSeller),
    isVisible: Boolean(product.isVisible),
    priceApproved: Boolean(product.priceApproved),
    createdAt: isCreate
      ? serverTimestamp()
      : existingCreatedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (product.videoUrl?.trim()) {
    payload.videoUrl = product.videoUrl.trim().slice(0, 1000);
  }
  if (product.style?.trim()) {
    payload.style = product.style.trim().slice(0, 160);
  }
  if (product.occasions?.trim()) {
    payload.occasions = product.occasions.trim().slice(0, 240);
  }
  if (product.careNote?.trim()) {
    payload.careNote = product.careNote.trim().slice(0, 400);
  }

  return payload;
}

function mapDocToProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id: String(data.id ?? id),
    code: String(data.code ?? ''),
    name: String(data.name ?? ''),
    category: String(data.category ?? 'Bridal Jewellery Sets'),
    imageUrl: String(data.imageUrl ?? ''),
    videoUrl: data.videoUrl ? String(data.videoUrl) : undefined,
    shortDescription: String(data.shortDescription ?? ''),
    fullDescription: String(data.fullDescription ?? ''),
    style: data.style ? String(data.style) : undefined,
    occasions: data.occasions ? String(data.occasions) : undefined,
    careNote: data.careNote ? String(data.careNote) : undefined,
    sellingPrice: Number(data.sellingPrice ?? 0),
    originalPrice: Number(data.originalPrice ?? 0),
    discountPercent: Number(data.discountPercent ?? 0),
    stockQuantity: Number(data.stockQuantity ?? 0),
    availability:
      (data.availability as Product['availability']) || 'in_stock',
    isFeatured: Boolean(data.isFeatured),
    isNewArrival: Boolean(data.isNewArrival),
    isBestSeller: Boolean(data.isBestSeller),
    isVisible: data.isVisible !== false,
    priceApproved: Boolean(data.priceApproved),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchVisibleProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('isVisible', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProductAdmin(product: Product): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const ref = doc(db, 'products', product.id);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      const payload = sanitizeProductPayload(
        product,
        false,
        existingData.createdAt
      );
      await setDoc(ref, payload);
    } else {
      const payload = sanitizeProductPayload(product, true);
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncCatalogueToCloudAdmin(
  products: Product[]
): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const product of products) {
      const ref = doc(db, 'products', product.id);
      batch.set(ref, sanitizeProductPayload(product, true));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStorefrontConfig(): Promise<StorefrontConfig | null> {
  const path = 'storefront/config';
  try {
    const snap = await getDoc(doc(db, 'storefront', 'config'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      announcementText: String(data.announcementText ?? ''),
      heroSlides: Array.isArray(data.heroSlides)
        ? (data.heroSlides as StorefrontConfig['heroSlides'])
        : [],
      promoBanner1: data.promoBanner1 as StorefrontConfig['promoBanner1'],
      promoBanner2: data.promoBanner2 as StorefrontConfig['promoBanner2'],
      discountCodes: Array.isArray(data.discountCodes)
        ? (data.discountCodes as StorefrontConfig['discountCodes'])
        : [],
      contact: data.contact as StorefrontConfig['contact'],
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStorefrontConfigAdmin(
  config: StorefrontConfig
): Promise<void> {
  const path = 'storefront/config';
  try {
    const payload = {
      announcementText: config.announcementText.trim().slice(0, 200),
      heroSlides: config.heroSlides.slice(0, 12),
      promoBanner1: config.promoBanner1,
      promoBanner2: config.promoBanner2,
      discountCodes: config.discountCodes.slice(0, 25),
      contact: config.contact,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'storefront', 'config'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapDocToOrder(id: string, data: Record<string, unknown>): Order {
  const paymentMethod = (data.paymentMethod as Order['paymentMethod']) || 'online';
  const totalAmount = Number(data.totalAmount ?? 0);
  const codAdvancePaid =
    data.codAdvancePaid !== undefined
      ? Number(data.codAdvancePaid)
      : paymentMethod === 'cod' && data.paymentStatus === 'advance_paid'
        ? 100
        : 0;
  const remainingCodAmount =
    data.remainingCodAmount !== undefined
      ? Number(data.remainingCodAmount)
      : paymentMethod === 'cod'
        ? Math.max(0, totalAmount - codAdvancePaid)
        : 0;

  return {
    orderId: String(data.orderId ?? id),
    userId: String(data.userId ?? ''),
    customerName: String(data.customerName ?? ''),
    mobile: String(data.mobile ?? ''),
    email: String(data.email ?? ''),
    houseFlat: String(data.houseFlat ?? ''),
    streetLocality: String(data.streetLocality ?? ''),
    landmark: data.landmark ? String(data.landmark) : undefined,
    city: String(data.city ?? ''),
    state: String(data.state ?? ''),
    pinCode: String(data.pinCode ?? ''),
    deliveryInstructions: data.deliveryInstructions
      ? String(data.deliveryInstructions)
      : undefined,
    items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
    subtotal: Number(data.subtotal ?? 0),
    shippingCharge: Number(data.shippingCharge ?? 100),
    codCharge: Number(data.codCharge ?? 0),
    discountCode: data.discountCode ? String(data.discountCode) : undefined,
    discountAmount: Number(data.discountAmount ?? 0),
    totalAmount,
    codAdvancePaid,
    remainingCodAmount,
    transactionId: data.transactionId ? String(data.transactionId) : undefined,
    idempotencyKey: data.idempotencyKey ? String(data.idempotencyKey) : undefined,
    paymentGateway: data.paymentGateway ? String(data.paymentGateway) : undefined,
    paymentMethod,
    paymentStatus: (data.paymentStatus as Order['paymentStatus']) || 'pending',
    orderStatus: (data.orderStatus as Order['orderStatus']) || 'placed',
    cancellationRequested: Boolean(data.cancellationRequested),
    cancellationReason: data.cancellationReason
      ? String(data.cancellationReason)
      : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function createOrder(
  order: Omit<Order, 'createdAt' | 'updatedAt'>
): Promise<Order> {
  const path = `orders/${order.orderId}`;
  try {
    // Strictly enforce max 1 piece per product on every order item
    const sanitizedItems = order.items.slice(0, 30).map((item) => ({
      ...item,
      quantity: 1,
    }));
    const shippingCharge = 100;
    const codCharge = 0;
    const totalAmount = Math.max(100, Number(order.totalAmount) || 100);
    const codAdvancePaid = order.paymentMethod === 'cod' ? 100 : 0;
    const remainingCodAmount =
      order.paymentMethod === 'cod'
        ? Math.max(0, totalAmount - codAdvancePaid)
        : 0;
    const paymentStatus: Order['paymentStatus'] =
      order.paymentMethod === 'cod' ? 'advance_paid' : 'paid';

    const payload: Record<string, unknown> = {
      orderId: order.orderId.slice(0, 128),
      userId: order.userId.slice(0, 128),
      customerName: order.customerName.trim().slice(0, 120),
      mobile: order.mobile.trim().slice(0, 20),
      email: order.email.trim().slice(0, 160),
      houseFlat: order.houseFlat.trim().slice(0, 160),
      streetLocality: order.streetLocality.trim().slice(0, 200),
      city: order.city.trim().slice(0, 100),
      state: order.state.trim().slice(0, 100),
      pinCode: order.pinCode.trim().slice(0, 6),
      items: sanitizedItems,
      subtotal: Math.max(0, Number(order.subtotal) || 0),
      shippingCharge,
      codCharge,
      discountAmount: Math.max(0, Number(order.discountAmount) || 0),
      totalAmount,
      codAdvancePaid,
      remainingCodAmount,
      paymentMethod: order.paymentMethod,
      paymentStatus,
      orderStatus: 'placed',
      cancellationRequested: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (order.landmark?.trim()) {
      payload.landmark = order.landmark.trim().slice(0, 160);
    }
    if (order.deliveryInstructions?.trim()) {
      payload.deliveryInstructions = order.deliveryInstructions
        .trim()
        .slice(0, 400);
    }
    if (order.discountCode?.trim()) {
      payload.discountCode = order.discountCode.trim().slice(0, 40);
    }
    if (order.transactionId?.trim()) {
      payload.transactionId = order.transactionId.trim().slice(0, 120);
    }
    if (order.idempotencyKey?.trim()) {
      payload.idempotencyKey = order.idempotencyKey.trim().slice(0, 120);
    }
    if (order.paymentGateway?.trim()) {
      payload.paymentGateway = order.paymentGateway.trim().slice(0, 60);
    }

    await setDoc(doc(db, 'orders', order.orderId), payload);
    return {
      ...order,
      items: sanitizedItems,
      shippingCharge,
      codCharge,
      codAdvancePaid,
      remainingCodAmount,
      totalAmount,
      paymentStatus,
      orderStatus: 'placed',
      cancellationRequested: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(userId: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToOrder(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapDocToOrder(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: Partial<Pick<Order, 'orderStatus' | 'paymentStatus'>>
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestOrderCancellation(
  orderId: string,
  reason: string
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      cancellationRequested: true,
      cancellationReason: reason.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToReview(id: string, data: Record<string, unknown>): Review {
  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? ''),
    productId: data.productId ? String(data.productId) : undefined,
    productName: data.productName ? String(data.productName) : undefined,
    customerName: String(data.customerName ?? ''),
    city: data.city ? String(data.city) : undefined,
    rating: Number(data.rating ?? 5),
    comment: String(data.comment ?? ''),
    verifiedPurchase: Boolean(data.verifiedPurchase),
    approved: Boolean(data.approved),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchApprovedReviews(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('approved', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToReview(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToReview(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitReview(
  review: Omit<Review, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: review.id.slice(0, 128),
      userId: review.userId.slice(0, 128),
      customerName: review.customerName.trim().slice(0, 80),
      rating: Math.max(1, Math.min(5, Math.round(Number(review.rating) || 5))),
      comment: review.comment.trim().slice(0, 1000),
      verifiedPurchase: Boolean(review.verifiedPurchase),
      approved: Boolean(review.approved),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (review.productId?.trim()) {
      payload.productId = review.productId.trim().slice(0, 128);
    }
    if (review.productName?.trim()) {
      payload.productName = review.productName.trim().slice(0, 160);
    }
    if (review.city?.trim()) {
      payload.city = review.city.trim().slice(0, 80);
    }
    await setDoc(doc(db, 'reviews', review.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReviewAdmin(review: Review): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    await updateDoc(doc(db, 'reviews', review.id), {
      approved: Boolean(review.approved),
      verifiedPurchase: Boolean(review.verifiedPurchase),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewAdmin(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserWishlist(userId: string): Promise<string[]> {
  const path = `users/${userId}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'private', 'profile'));
    if (!snap.exists()) return [];
    const data = snap.data() as Record<string, unknown>;
    return Array.isArray(data.wishlistIds)
      ? data.wishlistIds.filter((x): x is string => typeof x === 'string')
      : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserWishlist(
  userId: string,
  wishlistIds: string[]
): Promise<void> {
  const path = `users/${userId}/private/profile`;
  try {
    await setDoc(doc(db, 'users', userId, 'private', 'profile'), {
      userId,
      wishlistIds: wishlistIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkAdminStatus(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdminUser(user)) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getAuthBearerHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Administrator sign-in is required.');
  }
  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

function sanitizeVideoPayload(
  video: ProductVideo,
  isCreate: boolean,
  existingUploadedAt?: unknown
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: video.id.slice(0, 128),
    originalFilename: video.originalFilename.trim().slice(0, 240),
    videoUrl: video.videoUrl.trim().slice(0, 1000),
    posterUrl: (video.posterUrl || '').trim().slice(0, 1000),
    fileHash: video.fileHash.trim().slice(0, 128),
    format: (video.format || 'mp4').trim().slice(0, 40),
    width: Math.max(0, Math.min(8192, Math.round(Number(video.width) || 0))),
    height: Math.max(0, Math.min(8192, Math.round(Number(video.height) || 0))),
    aspectRatio: (video.aspectRatio || '9:16').trim().slice(0, 20),
    duration: Math.max(0, Math.min(600, Number(video.duration) || 0)),
    productId: video.productId ? video.productId.trim().slice(0, 128) : null,
    approvalStatus: video.approvalStatus,
    bottomCropPercent: Math.max(
      0,
      Math.min(20, Math.round(Number(video.bottomCropPercent) || 0))
    ),
    subjectFocusY: Math.max(
      0,
      Math.min(100, Math.round(Number(video.subjectFocusY) || 46))
    ),
    ownerAuthorizedCrop: Boolean(video.ownerAuthorizedCrop),
    hasEmbeddedAttribution: Boolean(video.hasEmbeddedAttribution),
    isHeroSelected: Boolean(video.isHeroSelected),
    heroOrder: Math.max(
      0,
      Math.min(10, Math.round(Number(video.heroOrder) || 0))
    ),
    displayOrder: Math.max(
      0,
      Math.min(100, Math.round(Number(video.displayOrder) || 1))
    ),
    uploadedAt: isCreate
      ? serverTimestamp()
      : existingUploadedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (video.croppedVideoUrl?.trim()) {
    payload.croppedVideoUrl = video.croppedVideoUrl.trim().slice(0, 1000);
  }
  const validRatios = new Set(['1:1', '4:5', '3:4', '9:16', '16:9']);
  if (video.displayAspectRatio && validRatios.has(video.displayAspectRatio)) {
    payload.displayAspectRatio = video.displayAspectRatio;
  }
  if (video.aiSuggestedProductId !== undefined) {
    payload.aiSuggestedProductId = video.aiSuggestedProductId
      ? video.aiSuggestedProductId.trim().slice(0, 128)
      : null;
  }
  if (typeof video.aiConfidence === 'number') {
    payload.aiConfidence = Math.max(0, Math.min(1, video.aiConfidence));
  }
  if (video.aiDetectedFeatures?.trim()) {
    payload.aiDetectedFeatures = video.aiDetectedFeatures.trim().slice(0, 1000);
  }
  if (Array.isArray(video.aiCandidates) && video.aiCandidates.length > 0) {
    payload.aiCandidates = video.aiCandidates.slice(0, 5);
  }
  if (
    video.aiRecommendedAspectRatio &&
    validRatios.has(video.aiRecommendedAspectRatio)
  ) {
    payload.aiRecommendedAspectRatio = video.aiRecommendedAspectRatio;
  }
  if (video.aiMovementSummary?.trim()) {
    payload.aiMovementSummary = video.aiMovementSummary.trim().slice(0, 500);
  }
  if (video.aiProtectedDetails?.trim()) {
    payload.aiProtectedDetails = video.aiProtectedDetails.trim().slice(0, 500);
  }
  if (video.aiCompositionNotes?.trim()) {
    payload.aiCompositionNotes = video.aiCompositionNotes.trim().slice(0, 500);
  }
  if (typeof video.autoCropFeasible === 'boolean') {
    payload.autoCropFeasible = video.autoCropFeasible;
  }
  if (typeof video.subjectFocusX === 'number') {
    payload.subjectFocusX = Math.max(
      0,
      Math.min(100, Math.round(video.subjectFocusX))
    );
  }
  if (typeof video.cropZoom === 'number') {
    payload.cropZoom = Math.max(
      1,
      Math.min(2.5, Math.round(video.cropZoom * 100) / 100)
    );
  }
  if (video.studioSlot !== undefined) {
    payload.studioSlot =
      typeof video.studioSlot === 'number' &&
      video.studioSlot >= 1 &&
      video.studioSlot <= 6
        ? Math.round(video.studioSlot)
        : null;
  }

  return payload;
}

function mapDocToVideo(
  id: string,
  data: Record<string, unknown>
): ProductVideo {
  const validRatios = new Set(['1:1', '4:5', '3:4', '9:16', '16:9']);
  const displayAspectRatio =
    typeof data.displayAspectRatio === 'string' &&
    validRatios.has(data.displayAspectRatio)
      ? (data.displayAspectRatio as ProductVideo['displayAspectRatio'])
      : undefined;
  const aiRecommendedAspectRatio =
    typeof data.aiRecommendedAspectRatio === 'string' &&
    validRatios.has(data.aiRecommendedAspectRatio)
      ? (data.aiRecommendedAspectRatio as ProductVideo['aiRecommendedAspectRatio'])
      : undefined;

  return {
    id: String(data.id ?? id),
    originalFilename: String(data.originalFilename ?? ''),
    videoUrl: String(data.videoUrl ?? ''),
    croppedVideoUrl: data.croppedVideoUrl
      ? String(data.croppedVideoUrl)
      : undefined,
    posterUrl: String(data.posterUrl ?? ''),
    fileHash: String(data.fileHash ?? ''),
    format: String(data.format ?? 'mp4'),
    width: Number(data.width ?? 576),
    height: Number(data.height ?? 1024),
    aspectRatio: String(data.aspectRatio ?? '9:16'),
    displayAspectRatio,
    duration: Number(data.duration ?? 0),
    productId:
      typeof data.productId === 'string' && data.productId
        ? data.productId
        : null,
    aiSuggestedProductId:
      typeof data.aiSuggestedProductId === 'string' && data.aiSuggestedProductId
        ? data.aiSuggestedProductId
        : null,
    aiConfidence:
      typeof data.aiConfidence === 'number' ? data.aiConfidence : undefined,
    aiDetectedFeatures: data.aiDetectedFeatures
      ? String(data.aiDetectedFeatures)
      : undefined,
    aiCandidates: Array.isArray(data.aiCandidates)
      ? (data.aiCandidates as ProductVideo['aiCandidates'])
      : undefined,
    aiRecommendedAspectRatio,
    aiMovementSummary: data.aiMovementSummary
      ? String(data.aiMovementSummary)
      : undefined,
    aiProtectedDetails: data.aiProtectedDetails
      ? String(data.aiProtectedDetails)
      : undefined,
    aiCompositionNotes: data.aiCompositionNotes
      ? String(data.aiCompositionNotes)
      : undefined,
    autoCropFeasible:
      typeof data.autoCropFeasible === 'boolean'
        ? data.autoCropFeasible
        : undefined,
    approvalStatus:
      (data.approvalStatus as ProductVideo['approvalStatus']) ||
      'pending_match',
    bottomCropPercent: Number(data.bottomCropPercent ?? 0),
    subjectFocusX:
      typeof data.subjectFocusX === 'number' ? data.subjectFocusX : 50,
    subjectFocusY: Number(data.subjectFocusY ?? 46),
    cropZoom: typeof data.cropZoom === 'number' ? data.cropZoom : 1,
    studioSlot:
      typeof data.studioSlot === 'number' &&
      data.studioSlot >= 1 &&
      data.studioSlot <= 6
        ? data.studioSlot
        : null,
    ownerAuthorizedCrop: Boolean(data.ownerAuthorizedCrop),
    hasEmbeddedAttribution: Boolean(data.hasEmbeddedAttribution),
    isHeroSelected: Boolean(data.isHeroSelected),
    heroOrder: Number(data.heroOrder ?? 0),
    displayOrder: Number(data.displayOrder ?? 1),
    uploadedAt: toIsoString(data.uploadedAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchApprovedVideos(): Promise<ProductVideo[]> {
  const path = 'productVideos';
  try {
    const q = query(
      collection(db, path),
      where('approvalStatus', '==', 'approved'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToVideo(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllVideosAdmin(): Promise<ProductVideo[]> {
  const path = 'productVideos';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToVideo(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.heroOrder || 99) - (b.heroOrder || 99));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVideoAdmin(video: ProductVideo): Promise<void> {
  const path = `productVideos/${video.id}`;
  try {
    const ref = doc(db, 'productVideos', video.id);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      const payload = sanitizeVideoPayload(
        video,
        false,
        existingData.uploadedAt
      );
      await setDoc(ref, payload);
    } else {
      const payload = sanitizeVideoPayload(video, true);
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVideoAdmin(videoId: string): Promise<void> {
  const path = `productVideos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'productVideos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncVideosToCloudAdmin(
  videos: ProductVideo[]
): Promise<void> {
  const path = 'productVideos';
  try {
    const batch = writeBatch(db);
    for (const v of videos) {
      const ref = doc(db, 'productVideos', v.id);
      batch.set(ref, sanitizeVideoPayload(v, true));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
