import React from 'react';
import { Eye, Heart, Play, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import { formatINR } from '../data/storefrontConfig';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'featured';
}

const ProductCardBase: React.FC<ProductCardProps> = ({ product }) => {
  const {
    navigate,
    addToCart,
    isWishlisted,
    toggleWishlist,
    getApprovedVideosForProduct,
  } = useStore();

  const wishlisted = isWishlisted(product.id);
  const approvedVideos = getApprovedVideosForProduct(product.id);
  const hasRealDiscount =
    product.originalPrice > product.sellingPrice && product.discountPercent > 0;
  const isOut = product.availability === 'out_of_stock';
  const optimizedImg = toOptimizedImageUrl(product.imageUrl);

  return (
    <article className="group bg-[#F7EEE0] border border-[#B08B4F]/45 rounded-xl overflow-hidden flex flex-col hover:border-[#B08B4F] transition-colors duration-200 shadow-[0_2px_10px_rgba(30,18,11,0.06)]">
      {/* Image Frame */}
      <div className="relative aspect-[4/5] bg-[#EADBC8] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate({ type: 'product', productId: product.id })}
          className="block w-full h-full cursor-pointer"
          aria-label={`View ${product.name}`}
        >
          <img
            src={optimizedImg}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </button>

        {/* Subtle Top-Left Single Status Indicator */}
        {isOut ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#1E120B]/88 text-[#F7EEE0] text-[10px] font-semibold tracking-[0.16em] uppercase rounded-[4px]">
            Sold Out
          </span>
        ) : hasRealDiscount ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#5E1928] text-[#F7EEE0] text-[10px] font-semibold tracking-[0.14em] uppercase rounded-[4px] tabular-nums">
            {Math.round(
              ((product.originalPrice - product.sellingPrice) /
                product.originalPrice) *
                100
            )}
            % Off
          </span>
        ) : null}

        {/* Subtle Video Indicator ONLY when an approved, matched video exists */}
        {approvedVideos.length > 0 && (
          <button
            type="button"
            onClick={() =>
              navigate({ type: 'product', productId: product.id })
            }
            aria-label={`Watch approved product video for ${product.name}`}
            className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#1E120B]/85 border border-[#B08B4F]/70 text-[#F7EEE0] text-[10px] font-semibold tracking-[0.14em] uppercase hover:bg-[#5E1928] transition-colors cursor-pointer"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
            <span>Video</span>
          </button>
        )}

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
          aria-label={
            wishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
            wishlisted
              ? 'bg-[#5E1928] border-[#5E1928] text-[#F7EEE0]'
              : 'bg-[#F7EEE0]/92 border-[#B08B4F]/50 text-[#1E120B] hover:border-[#1E120B]'
          }`}
        >
          <Heart
            className="w-4 h-4"
            strokeWidth={1.8}
            fill={wishlisted ? 'currentColor' : 'none'}
          />
        </button>
      </div>

      {/* Product Details */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#5E1928] truncate">
            {product.category}
          </p>
          <button
            type="button"
            onClick={() => navigate({ type: 'product', productId: product.id })}
            className="block text-left w-full cursor-pointer"
          >
            <h3 className="font-serif text-[19px] sm:text-[20px] font-bold text-[#1E120B] leading-snug line-clamp-1 group-hover:text-[#5E1928] transition-colors">
              {product.name}
            </h3>
          </button>

          {/* Price */}
          <div className="flex items-baseline gap-2 pt-1 tabular-nums">
            <span className="text-[16px] font-bold text-[#1E120B]">
              {formatINR(product.sellingPrice)}
            </span>
            {hasRealDiscount && (
              <span className="text-xs text-[#6B5444] line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#B08B4F]/25">
          <button
            type="button"
            disabled={isOut}
            onClick={() => addToCart(product, 1)}
            className="btn-dusty-rose py-2.5 px-2.5 disabled:opacity-45 text-[11px] font-semibold tracking-[0.12em] uppercase rounded-[6px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Add to Bag</span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ type: 'product', productId: product.id })}
            className="py-2.5 px-2.5 bg-[#EDE1CE] border border-[#B08B4F]/60 text-[#1E120B] hover:border-[#1E120B] text-[11px] font-semibold tracking-[0.12em] uppercase rounded-[6px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>View</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export const ProductCard = React.memo(ProductCardBase);
