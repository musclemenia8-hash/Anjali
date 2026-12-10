import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CloudUpload,
  Edit3,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_ORDER, INITIAL_PRODUCTS, STANDARD_CARE_NOTE } from '../data/catalogue';
import { formatINR } from '../data/storefrontConfig';
import {
  deleteProductAdmin,
  deleteReviewAdmin,
  fetchAllOrdersAdmin,
  fetchAllProductsAdmin,
  fetchAllReviewsAdmin,
  saveProductAdmin,
  saveStorefrontConfigAdmin,
  submitReview,
  syncCatalogueToCloudAdmin,
  updateOrderAdmin,
  updateReviewAdmin,
} from '../services/storeService';
import type {
  AvailabilityStatus,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  StorefrontConfig,
} from '../types';
import { AdminVideoManager } from './AdminVideoManager';

type AdminTab = 'overview' | 'products' | 'videos' | 'orders' | 'cms' | 'reviews';

export const AdminDashboard: React.FC = () => {
  const {
    user,
    authReady,
    isAdmin,
    signIn,
    config,
    cloudCatalogueSynced,
    refreshProducts,
    refreshConfig,
    refreshReviews,
    navigate,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [adminProducts, setAdminProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [cmsDraft, setCmsDraft] = useState<StorefrontConfig>(config);
  const [loading, setLoading] = useState(false);
  const [syncingCatalogue, setSyncingCatalogue] = useState(false);
  const [savingCms, setSavingCms] = useState(false);

  // Product editor state
  const [productSearch, setProductSearch] = useState('');
  const [selectedAdminCategory, setSelectedAdminCategory] = useState<string>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // New verified review modal state
  const [addingReview, setAddingReview] = useState(false);
  const [newRevName, setNewRevName] = useState('');
  const [newRevCity, setNewRevCity] = useState('');
  const [newRevProductId, setNewRevProductId] = useState('');
  const [newRevRating, setNewRevRating] = useState(5);
  const [newRevComment, setNewRevComment] = useState('');
  const [newRevVerified, setNewRevVerified] = useState(true);

  useEffect(() => {
    setCmsDraft(config);
  }, [config]);

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [fetchedProducts, fetchedOrders, fetchedReviews] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchAllOrdersAdmin(),
        fetchAllReviewsAdmin(),
      ]);
      setAdminProducts(
        fetchedProducts.length > 0 ? fetchedProducts : INITIAL_PRODUCTS
      );
      setOrders(fetchedOrders);
      setAllReviews(fetchedReviews);
    } catch {
      showToast('Some admin data could not be loaded. Check Firestore connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAdmin]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return adminProducts.filter((p) => {
      if (selectedAdminCategory !== 'all' && p.category !== selectedAdminCategory) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.code} ${p.category} ${p.style || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [adminProducts, productSearch, selectedAdminCategory]);

  const unapprovedPriceCount = useMemo(
    () => adminProducts.filter((p) => !p.priceApproved).length,
    [adminProducts]
  );

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.orderStatus !== 'cancelled')
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [orders]
  );

  // --- Access Gate ---
  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center text-sm text-[#75685A]">
        Verifying admin credentials...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-[#34291F] mx-auto" strokeWidth={1.5} />
          <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F]">
            PRIVATE OWNER ACCESS
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#34291F]">
            ANJALI JEWELS Admin Atelier
          </h1>
          <p className="text-sm text-[#75685A] leading-relaxed">
            Sign in with your authorized administrator Google account to manage the 35-product catalogue, customer orders, storefront banners, hero media, and collector reviews.
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="px-7 py-3.5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors cursor-pointer"
          >
            Sign In as Administrator
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-8 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#34291F] mx-auto" strokeWidth={1.5} />
          <h1 className="font-serif text-3xl font-semibold text-[#34291F]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[#75685A] leading-relaxed">
            Your signed-in account ({user.email}) is not registered as an ANJALI JEWELS administrator. All administrative operations are enforced server-side by Firestore Security Rules.
          </p>
          <button
            type="button"
            onClick={() => navigate({ type: 'home' })}
            className="px-6 py-3 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold tracking-[0.18em] uppercase rounded-md cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  // --- Admin Handlers ---
  const handleSyncCatalogue = async () => {
    setSyncingCatalogue(true);
    try {
      await syncCatalogueToCloudAdmin(adminProducts);
      await refreshProducts();
      await loadAdminData();
      showToast('All 35 jewellery products synced to Firestore cloud database.');
    } catch {
      showToast('Failed to sync catalogue to Firestore.');
    } finally {
      setSyncingCatalogue(false);
    }
  };

  const openNewProductForm = (presetCategory?: string) => {
    const num = adminProducts.length + 1;
    const targetCategory =
      presetCategory && presetCategory !== 'all'
        ? presetCategory
        : selectedAdminCategory !== 'all'
          ? selectedAdminCategory
          : CATEGORY_ORDER[0];
    setEditingProduct({
      id: `aj-${String(num).padStart(3, '0')}-${Date.now().toString(36)}`,
      code: `AJ-NEW-${String(num).padStart(3, '0')}`,
      name: '',
      category: targetCategory,
      imageUrl: '',
      videoUrl: '',
      shortDescription: '',
      fullDescription: '',
      style: '',
      occasions: '',
      careNote: STANDARD_CARE_NOTE,
      sellingPrice: 5500,
      originalPrice: 0,
      discountPercent: 0,
      stockQuantity: 5,
      availability: 'in_stock',
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isVisible: true,
      priceApproved: true,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.name.trim() || !editingProduct.imageUrl.trim()) {
      showToast('Product name and image URL are required.');
      return;
    }

    const selling = Math.max(0, Number(editingProduct.sellingPrice) || 0);
    const original = Math.max(0, Number(editingProduct.originalPrice) || 0);
    const computedDiscount =
      original > selling && original > 0
        ? Math.min(90, Math.round(((original - selling) / original) * 100))
        : 0;

    const toSave: Product = {
      ...editingProduct,
      sellingPrice: selling,
      originalPrice: original > selling ? original : 0,
      discountPercent: computedDiscount,
    };

    setSavingProduct(true);
    try {
      await saveProductAdmin(toSave);
      setAdminProducts((prev) => {
        const exists = prev.some((p) => p.id === toSave.id);
        return exists
          ? prev.map((p) => (p.id === toSave.id ? toSave : p))
          : [toSave, ...prev];
      });
      await refreshProducts();
      setEditingProduct(null);
      showToast(`Saved "${toSave.name}" to storefront catalogue.`);
    } catch {
      showToast('Failed to save product. Ensure all fields are valid.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await deleteProductAdmin(product.id);
      setAdminProducts((prev) => prev.filter((p) => p.id !== product.id));
      await refreshProducts();
      showToast(`Removed "${product.name}" from cloud database.`);
    } catch {
      showToast('Could not delete product.');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    updates: Partial<Pick<Order, 'orderStatus' | 'paymentStatus'>>
  ) => {
    try {
      await updateOrderAdmin(orderId, updates);
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, ...updates } : o))
      );
      showToast(`Updated Order #${orderId}`);
    } catch {
      showToast('Could not update order.');
    }
  };

  const handleSaveCms = async () => {
    setSavingCms(true);
    try {
      await saveStorefrontConfigAdmin(cmsDraft);
      await refreshConfig();
      showToast('Storefront CMS configuration published.');
    } catch {
      showToast('Could not save storefront configuration.');
    } finally {
      setSavingCms(false);
    }
  };

  const handleToggleReviewApproval = async (rev: Review) => {
    const updated = { ...rev, approved: !rev.approved };
    try {
      await updateReviewAdmin(updated);
      setAllReviews((prev) => prev.map((r) => (r.id === rev.id ? updated : r)));
      await refreshReviews();
      showToast(updated.approved ? 'Review published to storefront.' : 'Review hidden.');
    } catch {
      showToast('Could not update review.');
    }
  };

  const handleToggleReviewVerified = async (rev: Review) => {
    const updated = { ...rev, verifiedPurchase: !rev.verifiedPurchase };
    try {
      await updateReviewAdmin(updated);
      setAllReviews((prev) => prev.map((r) => (r.id === rev.id ? updated : r)));
      await refreshReviews();
      showToast('Updated Verified Purchase status.');
    } catch {
      showToast('Could not update review.');
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteReviewAdmin(id);
      setAllReviews((prev) => prev.filter((r) => r.id !== id));
      await refreshReviews();
      showToast('Review deleted.');
    } catch {
      showToast('Could not delete review.');
    }
  };

  const handleCreateAdminReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRevName.trim() || !newRevComment.trim()) return;
    const selectedProduct = adminProducts.find((p) => p.id === newRevProductId);
    const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await submitReview({
        id,
        userId: user.uid,
        productId: selectedProduct?.id,
        productName: selectedProduct?.name,
        customerName: newRevName.trim(),
        city: newRevCity.trim() || undefined,
        rating: newRevRating,
        comment: newRevComment.trim(),
        verifiedPurchase: newRevVerified,
        approved: true,
      });
      setAddingReview(false);
      setNewRevName('');
      setNewRevCity('');
      setNewRevComment('');
      setNewRevProductId('');
      setNewRevRating(5);
      await loadAdminData();
      await refreshReviews();
      showToast('Authentic collector review published.');
    } catch {
      showToast('Could not publish review.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#B89A62]/40 pb-5 mb-7">
        <div>
          <button
            type="button"
            onClick={() => navigate({ type: 'home' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#75685A] hover:text-[#34291F] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Live Storefront</span>
          </button>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#34291F]">
            ANJALI JEWELS Admin Atelier
          </h1>
          <p className="text-xs text-[#75685A] mt-1">
            Authenticated Owner Session · {user.email}
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F8F1E5] border border-[#B89A62]/50 p-1 rounded-lg">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'products', label: `Products (${adminProducts.length})` },
              { id: 'videos', label: 'Videos & AI' },
              { id: 'orders', label: `Orders (${orders.length})` },
              { id: 'cms', label: 'Banners & Hero' },
              { id: 'reviews', label: `Reviews (${allReviews.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-[4px] text-xs font-semibold tracking-[0.12em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#34291F] text-[#F3E9D9]'
                  : 'text-[#34291F] hover:bg-[#F3E9D9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Cloud Sync Banner */}
          {!cloudCatalogueSynced && (
            <div className="p-5 rounded-2xl bg-[#D9A69A]/35 border border-[#34291F]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#34291F]">
                  FIRST-TIME CLOUD CATALOGUE INITIALIZATION
                </p>
                <p className="text-sm text-[#34291F] mt-1">
                  Your 35 verified jewellery items are ready locally. Sync them into Firestore in one click so every price approval, stock edit, and new addition persists globally across all visitors.
                </p>
              </div>
              <button
                type="button"
                disabled={syncingCatalogue}
                onClick={() => void handleSyncCatalogue()}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.18em] uppercase rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <CloudUpload className="w-4 h-4" />
                <span>
                  {syncingCatalogue
                    ? 'Syncing 35 Pieces...'
                    : 'Sync 35 Products to Cloud'}
                </span>
              </button>
            </div>
          )}

          {/* Pricing Review Notice */}
          {unapprovedPriceCount > 0 && (
            <div className="p-5 rounded-2xl bg-[#F8F1E5] border border-[#B89A62]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#34291F] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-[#34291F]">
                    {unapprovedPriceCount} Products Awaiting Owner Price Approval
                  </p>
                  <p className="text-xs text-[#75685A] mt-1">
                    Supplied WhatsApp reference screenshots listed verified product names without individual per-item prices. Initial selling prices are set within ₹5,000–₹6,000 with zero invented discounts. Review and approve final prices under Products.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('products')}
                className="px-4 py-2.5 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold uppercase tracking-[0.16em] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Review Prices
              </button>
            </div>
          )}

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-xl p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Catalogue Pieces
              </p>
              <p className="font-serif text-4xl font-semibold text-[#34291F] mt-2 tabular-nums">
                {adminProducts.length}
              </p>
            </div>
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-xl p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Total Orders
              </p>
              <p className="font-serif text-4xl font-semibold text-[#34291F] mt-2 tabular-nums">
                {orders.length}
              </p>
            </div>
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-xl p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Order Volume
              </p>
              <p className="font-serif text-4xl font-semibold text-[#34291F] mt-2 tabular-nums">
                {formatINR(totalRevenue)}
              </p>
            </div>
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-xl p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Pending Reviews
              </p>
              <p className="font-serif text-4xl font-semibold text-[#34291F] mt-2 tabular-nums">
                {allReviews.filter((r) => !r.approved).length}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIDEOS & AI TAB */}
      {tab === 'videos' && (
        <AdminVideoManager
          adminProducts={adminProducts}
          cmsDraft={cmsDraft}
          onCmsDraftChange={setCmsDraft}
        />
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search products by name, code, or category..."
              className="w-full sm:max-w-sm px-4 py-2.5 rounded-md bg-[#F8F1E5] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
            />
            <div className="flex items-center gap-2.5">
              {!cloudCatalogueSynced && (
                <button
                  type="button"
                  disabled={syncingCatalogue}
                  onClick={() => void handleSyncCatalogue()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#5E1928] text-[#5E1928] text-xs font-bold uppercase tracking-[0.16em] rounded-md hover:bg-[#5E1928] hover:text-[#FFFBF4] cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>Sync All 35</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openNewProductForm()}
                className="btn-maroon inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.16em] rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {selectedAdminCategory !== 'all'
                    ? `Add to ${selectedAdminCategory}`
                    : 'Add Product'}
                </span>
              </button>
            </div>
          </div>

          {/* Meesho-Style Category-Wise Product Organization Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedAdminCategory('all')}
              className={`px-3.5 py-2 rounded-md text-xs font-bold tracking-[0.1em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                selectedAdminCategory === 'all'
                  ? 'bg-[#5E1928] text-[#FFFBF4]'
                  : 'bg-[#F8F1E5] border border-[#B89A62]/50 text-[#34291F] hover:border-[#5E1928]'
              }`}
            >
              All Categories ({adminProducts.length})
            </button>
            {CATEGORY_ORDER.map((cat) => {
              const count = adminProducts.filter((p) => p.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedAdminCategory(cat)}
                  className={`px-3.5 py-2 rounded-md text-xs font-bold tracking-[0.08em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                    selectedAdminCategory === cat
                      ? 'bg-[#5E1928] text-[#FFFBF4]'
                      : 'bg-[#F8F1E5] border border-[#B89A62]/50 text-[#34291F] hover:border-[#5E1928]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#B89A62]/35 text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                <tr>
                  <th className="py-3.5 px-4">Piece</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4">Stock</th>
                  <th className="py-3.5 px-4">Placement</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B89A62]/20">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F3E9D9]/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-11 h-12 rounded object-cover shrink-0 bg-[#E2D1BC]"
                        />
                        <div>
                          <p className="font-serif text-base font-semibold text-[#34291F]">
                            {p.name}
                          </p>
                          <p className="text-xs text-[#75685A]">
                            {p.code}
                            {!p.priceApproved ? ' · Price Pending Approval' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#34291F]">{p.category}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-semibold text-[#34291F]">
                        {formatINR(p.sellingPrice)}
                      </span>
                      {p.originalPrice > p.sellingPrice && (
                        <span className="block text-xs text-[#75685A] line-through">
                          {formatINR(p.originalPrice)} ({p.discountPercent}% off)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-xs">
                      {p.stockQuantity} ·{' '}
                      {p.availability.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#75685A]">
                      {[
                        p.isFeatured && 'Featured',
                        p.isNewArrival && 'New',
                        p.isBestSeller && 'Best Seller',
                        !p.isVisible && 'Hidden',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Standard'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#34291F] hover:bg-[#F3E9D9] rounded cursor-pointer mr-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p)}
                        aria-label={`Delete ${p.name}`}
                        className="inline-flex items-center p-1.5 text-[#75685A] hover:text-[#34291F] rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {loading ? (
            <p className="text-sm text-[#75685A]">Loading orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-10 text-center">
              <p className="font-serif text-2xl text-[#34291F]">No Customer Orders Yet</p>
              <p className="text-sm text-[#75685A] mt-1">
                Orders submitted through checkout will appear here immediately with complete customer contact and shipping details.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.orderId}
                className="bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#B89A62]/25 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#34291F] tabular-nums">
                      Order #{order.orderId}
                    </p>
                    <h3 className="font-serif text-2xl font-semibold text-[#34291F]">
                      {order.customerName}
                    </h3>
                    <p className="text-xs text-[#75685A] mt-0.5">
                      {order.mobile} · {order.email}
                    </p>
                    <p className="text-xs text-[#34291F] mt-1">
                      {order.houseFlat}, {order.streetLocality}
                      {order.landmark ? `, ${order.landmark}` : ''}, {order.city},{' '}
                      {order.state} — {order.pinCode}
                    </p>
                    {order.deliveryInstructions && (
                      <p className="text-xs text-[#75685A] mt-1 italic">
                        Note: {order.deliveryInstructions}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    <p className="text-xl font-semibold text-[#34291F] tabular-nums">
                      {formatINR(order.totalAmount)}
                    </p>
                    <p className="text-xs text-[#75685A]">
                      {order.paymentMethod === 'cod'
                        ? `COD · ₹${order.codAdvancePaid ?? 100} Advance Paid · ₹${order.remainingCodAmount ?? Math.max(0, order.totalAmount - 100)} Due at Delivery`
                        : 'Full Online Payment'}
                      {` · Shipping: ₹${order.shippingCharge ?? 100}`}
                      {order.discountCode ? ` · Code: ${order.discountCode}` : ''}
                    </p>
                    {order.transactionId && (
                      <p className="text-[11px] font-mono text-[#2D6A4F]">
                        Txn: {order.transactionId}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-1">
                      <select
                        value={order.orderStatus}
                        onChange={(e) =>
                          void handleUpdateOrder(order.orderId, {
                            orderStatus: e.target.value as OrderStatus,
                          })
                        }
                        aria-label="Order Status"
                        className="px-3 py-1.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs font-semibold text-[#34291F]"
                      >
                        <option value="placed">Placed</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="packed">Packed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <select
                        value={order.paymentStatus}
                        onChange={(e) =>
                          void handleUpdateOrder(order.orderId, {
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        aria-label="Payment Status"
                        className="px-3 py-1.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs font-semibold text-[#34291F]"
                      >
                        <option value="pending">Payment Pending</option>
                        <option value="advance_paid">COD ₹100 Advance Paid</option>
                        <option value="paid">Paid in Full</option>
                        <option value="cod_due">COD Due</option>
                        <option value="failed">Payment Failed</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>
                  </div>
                </div>

                {order.cancellationRequested && (
                  <div className="p-3 rounded-lg bg-[#34291F]/10 text-xs text-[#34291F] font-medium">
                    Customer requested cancellation: {order.cancellationReason || 'No reason specified'}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {order.items.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F3E9D9]/70 text-xs"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-10 h-11 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#34291F] truncate">
                          {item.name}
                        </p>
                        <p className="text-[#75685A] tabular-nums">
                          {item.code} · Qty {item.quantity} ·{' '}
                          {formatINR(item.sellingPrice * item.quantity)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* STOREFRONT CMS TAB */}
      {tab === 'cms' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#75685A]">
              Edit announcement text, promotional banners, privilege discount codes, contact info, and hero slides.
            </p>
            <button
              type="button"
              disabled={savingCms}
              onClick={() => void handleSaveCms()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold uppercase tracking-[0.18em] rounded-md cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingCms ? 'Saving...' : 'Publish Changes'}</span>
            </button>
          </div>

          {/* Announcement Strip */}
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              Top Announcement Strip
            </h2>
            <input
              type="text"
              maxLength={200}
              value={cmsDraft.announcementText}
              onChange={(e) =>
                setCmsDraft({ ...cmsDraft, announcementText: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm text-[#34291F]"
            />
          </div>

          {/* Dual Independent Promotional Banners */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(['promoBanner1', 'promoBanner2'] as const).map((key, idx) => {
              const banner = cmsDraft[key];
              return (
                <div
                  key={key}
                  className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-3"
                >
                  <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                    Promotional Banner {idx + 1}
                  </h2>
                  <input
                    type="text"
                    value={banner.eyebrow}
                    onChange={(e) =>
                      setCmsDraft({
                        ...cmsDraft,
                        [key]: { ...banner, eyebrow: e.target.value },
                      })
                    }
                    placeholder="Eyebrow"
                    className="w-full px-3 py-2 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs uppercase"
                  />
                  <input
                    type="text"
                    value={banner.headline}
                    onChange={(e) =>
                      setCmsDraft({
                        ...cmsDraft,
                        [key]: { ...banner, headline: e.target.value },
                      })
                    }
                    placeholder="Headline"
                    className="w-full px-3 py-2 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={banner.supportingText}
                    onChange={(e) =>
                      setCmsDraft({
                        ...cmsDraft,
                        [key]: { ...banner, supportingText: e.target.value },
                      })
                    }
                    placeholder="Supporting text"
                    className="w-full px-3 py-2 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={banner.code || ''}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          [key]: { ...banner, code: e.target.value },
                        })
                      }
                      placeholder="Promo code (optional)"
                      className="px-3 py-2 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs uppercase"
                    />
                    <input
                      type="text"
                      value={banner.ctaLabel}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          [key]: { ...banner, ctaLabel: e.target.value },
                        })
                      }
                      placeholder="Button label"
                      className="px-3 py-2 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs uppercase"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Discount Codes Manager */}
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                Checkout Privilege Codes
              </h2>
              <button
                type="button"
                onClick={() =>
                  setCmsDraft({
                    ...cmsDraft,
                    discountCodes: [
                      ...cmsDraft.discountCodes,
                      {
                        code: 'NEWCODE',
                        discountPercent: 5,
                        active: true,
                        description: 'Boutique offer',
                      },
                    ],
                  })
                }
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F] cursor-pointer"
              >
                + Add Code
              </button>
            </div>

            <div className="space-y-3">
              {cmsDraft.discountCodes.map((dc, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center p-3 rounded-lg bg-[#F3E9D9]/70"
                >
                  <input
                    type="text"
                    value={dc.code}
                    onChange={(e) => {
                      const next = [...cmsDraft.discountCodes];
                      next[idx] = { ...dc, code: e.target.value.toUpperCase() };
                      setCmsDraft({ ...cmsDraft, discountCodes: next });
                    }}
                    className="px-3 py-2 rounded bg-[#F8F1E5] border border-[#B89A62]/40 text-xs font-semibold uppercase"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={dc.discountPercent}
                    onChange={(e) => {
                      const next = [...cmsDraft.discountCodes];
                      next[idx] = { ...dc, discountPercent: Number(e.target.value) || 0 };
                      setCmsDraft({ ...cmsDraft, discountCodes: next });
                    }}
                    className="px-3 py-2 rounded bg-[#F8F1E5] border border-[#B89A62]/40 text-xs tabular-nums"
                    placeholder="% Discount"
                  />
                  <label className="inline-flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={dc.active}
                      onChange={(e) => {
                        const next = [...cmsDraft.discountCodes];
                        next[idx] = { ...dc, active: e.target.checked };
                        setCmsDraft({ ...cmsDraft, discountCodes: next });
                      }}
                      className="accent-[#34291F]"
                    />
                    <span>Active at Checkout</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCmsDraft({
                        ...cmsDraft,
                        discountCodes: cmsDraft.discountCodes.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-[#75685A] hover:text-[#34291F] text-right cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Hero Slider Editor (All 8 Slides — including MP4 Video URLs) */}
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              8-Slide Hero Showcase (4 Video Slots + 4 Photo Slots)
            </h2>
            <div className="space-y-4">
              {cmsDraft.heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="p-4 rounded-xl bg-[#F3E9D9]/65 border border-[#B89A62]/30 grid grid-cols-1 md:grid-cols-3 gap-3"
                >
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[#75685A] mb-1">
                      Slide {idx + 1} Title
                    </label>
                    <input
                      type="text"
                      value={slide.title}
                      onChange={(e) => {
                        const next = [...cmsDraft.heroSlides];
                        next[idx] = { ...slide, title: e.target.value };
                        setCmsDraft({ ...cmsDraft, heroSlides: next });
                      }}
                      className="w-full px-3 py-2 rounded bg-[#F8F1E5] border border-[#B89A62]/40 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[#75685A] mb-1">
                      CTA Label
                    </label>
                    <input
                      type="text"
                      value={slide.ctaLabel}
                      onChange={(e) => {
                        const next = [...cmsDraft.heroSlides];
                        next[idx] = { ...slide, ctaLabel: e.target.value };
                        setCmsDraft({ ...cmsDraft, heroSlides: next });
                      }}
                      className="w-full px-3 py-2 rounded bg-[#F8F1E5] border border-[#B89A62]/40 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[#75685A] mb-1">
                      {slide.mediaType === 'video' ? 'MP4 Video URL (Optional)' : 'Image URL'}
                    </label>
                    <input
                      type="text"
                      value={slide.mediaType === 'video' ? slide.videoUrl || '' : slide.imageUrl}
                      onChange={(e) => {
                        const next = [...cmsDraft.heroSlides];
                        next[idx] =
                          slide.mediaType === 'video'
                            ? { ...slide, videoUrl: e.target.value }
                            : { ...slide, imageUrl: e.target.value };
                        setCmsDraft({ ...cmsDraft, heroSlides: next });
                      }}
                      placeholder={
                        slide.mediaType === 'video'
                          ? 'https://.../clip.mp4 (poster image used if empty)'
                          : '/assets/aistudio/...'
                      }
                      className="w-full px-3 py-2 rounded bg-[#F8F1E5] border border-[#B89A62]/40 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              Boutique Contact Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  { key: 'email', label: 'Official Email' },
                  { key: 'whatsapp', label: 'WhatsApp Number' },
                  { key: 'phone', label: 'Direct Phone' },
                  { key: 'address', label: 'Boutique Address' },
                  { key: 'instagramHandle', label: 'Instagram Handle' },
                  { key: 'instagramUrl', label: 'Instagram URL' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#75685A] mb-1">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={cmsDraft.contact[field.key]}
                    onChange={(e) =>
                      setCmsDraft({
                        ...cmsDraft,
                        contact: {
                          ...cmsDraft.contact,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded bg-[#F3E9D9]/70 border border-[#B89A62]/40 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* REVIEWS TAB */}
      {tab === 'reviews' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-[#75685A]">
              Moderate collector submissions or publish real verified feedback received from patrons.
            </p>
            <button
              type="button"
              onClick={() => setAddingReview((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold uppercase tracking-[0.16em] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Real Review</span>
            </button>
          </div>

          {addingReview && (
            <form
              onSubmit={handleCreateAdminReview}
              className="bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-serif text-2xl font-semibold text-[#34291F]">
                Add Authentic Collector Review
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Customer Name *"
                  value={newRevName}
                  onChange={(e) => setNewRevName(e.target.value)}
                  className="px-3.5 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/40 text-sm"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={newRevCity}
                  onChange={(e) => setNewRevCity(e.target.value)}
                  className="px-3.5 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/40 text-sm"
                />
                <select
                  value={newRevProductId}
                  onChange={(e) => setNewRevProductId(e.target.value)}
                  className="px-3.5 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/40 text-sm"
                >
                  <option value="">General Boutique Review</option>
                  {adminProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-1 text-[#B89A62]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNewRevRating(n)}
                      className="cursor-pointer"
                    >
                      <Star className="w-5 h-5" fill={n <= newRevRating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#34291F]">
                  <input
                    type="checkbox"
                    checked={newRevVerified}
                    onChange={(e) => setNewRevVerified(e.target.checked)}
                    className="accent-[#34291F]"
                  />
                  <span>Mark Verified Purchase (only if backed by real order)</span>
                </label>
              </div>
              <textarea
                required
                minLength={5}
                rows={3}
                value={newRevComment}
                onChange={(e) => setNewRevComment(e.target.value)}
                placeholder="Customer review text..."
                className="w-full px-3.5 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/40 text-sm"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold uppercase tracking-[0.16em] rounded-md cursor-pointer"
              >
                Publish Review
              </button>
            </form>
          )}

          {allReviews.length === 0 ? (
            <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-10 text-center text-sm text-[#75685A]">
              No reviews submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {allReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#34291F]">{rev.customerName}</span>
                      {rev.city && <span className="text-[#75685A]">· {rev.city}</span>}
                      <span className="text-[#B89A62] font-semibold">· {rev.rating}/5 ★</span>
                      <span className="text-[#34291F] font-semibold uppercase tracking-[0.12em]">
                        · {rev.approved ? 'Published' : 'Pending Approval'}
                      </span>
                    </div>
                    <p className="text-sm text-[#34291F]">&ldquo;{rev.comment}&rdquo;</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleReviewApproval(rev)}
                      className="px-3 py-1.5 rounded bg-[#34291F] text-[#F8F1E5] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      {rev.approved ? 'Unpublish' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleReviewVerified(rev)}
                      className="px-3 py-1.5 rounded border border-[#B89A62]/50 text-xs font-semibold text-[#34291F] cursor-pointer"
                    >
                      {rev.verifiedPurchase ? 'Verified ✓' : 'Mark Verified'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReview(rev.id)}
                      aria-label="Delete review"
                      className="p-2 text-[#75685A] hover:text-[#34291F] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-[#34291F]/65 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-2xl bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-6 sm:p-7 space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#B89A62]/30 pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                {editingProduct.name ? `Edit: ${editingProduct.name}` : 'Add New Jewellery Piece'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 text-[#75685A] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Product Code *
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.code}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, code: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Category *
                </label>
                <select
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                >
                  {CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Availability
                </label>
                <select
                  value={editingProduct.availability}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      availability: e.target.value as AvailabilityStatus,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Selling Price (INR) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editingProduct.sellingPrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      sellingPrice: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Original Price / MRP (0 = No Discount)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.originalPrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      originalPrice: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm tabular-nums"
                />
                {editingProduct.originalPrice > editingProduct.sellingPrice &&
                  editingProduct.originalPrice > 0 && (
                    <p className="mt-1 text-xs font-bold text-[#5E1928] tabular-nums">
                      Auto-calculated discount:{' '}
                      {Math.min(
                        90,
                        Math.round(
                          ((editingProduct.originalPrice -
                            editingProduct.sellingPrice) /
                            editingProduct.originalPrice) *
                            100
                        )
                      )}
                      % OFF ({formatINR(editingProduct.originalPrice)} →{' '}
                      {formatINR(editingProduct.sellingPrice)})
                    </p>
                  )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.stockQuantity}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stockQuantity: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Image URL *
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.imageUrl}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Product Video MP4 URL (Optional)
                </label>
                <input
                  type="text"
                  value={editingProduct.videoUrl || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, videoUrl: e.target.value })
                  }
                  placeholder="https://.../product-video.mp4"
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Short Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingProduct.shortDescription}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      shortDescription: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                  Full Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingProduct.fullDescription}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      fullDescription: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-sm"
                />
              </div>
            </div>

            {/* Placement Toggles */}
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#34291F]">
              {(
                [
                  { key: 'isFeatured', label: 'Featured Masterpiece' },
                  { key: 'isNewArrival', label: 'New Arrival' },
                  { key: 'isBestSeller', label: 'Best Seller' },
                  { key: 'isVisible', label: 'Visible on Storefront' },
                  { key: 'priceApproved', label: 'Owner Price Approved' },
                ] as const
              ).map((toggle) => (
                <label key={toggle.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct[toggle.key])}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        [toggle.key]: e.target.checked,
                      })
                    }
                    className="accent-[#34291F]"
                  />
                  <span>{toggle.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#B89A62]/30">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-[#75685A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold uppercase tracking-[0.18em] rounded-md cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{savingProduct ? 'Saving...' : 'Save Piece'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
