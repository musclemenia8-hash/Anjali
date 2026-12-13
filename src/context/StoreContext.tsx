import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase';
import { INITIAL_PRODUCTS, toOptimizedImageUrl } from '../data/catalogue';
import { INITIAL_VIDEOS } from '../data/initialVideos';
import { DEFAULT_STOREFRONT_CONFIG } from '../data/storefrontConfig';
import {
  checkAdminStatus,
  fetchApprovedReviews,
  fetchApprovedVideos,
  fetchStorefrontConfig,
  fetchUserWishlist,
  fetchVisibleProducts,
  saveUserWishlist,
} from '../services/storeService';
import type {
  AppView,
  CartItem,
  InfoPageKey,
  Product,
  ProductVideo,
  Review,
  StorefrontConfig,
} from '../types';

const CART_STORAGE_KEY = 'anjali_jewels_cart_v1';
const WISHLIST_STORAGE_KEY = 'anjali_jewels_wishlist_v1';

interface ToastState {
  id: number;
  text: string;
}

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signIn: () => Promise<User | null>;
  signOut: () => Promise<void>;
  products: Product[];
  cloudCatalogueSynced: boolean;
  productVideos: ProductVideo[];
  getApprovedVideosForProduct: (productId: string) => ProductVideo[];
  config: StorefrontConfig;
  reviews: Review[];
  refreshProducts: () => Promise<void>;
  refreshVideos: () => Promise<void>;
  refreshConfig: () => Promise<void>;
  refreshReviews: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  wishlist: string[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => void;
  view: AppView;
  navigate: (next: AppView) => void;
  navigateByDestination: (destination: string) => void;
  toast: ToastState | null;
  showToast: (text: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const normalized: CartItem[] = [];
    for (const item of parsed) {
      if (!item || typeof item.productId !== 'string' || seen.has(item.productId)) {
        continue;
      }
      seen.add(item.productId);
      const live = INITIAL_PRODUCTS.find((p) => p.id === item.productId);
      normalized.push({
        ...item,
        name: live ? live.name : item.name,
        category: live ? live.category : item.category,
        imageUrl: live ? live.imageUrl : toOptimizedImageUrl(String(item.imageUrl || '')),
        sellingPrice: live ? live.sellingPrice : Number(item.sellingPrice || 0),
        quantity: 1, // Strict maximum 1 piece per product
      });
    }
    return normalized;
  } catch {
    return [];
  }
}

function readStoredWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cloudCatalogueSynced, setCloudCatalogueSynced] = useState(false);
  const [productVideos, setProductVideos] = useState<ProductVideo[]>(() =>
    INITIAL_VIDEOS.filter((v) => v.approvalStatus === 'approved')
  );
  const [config, setConfig] = useState<StorefrontConfig>(
    DEFAULT_STOREFRONT_CONFIG
  );
  const [reviews, setReviews] = useState<Review[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredCart());
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStoredWishlist()
  );
  const [view, setView] = useState<AppView>({ type: 'home' });
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((text: string) => {
    const id = Date.now();
    setToast({ id, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3200);
  }, []);

  const refreshProducts = useCallback(async () => {
    const verifiedById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
    try {
      const cloudProducts = await fetchVisibleProducts();
      if (cloudProducts.length > 0) {
        const normalizeCopy = (text?: string) =>
          typeof text === 'string'
            ? text
                .replace(/\bPana[mn]\b/g, 'Panna')
                .replace(/\bartificial\s*(?:&|and)\s*/gi, '')
            : text;
        const normalizeCategory = (productId: string, rawCategory: string): string => {
          if (productId === 'aj-025-panan-chandrika') return 'Statement Jewellery';
          if (productId === 'aj-023-the-devika-set') return 'Heavy Temple Jewellery';
          if (productId === 'aj-031-mayura-rani-necklace-set') return 'Heavy Temple Jewellery';
          if (productId === 'aj-032-neelam-noor-necklace-set') return 'Heavy Temple Jewellery';
          if (
            rawCategory === 'Heavy Bridal Necklaces' ||
            rawCategory === 'Bridal Necklaces' ||
            rawCategory === 'Temple Jewellery'
          ) {
            return 'Heavy Temple Jewellery';
          }
          return rawCategory;
        };
        // Reconcile verified pricing updates, category corrections, spelling/copy & optimized WebP paths
        const reconciled = cloudProducts.map((cp) => {
          const verified = verifiedById.get(cp.id);
          const optimizedImage = toOptimizedImageUrl(cp.imageUrl);
          const normalizedName = normalizeCopy(cp.name) || cp.name;
          const normalizedCategory = normalizeCategory(cp.id, cp.category);
          const normalizedShort = normalizeCopy(cp.shortDescription) || cp.shortDescription;
          const normalizedFull = normalizeCopy(cp.fullDescription) || cp.fullDescription;
          const normalizedCare = normalizeCopy(cp.careNote) || cp.careNote;
          const normalizedVideoUrl =
            cp.id === 'aj-004-chandrakala-jhumkas' ? undefined : cp.videoUrl;
          if (verified && verified.priceApproved && !cp.priceApproved) {
            return {
              ...cp,
              name: normalizedName,
              category: normalizedCategory,
              videoUrl: normalizedVideoUrl,
              shortDescription: normalizedShort,
              fullDescription: normalizedFull,
              careNote: normalizedCare,
              imageUrl: optimizedImage,
              sellingPrice: verified.sellingPrice,
              priceApproved: true,
            };
          }
          return {
            ...cp,
            name: normalizedName,
            category: normalizedCategory,
            videoUrl: normalizedVideoUrl,
            shortDescription: normalizedShort,
            fullDescription: normalizedFull,
            careNote: normalizedCare,
            imageUrl: optimizedImage,
          };
        });
        setProducts(reconciled);
        setCloudCatalogueSynced(true);
      } else {
        setProducts(INITIAL_PRODUCTS);
        setCloudCatalogueSynced(false);
      }
    } catch {
      setProducts(INITIAL_PRODUCTS);
    }
  }, []);

  const refreshVideos = useCallback(async () => {
    const localApproved = INITIAL_VIDEOS.filter(
      (v) => v.approvalStatus === 'approved'
    );
    const replacedVideoIds = new Set([
      'vid-vn112348-panan-chandrika',
      'vid-wa0183',
      'vid-wa0181',
      'vid-slot2-chandrakala',
    ]);
    const localVideoById = new Map(localApproved.map((v) => [v.id, v]));
    try {
      const cloudVideos = await fetchApprovedVideos();
      if (cloudVideos.length > 0) {
        const cleanedCloud = cloudVideos
          .filter((v) => !replacedVideoIds.has(v.id))
          .map((v) => {
            if (v.id === 'vid-wa0164' && !v.productId) {
              return localVideoById.get('vid-wa0164') || v;
            }
            if ((v.id === 'vid-wa0184' || v.id === 'vid-wa0182') && v.displayOrder !== 1) {
              return { ...v, displayOrder: 1 };
            }
            return v;
          });
        const existingIds = new Set(cleanedCloud.map((v) => v.id));
        const existingHashes = new Set(
          cleanedCloud.map((v) => v.fileHash).filter(Boolean)
        );
        const missingLocal = localApproved.filter(
          (v) =>
            !existingIds.has(v.id) &&
            (!v.fileHash || !existingHashes.has(v.fileHash))
        );
        setProductVideos([...cleanedCloud, ...missingLocal]);
      } else {
        setProductVideos(localApproved);
      }
    } catch {
      setProductVideos(localApproved);
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const cloudCfg = await fetchStorefrontConfig();
      if (cloudCfg) {
        const expectedVideoOrder = DEFAULT_STOREFRONT_CONFIG.heroSlides.map(
          (s) => s.videoUrl
        );
        const hasExpectedFourHeaderVideos =
          Array.isArray(cloudCfg.heroSlides) &&
          cloudCfg.heroSlides.length === 4 &&
          cloudCfg.heroSlides.every(
            (s, idx) =>
              s.mediaType === 'video' &&
              Boolean(s.videoUrl?.trim()) &&
              s.videoUrl === expectedVideoOrder[idx]
          );

        const heroSlidesMatchDefaults =
          hasExpectedFourHeaderVideos &&
          cloudCfg.heroSlides.every((s, idx) => {
            const def = DEFAULT_STOREFRONT_CONFIG.heroSlides[idx];
            return (
              def &&
              s.id === def.id &&
              s.title === def.title &&
              s.subtitle === def.subtitle &&
              s.ctaLabel === def.ctaLabel &&
              s.destination === def.destination
            );
          });

        const heroSlides = heroSlidesMatchDefaults
          ? DEFAULT_STOREFRONT_CONFIG.heroSlides
          : hasExpectedFourHeaderVideos
            ? cloudCfg.heroSlides.map((s, idx) => ({
                ...s,
                lowBandwidthVideoUrl:
                  s.lowBandwidthVideoUrl ||
                  DEFAULT_STOREFRONT_CONFIG.heroSlides[idx]?.lowBandwidthVideoUrl,
                sourceVideoUrl:
                  s.sourceVideoUrl ||
                  DEFAULT_STOREFRONT_CONFIG.heroSlides[idx]?.sourceVideoUrl,
                posterWebpUrl:
                  s.posterWebpUrl ||
                  DEFAULT_STOREFRONT_CONFIG.heroSlides[idx]?.posterWebpUrl,
              }))
            : DEFAULT_STOREFRONT_CONFIG.heroSlides;

        const rawAnnouncement = cloudCfg.announcementText?.trim() || '';
        const normalizedAnnouncement =
          !rawAnnouncement ||
          /complimentary.*shipping|\bcod\b|cash on delivery/i.test(rawAnnouncement)
            ? DEFAULT_STOREFRONT_CONFIG.announcementText
            : rawAnnouncement;

        const rawEmail = cloudCfg.contact?.email?.trim();
        const normalizedEmail =
          !rawEmail || rawEmail.toLowerCase() === 'maliyan04@icloud.com'
            ? 'anjalijewels04@gmail.com'
            : rawEmail;

        const normalizedContact = {
          ...cloudCfg.contact,
          email: normalizedEmail,
          instagramHandle:
            cloudCfg.contact?.instagramHandle?.toLowerCase() === '@anjalijewels'
              ? '@anjaliijewels'
              : cloudCfg.contact?.instagramHandle || '@anjaliijewels',
          instagramUrl:
            cloudCfg.contact?.instagramUrl
              ?.toLowerCase()
              .replace(/\/+$/, '') === 'https://www.instagram.com/anjalijewels'
              ? 'https://www.instagram.com/anjaliijewels'
              : cloudCfg.contact?.instagramUrl ||
                'https://www.instagram.com/anjaliijewels',
        };
        setConfig({
          ...cloudCfg,
          announcementText: normalizedAnnouncement,
          contact: normalizedContact,
          heroSlides,
        });
      }
    } catch {
      // Retain default boutique configuration
    }
  }, []);

  const refreshReviews = useCallback(async () => {
    try {
      const approved = await fetchApprovedReviews();
      setReviews(approved);
    } catch {
      setReviews([]);
    }
  }, []);

  // Load initial public storefront data once
  useEffect(() => {
    void refreshProducts();
    void refreshVideos();
    void refreshConfig();
    void refreshReviews();
  }, [refreshProducts, refreshVideos, refreshConfig, refreshReviews]);

  // Listen to Firebase Auth state & check admin role + private wishlist
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        const adminFlag = await checkAdminStatus(nextUser);
        setIsAdmin(adminFlag);
        try {
          const cloudWishlist = await fetchUserWishlist(nextUser.uid);
          if (cloudWishlist.length > 0) {
            setWishlist((prev) => Array.from(new Set([...prev, ...cloudWishlist])));
          }
        } catch {
          // Ignore if profile doc doesn't exist yet
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Keep cart item prices & images synchronized with latest verified catalogue and enforce qty = 1
  useEffect(() => {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const live = byId.get(item.productId);
        const targetName = live ? live.name : item.name;
        const targetCategory = live ? live.category : item.category;
        const targetPrice = live ? live.sellingPrice : item.sellingPrice;
        const targetImage = live ? live.imageUrl : item.imageUrl;
        if (
          item.quantity !== 1 ||
          item.name !== targetName ||
          item.category !== targetCategory ||
          item.sellingPrice !== targetPrice ||
          item.imageUrl !== targetImage
        ) {
          changed = true;
          return {
            ...item,
            name: targetName,
            category: targetCategory,
            sellingPrice: targetPrice,
            imageUrl: targetImage,
            quantity: 1,
          };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [products]);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  // Persist wishlist locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        WISHLIST_STORAGE_KEY,
        JSON.stringify(wishlist)
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlist]);

  const signIn = useCallback(async () => {
    const signedUser = await signInWithGoogle();
    if (signedUser) {
      showToast(`Signed in as ${signedUser.displayName || signedUser.email}`);
    } else {
      showToast('Sign-in was cancelled or unavailable.');
    }
    return signedUser;
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setIsAdmin(false);
    showToast('Signed out securely.');
  }, [showToast]);

  const addToCart = useCallback(
    (product: Product, _quantity = 1) => {
      if (product.availability === 'out_of_stock') {
        showToast('This piece is currently out of stock.');
        return;
      }
      let alreadyInCart = false;
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          alreadyInCart = true;
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, sellingPrice: product.sellingPrice, quantity: 1 }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            code: product.code,
            name: product.name,
            category: product.category,
            imageUrl: toOptimizedImageUrl(product.imageUrl),
            sellingPrice: product.sellingPrice,
            quantity: 1, // Strict maximum 1 piece per product
          },
        ];
      });
      showToast(
        alreadyInCart
          ? `"${product.name}" is already in your bag (max 1 piece per design)`
          : `Added "${product.name}" to your bag`
      );
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      setCart((prev) => {
        if (quantity <= 0) {
          return prev.filter((i) => i.productId !== productId);
        }
        // Strict maximum 1 piece per design
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: 1 } : i
        );
      });
      if (quantity > 1) {
        showToast('Maximum order quantity is 1 piece per design.');
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      showToast('Removed piece from your shopping bag');
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    (product: Product) => {
      setWishlist((prev) => {
        const exists = prev.includes(product.id);
        const next = exists
          ? prev.filter((id) => id !== product.id)
          : [...prev, product.id];
        showToast(
          exists
            ? `Removed "${product.name}" from Wishlist`
            : `Saved "${product.name}" to Royal Wishlist`
        );
        if (user && user.emailVerified) {
          void saveUserWishlist(user.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [showToast, user]
  );

  const navigate = useCallback((next: AppView) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateByDestination = useCallback(
    (destination: string) => {
      if (destination === 'all') {
        navigate({
          type: 'collection',
          filter: 'all',
          title: 'All Jewellery Collections',
          subtitle: 'Every curated piece from the ANJALI JEWELS boutique archive',
        });
        return;
      }
      if (destination === 'featured') {
        navigate({
          type: 'collection',
          filter: 'featured',
          title: 'Featured Masterpieces',
          subtitle: 'Signature creations chosen for grand celebrations',
        });
        return;
      }
      if (destination === 'new-arrivals') {
        navigate({
          type: 'collection',
          filter: 'new-arrivals',
          title: 'New Arrivals',
          subtitle: 'Freshly unveiled ensembles from our Janakpuri boutique',
        });
        return;
      }
      if (destination === 'best-sellers') {
        navigate({
          type: 'collection',
          filter: 'best-sellers',
          title: 'Best Sellers',
          subtitle: 'Most admired silhouettes loved by brides and collectors',
        });
        return;
      }
      if (destination.startsWith('category:')) {
        const rawCategory = destination.replace('category:', '');
        const category =
          rawCategory === 'Heavy Bridal Necklaces' ||
          rawCategory === 'Bridal Necklaces' ||
          rawCategory === 'Temple Jewellery'
            ? 'Heavy Temple Jewellery'
            : rawCategory;
        navigate({
          type: 'collection',
          filter: category,
          title: category,
          subtitle: `Curated ${category.toLowerCase()} from ANJALI JEWELS`,
        });
        return;
      }
      if (destination.startsWith('info:')) {
        const page = destination.replace('info:', '') as InfoPageKey;
        navigate({ type: 'info', page });
        return;
      }
      navigate({ type: 'home' });
    },
    [navigate]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0),
    [cart]
  );

  const getApprovedVideosForProduct = useCallback(
    (productId: string) =>
      productVideos
        .filter(
          (v) => v.approvalStatus === 'approved' && v.productId === productId
        )
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [productVideos]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      signIn,
      signOut,
      products,
      cloudCatalogueSynced,
      productVideos,
      getApprovedVideosForProduct,
      config,
      reviews,
      refreshProducts,
      refreshVideos,
      refreshConfig,
      refreshReviews,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      wishlist,
      isWishlisted,
      toggleWishlist,
      view,
      navigate,
      navigateByDestination,
      toast,
      showToast,
    }),
    [
      user,
      authReady,
      isAdmin,
      signIn,
      signOut,
      products,
      cloudCatalogueSynced,
      productVideos,
      getApprovedVideosForProduct,
      config,
      reviews,
      refreshProducts,
      refreshVideos,
      refreshConfig,
      refreshReviews,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      wishlist,
      isWishlisted,
      toggleWishlist,
      view,
      navigate,
      navigateByDestination,
      toast,
      showToast,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
