import type { StorefrontConfig } from '../types';

export interface ShowcaseVideoAsset {
  id: string;
  label: string;
  heroStreamUrl: string;
  heroMobileUrl: string;
  streamUrl: string;
  lowBandwidthUrl: string;
  sourceUrl: string;
  posterWebpUrl: string;
  durationSec: number;
  aspectRatio: '9:16';
}

/**
 * The 4 official supplied ANJALI JEWELS hero showcase videos (all native 9:16).
 * Hero Banner uses dedicated 7.08–7.17s zero-B-frame, pure 24.000fps CFR streams
 * (~1.99 MB Full HD 1080×1920 High@4.0 on desktop, ~1.05 MB HD 720×1280 Main@3.1 on mobile,
 * moov at byte 36) engineered for zero duplicate-frame judder and instant hardware decode.
 * Full-duration HD streams remain preserved for below-the-fold lookbook showcases.
 */
export const HERO_SHOWCASE_VIDEOS: readonly ShowcaseVideoAsset[] = [
  {
    id: 'hero-1',
    label: 'Pearl & Kundan Bridal Grace',
    heroStreamUrl: '/uploads/videos/hero/hero-1-butter.mp4',
    heroMobileUrl: '/uploads/videos/hero/hero-1-butter-mobile.mp4',
    streamUrl: '/uploads/videos/hero/hero-1-hd.mp4?v=3',
    lowBandwidthUrl: '/uploads/videos/hero/hero-1-hd-lite.mp4?v=3',
    sourceUrl: '/assets/aistudio/VN20261211_110650_e69331d8.mp4',
    posterWebpUrl: '/uploads/videos/hero/hero-1-poster-hd.webp',
    durationSec: 7.08,
    aspectRatio: '9:16',
  },
  {
    id: 'hero-2',
    label: 'Diamond & Ruby Evening Radiance',
    heroStreamUrl: '/uploads/videos/hero/hero-2-butter.mp4',
    heroMobileUrl: '/uploads/videos/hero/hero-2-butter-mobile.mp4',
    streamUrl: '/uploads/videos/hero/hero-2-hd.mp4?v=3',
    lowBandwidthUrl: '/uploads/videos/hero/hero-2-hd-lite.mp4?v=3',
    sourceUrl: '/assets/aistudio/VN20261211_111154_60274b03.mp4',
    posterWebpUrl: '/uploads/videos/hero/hero-2-poster-hd.webp',
    durationSec: 7.17,
    aspectRatio: '9:16',
  },
  {
    id: 'hero-3',
    label: 'Crystal & AD Teardrop Elegance',
    heroStreamUrl: '/uploads/videos/hero/hero-3-butter.mp4',
    heroMobileUrl: '/uploads/videos/hero/hero-3-butter-mobile.mp4',
    streamUrl: '/uploads/videos/hero/hero-3-hd.mp4?v=3',
    lowBandwidthUrl: '/uploads/videos/hero/hero-3-hd-lite.mp4?v=3',
    sourceUrl: '/assets/aistudio/VN20261211_111128_62442d34.mp4',
    posterWebpUrl: '/uploads/videos/hero/hero-3-poster-hd.webp',
    durationSec: 7.17,
    aspectRatio: '9:16',
  },
  {
    id: 'hero-4',
    label: 'Lakshmi Mata Antique Temple Couture',
    heroStreamUrl: '/uploads/videos/hero/hero-4-butter.mp4',
    heroMobileUrl: '/uploads/videos/hero/hero-4-butter-mobile.mp4',
    streamUrl: '/uploads/videos/hero/hero-4-hd.mp4?v=3',
    lowBandwidthUrl: '/uploads/videos/hero/hero-4-hd-lite.mp4?v=3',
    sourceUrl: '/assets/aistudio/VN20261211_111252_2cc265a1.mp4',
    posterWebpUrl: '/uploads/videos/hero/hero-4-poster-hd.webp',
    durationSec: 7.17,
    aspectRatio: '9:16',
  },
] as const;

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  announcementText: 'PREPAID ORDERS ONLY · INSURED PAN-INDIA SHIPPING ₹100 FLAT',
  heroSlides: [
    {
      id: 'hero-1',
      mediaType: 'video',
      videoUrl: HERO_SHOWCASE_VIDEOS[0].heroStreamUrl,
      lowBandwidthVideoUrl: HERO_SHOWCASE_VIDEOS[0].heroMobileUrl,
      sourceVideoUrl: HERO_SHOWCASE_VIDEOS[0].streamUrl,
      posterWebpUrl: HERO_SHOWCASE_VIDEOS[0].posterWebpUrl,
      imageUrl: '/uploads/images/webp/1796489557631_d0464254.webp',
      subjectFocusY: 50,
      bottomCropPercent: 0,
      eyebrow: 'THE ROYAL SIGNATURE',
      title: 'Pearl & Kundan Bridal Grace',
      subtitle:
        'Hand-curated pearl Kundan chokers and jhumkas for timeless festive elegance.',
      ctaLabel: 'EXPLORE KUNDAN SETS',
      destination: 'category:Royal Kundan Jewellery',
    },
    {
      id: 'hero-2',
      mediaType: 'video',
      videoUrl: HERO_SHOWCASE_VIDEOS[1].heroStreamUrl,
      lowBandwidthVideoUrl: HERO_SHOWCASE_VIDEOS[1].heroMobileUrl,
      sourceVideoUrl: HERO_SHOWCASE_VIDEOS[1].streamUrl,
      posterWebpUrl: HERO_SHOWCASE_VIDEOS[1].posterWebpUrl,
      imageUrl: '/uploads/images/webp/1796489557545_f83e337c.webp',
      subjectFocusY: 50,
      bottomCropPercent: 0,
      eyebrow: 'CRIMSON AFFAIR SIGNATURE',
      title: 'Diamond & Ruby Evening Radiance',
      subtitle:
        'Luminous diamond and crimson-stone collars crafted for grand evening soirées.',
      ctaLabel: 'EXPLORE STATEMENT SETS',
      destination: 'category:Statement Jewellery',
    },
    {
      id: 'hero-3',
      mediaType: 'video',
      videoUrl: HERO_SHOWCASE_VIDEOS[2].heroStreamUrl,
      lowBandwidthVideoUrl: HERO_SHOWCASE_VIDEOS[2].heroMobileUrl,
      sourceVideoUrl: HERO_SHOWCASE_VIDEOS[2].streamUrl,
      posterWebpUrl: HERO_SHOWCASE_VIDEOS[2].posterWebpUrl,
      imageUrl: '/uploads/images/webp/1796489557579_d735b769.webp',
      subjectFocusY: 50,
      bottomCropPercent: 0,
      eyebrow: 'CONTEMPORARY RADIANCE',
      title: 'Crystal & AD Teardrop Elegance',
      subtitle:
        'Emerald-accented AD teardrop collars and matching drops for modern evening grace.',
      ctaLabel: 'EXPLORE CHOKER SETS',
      destination: 'category:Choker Sets',
    },
    {
      id: 'hero-4',
      mediaType: 'video',
      videoUrl: HERO_SHOWCASE_VIDEOS[3].heroStreamUrl,
      lowBandwidthVideoUrl: HERO_SHOWCASE_VIDEOS[3].heroMobileUrl,
      sourceVideoUrl: HERO_SHOWCASE_VIDEOS[3].streamUrl,
      posterWebpUrl: HERO_SHOWCASE_VIDEOS[3].posterWebpUrl,
      imageUrl: '/uploads/images/webp/1796489557264_c8f89dae.webp',
      subjectFocusY: 50,
      bottomCropPercent: 0,
      eyebrow: 'DIVINE TEMPLE HERITAGE',
      title: 'Lakshmi Mata Antique Temple Couture',
      subtitle:
        'Sacred antique gold-tone Lakshmi motifs crafted for timeless bridal grandeur.',
      ctaLabel: 'EXPLORE TEMPLE JEWELLERY',
      destination: 'category:Heavy Temple Jewellery',
    },
  ],
  promoBanner1: {
    eyebrow: 'PRIVILEGE OFFER',
    headline: 'Celebrate Every Moment with Timeless Elegance.',
    supportingText:
      'Use boutique privilege code AJ ROYAL at checkout to enjoy an exclusive 5% courtesy saving across all ANJALI JEWELS collections.',
    code: 'AJ ROYAL',
    ctaLabel: 'EXPLORE JEWELLERY',
    destination: 'all',
  },
  promoBanner2: {
    eyebrow: 'BRIDAL TROUSSEAU CONCIERGE',
    headline: 'Personal Styling for Weddings & Celebrations',
    supportingText:
      'Matching a bridal lehenga or heritage silk saree? Connect directly with our Janakpuri, New Delhi boutique team for curated styling recommendations.',
    ctaLabel: 'BOUTIQUE CONCIERGE',
    destination: 'info:contact',
  },
  discountCodes: [
    {
      code: 'AJ ROYAL',
      discountPercent: 5,
      active: true,
      description: 'Boutique Privilege 5% Courtesy Offer',
    },
  ],
  contact: {
    email: 'anjalijewels04@gmail.com',
    whatsapp: '+91 93198 62576',
    phone: '+91 93198 62576',
    address: 'Janakpuri, New Delhi, India',
    instagramHandle: '@anjaliijewels',
    instagramUrl: 'https://www.instagram.com/anjaliijewels',
  },
};

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const normalized =
    digits.length === 10 ? `91${digits}` : digits || '919319862576';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface PrepaidOrderMessageInput {
  orderId: string;
  customerName: string;
  mobile: string;
  houseFlat: string;
  streetLocality: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  deliveryInstructions?: string;
  items: Array<{
    name: string;
    quantity: number;
    sellingPrice: number;
  }>;
  subtotal: number;
  discountCode?: string;
  discountAmount?: number;
  shippingCharge: number;
  totalAmount: number;
}

export function buildPrepaidWhatsAppOrderMessage(
  order: PrepaidOrderMessageInput
): string {
  const formatAmount = (val: number) =>
    Math.round(Number.isFinite(val) ? val : 0).toLocaleString('en-IN');

  const addressParts = [
    order.houseFlat.trim(),
    order.streetLocality.trim(),
    order.landmark?.trim(),
    `${order.city.trim()}, ${order.state.trim()} - ${order.pinCode.trim()}`,
  ].filter(Boolean);

  const addressBlock = order.deliveryInstructions?.trim()
    ? `${addressParts.join(', ')}\nNote: ${order.deliveryInstructions.trim()}`
    : addressParts.join(', ');

  const productBlocks = order.items
    .map((item, idx) =>
      [
        `Product ${idx + 1}: ${item.name}`,
        `Quantity: ${item.quantity}`,
        `Price: ₹${formatAmount(item.sellingPrice)}`,
      ].join('\n')
    )
    .join('\n\n');

  const paymentLines = [
    `Product Subtotal: ₹${formatAmount(order.subtotal)}`,
  ];

  if (order.discountAmount && order.discountAmount > 0) {
    paymentLines.push(
      `Privilege Discount${
        order.discountCode ? ` (${order.discountCode})` : ''
      }: -₹${formatAmount(order.discountAmount)}`
    );
  }

  paymentLines.push(
    `Shipping Charges: ₹${formatAmount(order.shippingCharge)}`,
    `FINAL ORDER AMOUNT: ₹${formatAmount(order.totalAmount)}`,
    '',
    'Order Type: PREPAID'
  );

  return [
    'NEW PREPAID ORDER',
    '',
    `Order Reference: ${order.orderId}`,
    '',
    'CUSTOMER DETAILS',
    `Name: ${order.customerName.trim()}`,
    `Phone: ${order.mobile.trim()}`,
    '',
    'DELIVERY ADDRESS',
    addressBlock,
    '',
    'ORDER DETAILS',
    productBlocks,
    '',
    'PAYMENT SUMMARY',
    ...paymentLines,
    '',
    'Please confirm this order and share the applicable prepaid payment instructions.',
  ].join('\n');
}
