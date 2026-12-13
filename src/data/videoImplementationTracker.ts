export type VideoImplementationStatus =
  | 'Pending'
  | 'Received'
  | 'Implemented'
  | 'Verified'
  | 'Protected';

export interface VideoPlacementRecord {
  slotId: string;
  section: string;
  expectedDuration: string;
  aspectRatio: string;
  videoFile: string;
  status: VideoImplementationStatus;
  notes: string;
}

export const VIDEO_IMPLEMENTATION_TRACKER: VideoPlacementRecord[] = [
  {
    slotId: 'hero-position-1',
    section: 'Hero Section — Position 1 (6s Auto-Slide)',
    expectedDuration: '5.27s source · 6s slide cycle',
    aspectRatio: '9:16 (720×1280 stream / 1188×2112 source)',
    videoFile: '/assets/aistudio/VN20261211_110650_e69331d8.mp4',
    status: 'Verified',
    notes:
      'Pearl & Kundan Bridal Grace video in true 9:16 frame with faststart stream and 650ms crossfade.',
  },
  {
    slotId: 'hero-position-2',
    section: 'Hero Section — Position 2 (6s Auto-Slide)',
    expectedDuration: '13.00s source · 6s slide cycle',
    aspectRatio: '9:16 (720×1280 stream / 1188×2112 source)',
    videoFile: '/assets/aistudio/VN20261211_111154_60274b03.mp4',
    status: 'Verified',
    notes:
      'Diamond & Ruby Evening Radiance video in true 9:16 frame with faststart stream and 650ms crossfade.',
  },
  {
    slotId: 'hero-position-3',
    section: 'Hero Section — Position 3 (6s Auto-Slide)',
    expectedDuration: '8.75s source · 6s slide cycle',
    aspectRatio: '9:16 (720×1280 stream / 1188×2112 source)',
    videoFile: '/assets/aistudio/VN20261211_111128_62442d34.mp4',
    status: 'Verified',
    notes:
      'Crystal & Emerald AD Teardrop Elegance video in true 9:16 frame with faststart stream and 650ms crossfade.',
  },
  {
    slotId: 'hero-position-4',
    section: 'Hero Section — Position 4 (6s Auto-Slide)',
    expectedDuration: '10.00s source · 6s slide cycle',
    aspectRatio: '9:16 (720×1280 stream / 1188×2112 source)',
    videoFile: '/assets/aistudio/VN20261211_111252_2cc265a1.mp4',
    status: 'Verified',
    notes:
      'Newly supplied Lakshmi Mata Antique Temple Couture video integrated in Hero Position 4; loops smoothly back to Hero 1.',
  },
  {
    slotId: 'homepage-slot-1-featured',
    section: 'Homepage Video 1 — Featured Masterpieces (Between Shop by Category & New Arrivals)',
    expectedDuration: '5.27s loop',
    aspectRatio: '9:16',
    videoFile: '/assets/aistudio/VN20261211_110650_e69331d8.mp4',
    status: 'Verified',
    notes: 'Reuses Hero Video 1 in consistent 9:16 lazy-loaded container.',
  },
  {
    slotId: 'homepage-slot-2-new-arrivals',
    section: 'Homepage Video 2 — New Arrivals',
    expectedDuration: '13.00s loop',
    aspectRatio: '9:16',
    videoFile: '/assets/aistudio/VN20261211_111154_60274b03.mp4',
    status: 'Verified',
    notes: 'Reuses Hero Video 2 in consistent 9:16 lazy-loaded container.',
  },
  {
    slotId: 'homepage-slot-3-best-sellers',
    section: 'Homepage Video 3 — Before Best Sellers',
    expectedDuration: '8.75s loop',
    aspectRatio: '9:16',
    videoFile: '/assets/aistudio/VN20261211_111128_62442d34.mp4',
    status: 'Verified',
    notes: 'Reuses Hero Video 3 in consistent 9:16 lazy-loaded container.',
  },
  {
    slotId: 'homepage-slot-4-royal-lookbook',
    section: 'Homepage Video 4 — Royal Lookbook (Pre-Footer Editorial Showcase)',
    expectedDuration: '10.00s loop',
    aspectRatio: '9:16',
    videoFile: '/assets/aistudio/VN20261211_111252_2cc265a1.mp4',
    status: 'Verified',
    notes: 'Reuses Hero Video 4 in consistent 9:16 lazy-loaded container.',
  },
  {
    slotId: 'product-section-videos',
    section: 'All Product-Section Videos (35 Products)',
    expectedDuration: 'Existing catalogue',
    aspectRatio: 'Existing mapping',
    videoFile: 'src/data/initialVideos.ts (untouched)',
    status: 'Protected',
    notes:
      'All existing product videos, images, names, prices, and descriptions remain 100% untouched.',
  },
];
