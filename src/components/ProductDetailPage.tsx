import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Expand,
  Film,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Play,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STANDARD_CARE_NOTE, toOptimizedImageUrl } from '../data/catalogue';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';
import { ProductCard } from './ProductCard';

import type { VideoDisplayAspectRatio } from '../types';

interface ProductDetailPageProps {
  productId: string;
}

interface GalleryMediaItem {
  id: string;
  type: 'image' | 'video';
  src: string;
  poster?: string;
  label: string;
  displayAspectRatio?: VideoDisplayAspectRatio;
  subjectFocusX?: number;
  subjectFocusY?: number;
  cropZoom?: number;
  isPreCropped?: boolean;
}

function getVideoAspectClass(ratio?: VideoDisplayAspectRatio): string {
  switch (ratio) {
    case '1:1':
      return 'aspect-square';
    case '3:4':
      return 'aspect-[3/4]';
    case '9:16':
      return 'aspect-[9/16] max-w-[390px] mx-auto';
    case '16:9':
      return 'aspect-video';
    case '4:5':
    default:
      return 'aspect-[4/5]';
  }
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  productId,
}) => {
  const {
    products,
    reviews,
    config,
    addToCart,
    isWishlisted,
    toggleWishlist,
    getApprovedVideosForProduct,
    navigate,
    navigateByDestination,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId]
  );

  const quantity = 1; // Strict maximum 1 piece per product
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [loadedVideoId, setLoadedVideoId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Reset selected gallery item when switching product
  useEffect(() => {
    setSelectedMediaIndex(0);
    setLoadedVideoId(null);
  }, [productId]);

  const approvedVideos = useMemo(
    () => (product ? getApprovedVideosForProduct(product.id) : []),
    [product, getApprovedVideosForProduct]
  );

  // Build Unified Image + Approved Video Gallery (strictly approved & matched videos only!)
  const galleryItems = useMemo<GalleryMediaItem[]>(() => {
    if (!product) return [];
    const items: GalleryMediaItem[] = [
      {
        id: `photo-${product.id}`,
        type: 'image',
        src: toOptimizedImageUrl(product.imageUrl),
        label: 'Photograph',
      },
    ];

    approvedVideos.forEach((vid, index) => {
      items.push({
        id: vid.id,
        type: 'video',
        src: vid.croppedVideoUrl || vid.videoUrl,
        poster: vid.posterUrl || product.imageUrl,
        label:
          approvedVideos.length > 1
            ? `Video ${index + 1}`
            : 'Product Video',
        displayAspectRatio:
          vid.displayAspectRatio || vid.aiRecommendedAspectRatio || '4:5',
        subjectFocusX: vid.subjectFocusX ?? 50,
        subjectFocusY: vid.subjectFocusY ?? 46,
        cropZoom: vid.cropZoom ?? 1,
        isPreCropped: Boolean(vid.croppedVideoUrl),
      });
    });

    // Legacy fallback ONLY if admin manually saved a direct product.videoUrl not already in approvedVideos
    if (
      approvedVideos.length === 0 &&
      product.videoUrl?.trim()
    ) {
      items.push({
        id: `legacy-vid-${product.id}`,
        type: 'video',
        src: product.videoUrl.trim(),
        poster: product.imageUrl,
        label: 'Product Video',
        subjectFocusY: 46,
      });
    }

    return items;
  }, [product, approvedVideos]);

  const productReviews = useMemo(
    () =>
      product
        ? reviews.filter((r) => r.approved && r.productId === product.id)
        : [],
    [product, reviews]
  );

  const averageRating = useMemo(() => {
    if (productReviews.length === 0) return null;
    const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / productReviews.length).toFixed(1);
  }, [productReviews]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }, [product, products]);

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#34291F]">Piece Not Found</h1>
        <button
          type="button"
          onClick={() => navigateByDestination('all')}
          className="px-6 py-3 bg-[#34291F] text-[#F3E9D9] text-xs font-semibold uppercase tracking-[0.2em] rounded-[4px] cursor-pointer"
        >
          Browse All Jewellery
        </button>
      </div>
    );
  }

  const activeMedia =
    galleryItems[selectedMediaIndex] || galleryItems[0];
  const wishlisted = isWishlisted(product.id);
  const hasRealDiscount =
    product.originalPrice > product.sellingPrice && product.discountPercent > 0;
  const isOut = product.availability === 'out_of_stock';

  const deepLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#product=${encodeURIComponent(product.id)}`
      : '';

  const whatsappMessage = `Hello ANJALI JEWELS, I have a styling question about:\n• Product: ${product.name}\n• Code: ${product.code}\n• Reference: ${deepLink}`;

  const handleBuyNow = () => {
    if (isOut) return;
    navigate({
      type: 'checkout',
      buyNowItem: {
        productId: product.id,
        code: product.code,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrl,
        sellingPrice: product.sellingPrice,
        quantity,
      },
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Breadcrumb Back */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() =>
            navigateByDestination(`category:${product.category}`)
          }
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{product.category}</span>
        </button>
        <span className="text-xs font-medium tracking-[0.16em] uppercase text-[#75685A] tabular-nums">
          Code: {product.code}
        </span>
      </div>

      {/* Main Split Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Unified Photograph + Approved Video Gallery */}
        <div className="lg:col-span-6 space-y-3.5">
          <div
            className={`relative rounded-2xl overflow-hidden border border-[#B89A62]/55 bg-[#34291F] shadow-sm transition-all ${
              activeMedia.type === 'video'
                ? getVideoAspectClass(activeMedia.displayAspectRatio)
                : 'aspect-[4/5]'
            }`}
          >
            {activeMedia.type === 'video' ? (
              <>
                {activeMedia.poster && (
                  <img
                    src={toOptimizedImageUrl(activeMedia.poster)}
                    alt={product.name}
                    decoding="async"
                    style={{
                      objectPosition: `${activeMedia.subjectFocusX ?? 50}% ${
                        activeMedia.subjectFocusY ?? 46
                      }%`,
                    }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <video
                  key={activeMedia.id}
                  src={activeMedia.src}
                  poster={activeMedia.poster ? toOptimizedImageUrl(activeMedia.poster) : undefined}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  disableRemotePlayback
                  preload="auto"
                  onLoadedData={() => setLoadedVideoId(activeMedia.id)}
                  onCanPlay={() => setLoadedVideoId(activeMedia.id)}
                  onPlaying={() => setLoadedVideoId(activeMedia.id)}
                  style={{
                    objectPosition: `${activeMedia.subjectFocusX ?? 50}% ${
                      activeMedia.subjectFocusY ?? 46
                    }%`,
                    transform:
                      !activeMedia.isPreCropped &&
                      (activeMedia.cropZoom ?? 1) > 1.01
                        ? `scale(${activeMedia.cropZoom})`
                        : undefined,
                  }}
                  className={`relative z-10 w-full h-full object-cover transition-opacity duration-300 ${
                    loadedVideoId === activeMedia.id ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </>
            ) : (
              <img
                src={activeMedia.src}
                alt={product.name}
                className="w-full h-full object-cover cursor-zoom-in"
                onClick={() => setLightboxOpen(true)}
              />
            )}

            {activeMedia.type === 'image' && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="View full-size photograph"
                className="absolute bottom-4 right-4 px-3 py-2 rounded-[4px] bg-[#34291F]/80 hover:bg-[#34291F] border border-[#B89A62]/50 text-[#F3E9D9] text-[11px] font-semibold tracking-[0.16em] uppercase inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Expand className="w-3.5 h-3.5" />
                <span>Zoom</span>
              </button>
            )}
          </div>

          {/* Unified Gallery Thumbnail Strip (Photograph + All Approved Videos for this Product) */}
          {galleryItems.length > 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#75685A]">
                <span>Gallery ({galleryItems.length} Media Items)</span>
                <span>
                  {approvedVideos.length}{' '}
                  {approvedVideos.length === 1 ? 'Video' : 'Videos'} Available
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {galleryItems.map((item, idx) => {
                  const isActive = idx === selectedMediaIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedMediaIndex(idx)}
                      className={`relative rounded-lg overflow-hidden border transition-all cursor-pointer text-left ${
                        isActive
                          ? 'border-[#34291F] ring-2 ring-[#B89A62]'
                          : 'border-[#B89A62]/50 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="aspect-[4/4] bg-[#34291F] relative">
                        <img
                          src={item.type === 'video' ? item.poster || product.imageUrl : item.src}
                          alt={item.label}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        {item.type === 'video' && (
                          <div className="absolute inset-0 bg-[#34291F]/35 flex items-center justify-center">
                            <span className="w-8 h-8 rounded-full bg-[#34291F]/85 border border-[#B89A62] text-[#F3E9D9] flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="px-2 py-1.5 bg-[#F8F1E5] flex items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#34291F]">
                        {item.type === 'video' ? (
                          <Film className="w-3 h-3 text-[#B89A62]" />
                        ) : (
                          <ImageIcon className="w-3 h-3 text-[#B89A62]" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Glossy Shining Peach-Rose Luxury Product Information Panel */}
        <div className="lg:col-span-6 bg-blush-peach-banner border border-[#B08B4F]/60 rounded-2xl p-6 sm:p-9 space-y-6 shadow-xs">
          <div className="space-y-2 border-b border-[#B08B4F]/35 pb-5">
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#5E1928]">
              {product.category}
            </p>
            <h1 className="font-serif text-[32px] sm:text-[42px] font-bold text-[#1E120B] leading-tight">
              {product.name}
            </h1>

            {/* Authentic Average Rating ONLY when approved reviews exist */}
            {averageRating && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E120B]">
                <Star className="w-3.5 h-3.5 fill-current text-[#5E1928]" />
                <span className="tabular-nums">{averageRating}</span>
                <span className="text-[#4A3326]">
                  ({productReviews.length}{' '}
                  {productReviews.length === 1 ? 'verified review' : 'verified reviews'})
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#1E120B]">
                {formatINR(product.sellingPrice)}
              </span>
              {hasRealDiscount && (
                <>
                  <span className="text-base font-semibold text-[#5A3D31] line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                  <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#5E1928]">
                    {Math.round(
                      ((product.originalPrice - product.sellingPrice) /
                        product.originalPrice) *
                        100
                    )}
                    % OFF
                  </span>
                </>
              )}
            </div>
            <p className="text-xs font-medium text-[#3D251C]">
              Fixed ₹100 insured pan-India shipping once per order · Protective
              velvet boutique presentation box · Max 1 piece per design.
            </p>
          </div>

          <p className="text-[15px] text-[#34291F]/90 leading-[1.8]">
            {product.fullDescription}
          </p>

          {/* Product Metadata */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F3E9D9]/85 border border-[#B89A62]/45 rounded-xl p-4">
            <div>
              <dt className="uppercase tracking-[0.16em] text-[#75685A]">
                Jewellery Type
              </dt>
              <dd className="font-semibold text-[#34291F] mt-0.5">
                Premium Imitation Jewellery
              </dd>
            </div>
            {product.style && (
              <div>
                <dt className="uppercase tracking-[0.16em] text-[#75685A]">
                  Design Style
                </dt>
                <dd className="font-semibold text-[#34291F] mt-0.5">
                  {product.style}
                </dd>
              </div>
            )}
            {product.occasions && (
              <div>
                <dt className="uppercase tracking-[0.16em] text-[#75685A]">
                  Ideal Occasions
                </dt>
                <dd className="font-semibold text-[#34291F] mt-0.5">
                  {product.occasions}
                </dd>
              </div>
            )}
            <div>
              <dt className="uppercase tracking-[0.16em] text-[#75685A]">
                Availability
              </dt>
              <dd className="font-semibold text-[#34291F] mt-0.5 capitalize">
                {product.availability.replace('_', ' ')}
              </dd>
            </div>
          </dl>

          {/* Transparent Prepaid Payment & Fixed ₹100 Shipping */}
          <div className="rounded-xl bg-[#F8F1E5] border border-[#B89A62]/50 p-4 space-y-2">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#34291F]">
              PREPAID ONLY · FIXED ₹100 SHIPPING
            </p>
            <div className="p-3 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/40 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold text-[#34291F] tabular-nums">
                <span>Final Prepaid Amount (with ₹100 Shipping)</span>
                <span>{formatINR(product.sellingPrice + 100)}</span>
              </div>
              <p className="text-[#4A3326]">
                Strictly PREPAID orders · Fixed ₹100 insured shipping applied once per order.
              </p>
            </div>
          </div>

          {/* Fixed Quantity = 1 + Primary Purchase Actions */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div
                aria-label="Fixed quantity 1 piece maximum"
                className="inline-flex items-center gap-1.5 h-11 px-3.5 border border-[#34291F]/35 rounded-[4px] bg-[#F3E9D9] text-xs font-semibold text-[#34291F] shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-[#75685A]" />
                <span className="tabular-nums">Qty: 1</span>
                <span className="text-[10px] font-normal text-[#75685A] hidden sm:inline">
                  (Max 1)
                </span>
              </div>

              <button
                type="button"
                disabled={isOut}
                onClick={() => addToCart(product, 1)}
                className="btn-dusty-rose flex-1 h-11 px-5 disabled:opacity-50 text-xs font-semibold tracking-[0.2em] uppercase rounded-[6px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Add to Cart</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-label={
                  wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'
                }
                className="h-11 px-4 rounded-[4px] bg-[#F3E9D9] border border-[#34291F]/40 text-[#34291F] hover:bg-[#F8F1E5] inline-flex items-center justify-center gap-1.5 text-xs font-semibold uppercase cursor-pointer"
              >
                <Heart
                  className="w-4 h-4"
                  fill={wishlisted ? 'currentColor' : 'none'}
                />
                <span className="hidden sm:inline">
                  {wishlisted ? 'Saved' : 'Wishlist'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isOut}
                onClick={handleBuyNow}
                className="btn-dusty-rose w-full py-3.5 disabled:opacity-50 text-xs font-semibold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
              >
                Buy Now (Prepaid)
              </button>

              <a
                href={buildWhatsAppUrl(config.contact.whatsapp, whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 bg-[#F3E9D9] border border-[#34291F] text-[#34291F] hover:bg-[#34291F] hover:text-[#F3E9D9] text-xs font-semibold tracking-[0.18em] uppercase rounded-[4px] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Ask Styling Concierge</span>
              </a>
            </div>
          </div>

          {/* Care Note & Assurance */}
          <div className="pt-4 border-t border-[#34291F]/15 space-y-2.5 text-xs text-[#34291F]/85 leading-relaxed">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#34291F] shrink-0 mt-0.5" />
              <p>{product.careNote || STANDARD_CARE_NOTE}</p>
            </div>
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#34291F] shrink-0 mt-0.5" />
              <p>
                Dispatched from ANJALI JEWELS, Janakpuri, New Delhi. Use
                privilege code <strong className="text-[#34291F]">AJ ROYAL</strong>{' '}
                at checkout for 5% off.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Related Creations */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#B89A62]/40">
          <div className="mb-7">
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#B89A62] mb-1">
              YOU MAY ALSO ADMIRE
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#34291F]">
              More in {product.category}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Size Lightbox Viewer */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#34291F]/92 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close full-size viewer"
            className="absolute top-5 right-5 w-10 h-10 rounded-[4px] bg-[#F3E9D9]/15 hover:bg-[#D9A69A] text-[#F3E9D9] hover:text-[#34291F] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={product.imageUrl}
            alt={product.name}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
