import React from 'react';
import {
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_LOGO_URL } from '../data/catalogue';
import { buildWhatsAppUrl } from '../data/storefrontConfig';

export const Footer: React.FC = () => {
  const { config, navigate, navigateByDestination } = useStore();
  const { contact } = config;

  return (
    <footer className="w-full bg-gradient-to-b from-[#3E271A] via-[#342015] to-[#291810] text-[#F6ECE0] border-t border-[#C8AA72]/45 mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-36 sm:pb-32 space-y-10">
        {/* 4 Clickable Boutique Concierge Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <a
            href={buildWhatsAppUrl(
              contact.whatsapp,
              'Hello ANJALI JEWELS, I would like assistance with your jewellery collections.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-lg bg-[#F6ECE0]/6 border border-[#C8AA72]/35 hover:border-[#D9A69A] transition-colors flex items-center gap-3.5"
          >
            <MessageCircle className="w-5 h-5 text-[#D9A69A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#F6ECE0]/70">
                WhatsApp Concierge
              </p>
              <p className="text-sm font-medium text-[#F6ECE0] tabular-nums truncate">
                {contact.whatsapp}
              </p>
            </div>
          </a>

          <a
            href={`tel:${contact.phone.replace(/\s+/g, '')}`}
            className="p-4 rounded-lg bg-[#F6ECE0]/6 border border-[#C8AA72]/35 hover:border-[#D9A69A] transition-colors flex items-center gap-3.5"
          >
            <Phone className="w-5 h-5 text-[#D9A69A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#F6ECE0]/70">
                Direct Boutique Call
              </p>
              <p className="text-sm font-medium text-[#F6ECE0] tabular-nums truncate">
                {contact.phone}
              </p>
            </div>
          </a>

          <a
            href={`mailto:${contact.email}`}
            className="p-4 rounded-lg bg-[#F6ECE0]/6 border border-[#C8AA72]/35 hover:border-[#D9A69A] transition-colors flex items-center gap-3.5"
          >
            <Mail className="w-5 h-5 text-[#D9A69A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#F6ECE0]/70">
                Official Email
              </p>
              <p className="text-sm font-medium text-[#F6ECE0] truncate">
                {contact.email}
              </p>
            </div>
          </a>

          <a
            href={contact.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-lg bg-[#F6ECE0]/6 border border-[#C8AA72]/35 hover:border-[#D9A69A] transition-colors flex items-center gap-3.5"
          >
            <Instagram className="w-5 h-5 text-[#D9A69A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#F6ECE0]/70">
                Instagram Showcase
              </p>
              <p className="text-sm font-medium text-[#F6ECE0] truncate">
                {contact.instagramHandle}
              </p>
            </div>
          </a>
        </div>

        {/* Footer Brand & Link Columns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6 border-t border-[#C8AA72]/25">
          {/* Brand Bio with Original Proportional Logo */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="h-16 sm:h-[72px] aspect-[1280/871] rounded-[4px] overflow-hidden border border-[#C8AA72]/75 shrink-0 shadow-sm">
                <img
                  src={BRAND_LOGO_URL}
                  alt="ANJALI JEWELS Official Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="font-serif text-2xl font-semibold tracking-[0.14em] text-[#F3E9D9]">
                  ANJALI JEWELS
                </p>
                <p className="text-[10px] tracking-[0.24em] uppercase text-[#B89A62] mt-0.5">
                  PREMIUM ARTIFICIAL &amp; IMITATION JEWELLERY
                </p>
              </div>
            </div>
            <p className="text-xs text-[#F3E9D9]/80 leading-relaxed max-w-sm">
              Curated Bridal Sets, Royal Kundan, Polki-Inspired, Temple Jewellery,
              Chokers, Bangles, and Statement Earrings—presented with timeless
              Indian elegance.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#F3E9D9]/85">
              <MapPin className="w-4 h-4 text-[#D9A69A] shrink-0" />
              <span>{contact.address}</span>
            </div>
          </div>

          {/* Collections */}
          <div className="md:col-span-3 space-y-2.5">
            <p className="text-[11px] font-semibold tracking-[0.24em] uppercase text-[#B89A62] mb-3">
              COLLECTIONS
            </p>
            {[
              {
                label: 'Bridal Jewellery Sets',
                dest: 'category:Bridal Jewellery Sets',
              },
              {
                label: 'Royal Kundan Jewellery',
                dest: 'category:Royal Kundan Jewellery',
              },
              {
                label: 'Polki-Inspired Jewellery',
                dest: 'category:Polki-Inspired Jewellery',
              },
              {
                label: 'Temple Jewellery',
                dest: 'category:Temple Jewellery',
              },
              { label: 'Choker Sets', dest: 'category:Choker Sets' },
              { label: 'Earrings & Bangles', dest: 'category:Earrings' },
            ].map((item) => (
              <button
                key={item.dest}
                type="button"
                onClick={() => navigateByDestination(item.dest)}
                className="block text-left text-xs text-[#F3E9D9]/80 hover:text-[#D9A69A] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Client Care */}
          <div className="md:col-span-3 space-y-2.5">
            <p className="text-[11px] font-semibold tracking-[0.24em] uppercase text-[#B89A62] mb-3">
              CLIENT CARE
            </p>
            {(
              [
                { label: 'About ANJALI JEWELS', page: 'about' },
                { label: 'Heritage Chronicle', page: 'heritage' },
                { label: 'Shipping & COD Info', page: 'shipping' },
                { label: 'WhatsApp Ordering', page: 'whatsapp-ordering' },
                { label: 'FAQ & Jewellery Care', page: 'faq' },
                { label: 'Contact Boutique', page: 'contact' },
              ] as const
            ).map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => navigate({ type: 'info', page: item.page })}
                className="block text-left text-xs text-[#F3E9D9]/80 hover:text-[#D9A69A] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Policies & Portal */}
          <div className="md:col-span-2 space-y-2.5">
            <p className="text-[11px] font-semibold tracking-[0.24em] uppercase text-[#B89A62] mb-3">
              POLICIES
            </p>
            {(
              [
                { label: 'Privacy Policy', page: 'privacy' },
                { label: 'Terms & Conditions', page: 'terms' },
                { label: 'Return & Exchange', page: 'returns' },
              ] as const
            ).map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => navigate({ type: 'info', page: item.page })}
                className="block text-left text-xs text-[#F3E9D9]/80 hover:text-[#D9A69A] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate({ type: 'account', tab: 'track' })}
              className="block text-left text-xs text-[#F3E9D9]/80 hover:text-[#D9A69A] transition-colors cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate({ type: 'admin' })}
              className="inline-flex items-center gap-1.5 text-left text-xs text-[#D9A69A] hover:text-[#F3E9D9] pt-1 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Atelier</span>
            </button>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-6 border-t border-[#B89A62]/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#F3E9D9]/65">
          <p>© {new Date().getFullYear()} ANJALI JEWELS. All rights reserved.</p>
          <p>
            Curated Artificial &amp; Imitation Jewellery · Janakpuri, New Delhi
          </p>
        </div>
      </div>
    </footer>
  );
};
