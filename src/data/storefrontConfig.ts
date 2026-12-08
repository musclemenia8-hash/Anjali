import type { StorefrontConfig } from '../types';

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  announcementText: 'COMPLIMENTARY INSURED SHIPPING ACROSS INDIA',
  heroSlides: [
    {
      id: 'hero-1',
      mediaType: 'video',
      videoUrl: '/assets/aistudio/VID-20261205-WA0164_08d1c92a.mp4',
      imageUrl: '/assets/aistudio/1796489557631_d0464254.jpg',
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
      videoUrl: '/assets/aistudio/VID-20261130-WA0007_d841b407.mp4',
      imageUrl: '/assets/aistudio/1796489557545_f83e337c.jpg',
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
      videoUrl: '/assets/aistudio/VN20261207_144945_2d1090bd.mp4',
      imageUrl: '/assets/aistudio/1796489557579_d735b769.jpg',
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
      videoUrl: '/assets/aistudio/VID-20261205-WA0185_ca0dbbfd.mp4',
      imageUrl: '/assets/aistudio/1796489557264_c8f89dae.jpg',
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
