import React, { useState } from 'react';
import { Heart, Play, ShoppingBag, X, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/storefrontConfig';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'featured';
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  variant = 'default',
}) => {
  const {
    addToCart,
    isWishlisted,
    toggleWishlist,
    getApprovedVideosForProduct,
    navigate,
  } = useStore();
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const computedDiscount =
    product.originalPrice > product.sellingPrice && product.originalPrice > 0
      ? Math.round(
          ((product.originalPrice - product.sellingPrice) /
            product.originalPrice) *
            100
        )
      : 0;
  const hasRealDiscount =
    product.originalPrice > product.sellingPrice && computedDiscount > 0;
  const isOut = product.availability === 'out_of_stock';
  const approvedVideos = getApprovedVideosForProduct(product.id);
  const primaryVideo = approvedVideos[0] || null;

  const handleBuyNow = () => {
    if (isOut) return;
    addToCart(product, 1);
    navigate({ type: 'checkout' });
  };

  return (
    <>
      <article
        className={`group bg-blush-peach-banner border border-[#B08B4F]/55 rounded-xl overflow-hidden flex flex-col transition-all duration-300 hover:border-[#5E1928]/70 hover:-translate-y-0.5 ${
          variant === 'featured'
            ? 'shadow-[0_8px_24px_rgba(30,18,11,0.12)]'
            : 'shadow-[0_5px_18px_rgba(30,18,11,0.09)]'
        }`}
      >
        {/* Clean Jewellery Photograph — Main Visual Focus */}
        <div
          className={`relative overflow-hidden bg-[#2E1910]/10 ${
            variant === 'featured' ? 'aspect-[4/3]' : 'aspect-[4/5]'
          }`}
        >
          <button
            type="button"
            onClick={() =>
              navigate({ type: 'product', productId: product.id })
            }
            className="block w-full h-full cursor-pointer"
          >
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03] ${
                variant === 'featured' ? 'object-[50%_46%]' : 'object-center'
              }`}
            />
          </button>

          {/* Subtle Play Video Indicator ONLY when an approved product video exists */}
          {primaryVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setVideoModalOpen(true);
              }}
              aria-label={`Preview video for ${product.name}`}
              title="Watch product video"
              className="absolute bottom-3 left-3 px-2.5 py-1.5 rounded-[5px] bg-[#1E120B]/85 hover:bg-[#5E1928] border border-[#C4A265]/65 text-[#FFFBF4] text-[10px] font-bold tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current text-[#F2D6DA]" />
              <span>Video</span>
            </button>
          )}

          {/* Out-of-Stock Indicator */}
          {isOut && (
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-[5px] bg-[#1E120B]/92 text-[#FFFBF4] text-[10px] font-bold uppercase tracking-[0.16em]">
              Unavailable
            </span>
          )}
        </div>

        {/* Glossy Shining Peach-Rose Product Information Panel */}
        <div className="p-4 sm:p-5 bg-blush-peach-banner flex-1 flex flex-col justify-between gap-3.5 border-t border-[#B08B4F]/40">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#5E1928] truncate">
              {product.category}
            </p>
            <button
              type="button"
              onClick={() =>
                navigate({ type: 'product', productId: product.id })
              }
              className="text-left block w-full mt-1 cursor-pointer"
            >
              <h3
                className={`font-serif font-bold text-[#1E120B] group-hover:text-[#5E1928] transition-colors leading-snug ${
                  variant === 'featured'
                    ? 'text-[22px] sm:text-[24px]'
                    : 'text-[20px] sm:text-[22px]'
                }`}
              >
                {product.name}
              </h3>
            </button>
            {variant === 'featured' && (
              <p className="mt-1.5 text-[13px] sm:text-sm font-medium text-[#3D251C] leading-relaxed line-clamp-2">
                {product.shortDescription}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-[#B08B4F]/40 space-y-3">
            {/* Prominent Discounted Selling Price + Aligned Original Price Strikethrough + Exact % OFF */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
              <div className="flex items-baseline gap-2.5">
                <span className="text-[20px] sm:text-[22px] font-extrabold text-[#1E120B] leading-none">
                  {formatINR(product.sellingPrice)}
                </span>
                {hasRealDiscount && (
                  <span className="text-sm font-semibold text-[#5A3D31] line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                )}
              </div>
              {hasRealDiscount && (
                <span className="text-xs font-extrabold tracking-[0.08em] uppercase text-[#5E1928]">
                  {computedDiscount}% OFF
                </span>
              )}
            </div>

            {/* Three Functional Dark Maroon Shopping Buttons: Add to Cart, Wishlist, Buy Now */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => addToCart(product, 1)}
                  className="btn-maroon min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[6px] disabled:opacity-45 text-[11px] font-bold tracking-[0.08em] uppercase cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span>Add to Cart</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-pressed={wishlisted}
                  aria-label={
                    wishlisted
                      ? `Remove ${product.name} from Wishlist`
                      : `Save ${product.name} to Wishlist`
                  }
                  className="btn-maroon min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[6px] text-[11px] font-bold tracking-[0.08em] uppercase cursor-pointer whitespace-nowrap"
                >
                  <Heart
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    fill={wishlisted ? 'currentColor' : 'none'}
                  />
                  <span>{wishlisted ? 'Saved' : 'Wishlist'}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={isOut}
                onClick={handleBuyNow}
                className="btn-maroon w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[6px] disabled:opacity-45 text-xs font-bold tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Buy Now</span>
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* Instant Video Preview Modal (Approved Video Only) */}
      {videoModalOpen && primaryVideo && (
        <div
          className="fixed inset-0 z-50 bg-[#1E120B]/85 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Product video preview: ${product.name}`}
          onClick={() => setVideoModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#F8F1E6] border border-[#B08B4F]/65 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#EFE5D5] border-b border-[#B08B4F]/40 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#5E1928] truncate">
                  {product.code} · {product.category}
                </p>
                <p className="font-serif text-lg font-bold text-[#1E120B] truncate">
                  {product.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                aria-label="Close video preview"
                className="p-1.5 text-[#1E120B] hover:opacity-70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`bg-[#1E120B] max-h-[65vh] mx-auto overflow-hidden ${
                primaryVideo.displayAspectRatio === '1:1'
                  ? 'aspect-square'
                  : primaryVideo.displayAspectRatio === '3:4'
                    ? 'aspect-[3/4]'
                    : primaryVideo.displayAspectRatio === '9:16'
                      ? 'aspect-[9/16] max-w-[340px]'
                      : primaryVideo.displayAspectRatio === '16:9'
                        ? 'aspect-video'
                        : 'aspect-[4/5]'
              }`}
            >
              <video
                src={primaryVideo.croppedVideoUrl || primaryVideo.videoUrl}
                poster={primaryVideo.posterUrl || product.imageUrl}
                controls
                autoPlay
                playsInline
                preload="metadata"
                style={{
                  objectPosition: `${primaryVideo.subjectFocusX ?? 50}% ${
                    primaryVideo.subjectFocusY ?? 48
                  }%`,
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-4 bg-blush-peach-banner border-t border-[#B08B4F]/40 flex items-center justify-between gap-3">
              <div className="tabular-nums">
                <span className="text-lg font-extrabold text-[#1E120B]">
                  {formatINR(product.sellingPrice)}
                </span>
                {hasRealDiscount && (
                  <span className="ml-2 text-xs font-semibold text-[#5A3D31] line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => {
                    setVideoModalOpen(false);
                    handleBuyNow();
                  }}
                  className="btn-maroon px-4 py-2 rounded-[6px] text-xs font-bold tracking-[0.14em] uppercase cursor-pointer"
                >
                  Buy Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVideoModalOpen(false);
                    navigate({ type: 'product', productId: product.id });
                  }}
                  className="btn-royal-outline px-3.5 py-2 rounded-[6px] text-xs font-bold tracking-[0.14em] uppercase cursor-pointer"
                >
                  Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
