import type { StorefrontConfig } from '../types';

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  announcementText: 'INSURED PAN-INDIA SHIPPING ₹100 FLAT · ONLINE & COD (₹100 ADVANCE)',
  heroSlides: [
    {
      id: 'hero-1',
      mediaType: 'video',
      videoUrl: '/uploads/videos/hero/hero-1.mp4',
      videoWebmUrl: '/uploads/videos/hero/hero-1.webm',
      posterWebpUrl: '/uploads/videos/hero/hero-1-poster.webp',
      imageUrl: '/uploads/images/webp/1796489557631_d0464254.webp',
      subjectFocusY: 36,
      bottomCropPercent: 0,
      eyebrow: 'THE ROYAL SIGNATURE',
      title: 'Pearl & Kundan Bridal Grace',
      subtitle:
        'Unveil hand-curated pearl Kundan chokers, jhumkas, and ceremonial sets designed to illuminate every festive celebration.',
      ctaLabel: 'EXPLORE KUNDAN SETS',
      destination: 'category:Royal Kundan Jewellery',
    },
    {
      id: 'hero-2',
      mediaType: 'video',
      videoUrl: '/uploads/videos/hero/hero-2.mp4',
      videoWebmUrl: '/uploads/videos/hero/hero-2.webm',
      posterWebpUrl: '/uploads/videos/hero/hero-2-poster.webp',
      imageUrl: '/uploads/images/webp/1796489557545_f83e337c.webp',
      subjectFocusY: 40,
      bottomCropPercent: 0,
      eyebrow: 'POLKI-INSPIRED COUTURE',
      title: 'Emerald & Polki Royal Splendour',
      subtitle:
        'Regal uncut-style emerald chokers and chandelier drops crafted for bridal receptions and grand soirées.',
      ctaLabel: 'EXPLORE POLKI SETS',
      destination: 'category:Polki-Inspired Jewellery',
    },
    {
      id: 'hero-3',
      mediaType: 'video',
      videoUrl: '/uploads/videos/hero/hero-3.mp4',
      videoWebmUrl: '/uploads/videos/hero/hero-3.webm',
      posterWebpUrl: '/uploads/videos/hero/hero-3-poster.webp',
      imageUrl: '/uploads/images/webp/1796489557579_d735b769.webp',
      subjectFocusY: 42,
      bottomCropPercent: 0,
      eyebrow: 'CONTEMPORARY RADIANCE',
      title: 'Crystal & AD Teardrop Elegance',
      subtitle:
        'Delicate champagne-gold crystal collars and shimmering drops tailored for modern evening ensembles.',
      ctaLabel: 'EXPLORE CHOKER SETS',
      destination: 'category:Choker Sets',
    },
    {
      id: 'hero-4',
      mediaType: 'video',
      videoUrl: '/uploads/videos/hero/hero-4.mp4',
      videoWebmUrl: '/uploads/videos/hero/hero-4.webm',
      posterWebpUrl: '/uploads/videos/hero/hero-4-poster.webp',
      imageUrl: '/uploads/images/webp/1796489557264_c8f89dae.webp',
      subjectFocusY: 40,
      bottomCropPercent: 0,
      eyebrow: 'DIVINE TEMPLE HERITAGE',
      title: 'Lakshmi Mata Antique Temple Couture',
      subtitle:
        'Sacred antique gold-tone Lakshmi motifs set with ruby and emerald accents for timeless bridal grandeur.',
      ctaLabel: 'EXPLORE TEMPLE JEWELLERY',
      destination: 'category:Temple Jewellery',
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
      'Matching a bridal lehenga or heritage silk saree? Connect directly with our Janakpuri, New Delhi boutique team on WhatsApp for curated recommendations.',
    ctaLabel: 'WHATSAPP CONCIERGE',
    destination: 'info:whatsapp-ordering',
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
