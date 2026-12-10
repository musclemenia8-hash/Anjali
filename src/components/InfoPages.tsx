import React from 'react';
import {
  ArrowLeft,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../data/storefrontConfig';
import type { InfoPageKey } from '../types';

interface InfoPagesProps {
  page: InfoPageKey;
}

export const InfoPages: React.FC<InfoPagesProps> = ({ page }) => {
  const { config, navigate, navigateByDestination } = useStore();
  const { contact } = config;

  const contentMap: Record<
    InfoPageKey,
    { eyebrow: string; title: string; sections: { heading?: string; body: string }[] }
  > = {
    about: {
      eyebrow: 'OUR BOUTIQUE',
      title: 'About ANJALI JEWELS',
      sections: [
        {
          body: 'ANJALI JEWELS celebrates timeless elegance through carefully curated artificial and imitation jewellery collections inspired by the beauty of Indian traditions.',
        },
        {
          heading: 'Curated Artificial & Imitation Luxury',
          body: 'Every piece in our collection—from bridal Kundan ensembles and Polki-inspired collars to sacred Temple Haars, sculptural bangles, and festive jhumkas—is selected for its visual richness, graceful proportions, and celebratory finish.',
        },
        {
          heading: 'Janakpuri, New Delhi Atelier',
          body: 'Operating from Janakpuri, New Delhi, we serve brides, wedding guests, and jewellery connoisseurs across India with insured pan-India shipping (fixed ₹100 per order) and personal WhatsApp styling assistance.',
        },
      ],
    },
    karigar: {
      eyebrow: 'ARTISTRY & DETAIL',
      title: 'Our Karigar Story',
      sections: [
        {
          body: 'Inspired by the enduring forms of Indian ornamental design—Kundan framing, temple relief work, pearl stringing, and enamel detailing—ANJALI JEWELS curates pieces that honor traditional visual language for modern celebrations.',
        },
        {
          heading: 'Thoughtful Finishing',
          body: 'Before any necklace set, bangle pair, or earring leaves our Janakpuri boutique, each clasp, stone setting, bead strand, and velvet presentation box is inspected carefully so it arrives celebration-ready.',
        },
      ],
    },
    'royal-collection': {
      eyebrow: 'THE ROYAL ARCHIVE',
      title: 'The Royal Collection',
      sections: [
        {
          body: 'Our Royal Collection brings together signature bridal sets, heirloom-inspired Kundan collars, layered Temple Haars, and statement evening pieces curated for weddings, receptions, and festive gatherings.',
        },
        {
          heading: 'Personal Bridal Assistance',
          body: 'Matching your jewellery with a bridal lehenga or silk saree? Connect directly with our boutique concierge on WhatsApp for close-up guidance and styling recommendations.',
        },
      ],
    },
    heritage: {
      eyebrow: 'THE HERITAGE CHRONICLE',
      title: 'Rooted in Centuries of Sacred Craftsmanship',
      sections: [
        {
          body: 'At ANJALI JEWELS, jewellery is more than an accessory. It is an expression of tradition, artistry, elegance, and timeless Indian aesthetics.',
        },
        {
          body: 'Inspired by the beauty of royal Indian jewellery traditions, our collections celebrate intricate detailing, graceful designs, and the charm of special occasions.',
        },
        {
          body: 'Every piece is selected to bring sophistication and a distinctive sense of occasion to the wearer. From statement bridal designs to elegant traditional creations, ANJALI JEWELS brings together a curated selection of jewellery designed for memorable celebrations.',
        },
      ],
    },
    contact: {
      eyebrow: 'BOUTIQUE CONCIERGE',
      title: 'Contact ANJALI JEWELS',
      sections: [
        {
          body: 'We welcome order enquiries, bridal styling consultations, and dispatch questions via WhatsApp, direct phone call, or email.',
        },
      ],
    },
    'whatsapp-ordering': {
      eyebrow: 'DIRECT CONCIERGE',
      title: 'Easy WhatsApp Ordering',
      sections: [
        {
          heading: 'How to Order on WhatsApp',
          body: 'Tap "Order on WhatsApp" on any product page or inside your shopping bag. A pre-filled message containing the exact product name, code, price, and reference link opens directly with ANJALI JEWELS (+91 93198 62576).',
        },
        {
          heading: 'Personal Confirmation',
          body: 'Our boutique team confirms availability, answers styling questions, shares transparent payment options (Full Online Payment or Cash on Delivery with ₹100 online advance counted toward your order total), and coordinates insured pan-India delivery.',
        },
      ],
    },
    shipping: {
      eyebrow: 'PAN-INDIA DELIVERY',
      title: 'Shipping Information',
      sections: [
        {
          heading: 'Fixed ₹100 Insured Shipping Per Order',
          body: 'ANJALI JEWELS charges a transparent flat ₹100 shipping fee once per order across India, securely packed in protective presentation boxes. Order quantity is limited to a maximum of 1 piece per product.',
        },
        {
          heading: 'Online Payment & COD ₹100 Advance Policy',
          body: 'For Full Online Payment, you pay Product Subtotal + ₹100 Shipping securely online with ₹0 COD balance due. For Cash on Delivery (COD), a ₹100 advance is collected online to confirm dispatch and is counted directly toward your total order value—there is no extra COD fee. The remaining balance (Total Order Value − ₹100) is payable at delivery.',
        },
        {
          heading: 'Dispatch & Tracking',
          body: 'Orders are quality-checked at our Janakpuri, New Delhi boutique before dispatch. Track live progress anytime from My Orders or Order Tracking.',
        },
      ],
    },
    faq: {
      eyebrow: 'FAQ & CARE GUIDE',
      title: 'Frequently Asked Questions & Jewellery Care',
      sections: [
        {
          heading: 'What type of jewellery does ANJALI JEWELS offer?',
          body: 'ANJALI JEWELS specializes in curated luxury artificial and imitation Indian jewellery—including Bridal Sets, Royal Kundan, Polki-Inspired, Temple Jewellery, Choker Sets, Bangles, Earrings, and Statement Sets.',
        },
        {
          heading: 'How should I care for my jewellery?',
          body: 'Store each piece individually in an airtight zip pouch or velvet-lined box away from moisture, humidity, perfumes, hairsprays, and direct cosmetics. Gently wipe with a soft, dry cotton cloth after wear.',
        },
        {
          heading: 'Is Cash on Delivery (COD) available?',
          body: 'Yes, Cash on Delivery is available across India. A ₹100 advance is paid online at checkout and deducted from your total order value (Product Subtotal + ₹100 fixed shipping)—there is no extra COD surcharge, and you pay only the remaining balance at delivery.',
        },
      ],
    },
    privacy: {
      eyebrow: 'LEGAL',
      title: 'Privacy Policy',
      sections: [
        {
          body: 'ANJALI JEWELS respects your privacy. Customer contact details, shipping addresses, and order records are collected solely to fulfil orders, provide dispatch updates, and offer customer support.',
        },
        {
          heading: 'Data Protection',
          body: 'Order records and personal wishlists are stored securely and restricted strictly to the signed-in account holder and authorized ANJALI JEWELS administrators. We never sell or share customer information with third-party marketers.',
        },
      ],
    },
    terms: {
      eyebrow: 'LEGAL',
      title: 'Terms & Conditions',
      sections: [
        {
          body: 'All pieces showcased on ANJALI JEWELS are curated artificial and imitation jewellery items. Minor variations in photographic lighting or screen color rendering may occur compared to natural lighting.',
        },
        {
          heading: 'Pricing & Orders',
          body: 'Selling prices, applicable privilege discount codes, fixed ₹100 shipping charges per order, and Online or COD ₹100 advance breakdowns are shown clearly before checkout confirmation. Each product is limited to a maximum order quantity of 1 piece per order, and orders confirm strictly after server payment verification.',
        },
      ],
    },
    returns: {
      eyebrow: 'CUSTOMER ASSURANCE',
      title: 'Return and Exchange Policy',
      sections: [
        {
          heading: 'Inspection & Unboxing Video',
          body: 'Each jewellery set undergoes careful inspection prior to dispatch. In the rare event that an item arrives damaged in transit or differs from your order, please record a clear, unedited unboxing video from the sealed outer package and contact us within 48 hours of delivery.',
        },
        {
          heading: 'How to Request Assistance',
          body: `Share your Order ID and unboxing details via WhatsApp (${contact.whatsapp}) or email (${contact.email}). Eligible items must remain unused with original packaging intact.`,
        },
      ],
    },
  };

  const doc = contentMap[page];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
      <button
        type="button"
        onClick={() => navigate({ type: 'home' })}
        className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Boutique</span>
      </button>

      <article className="bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 sm:p-10 space-y-6">
        <header className="border-b border-[#B89A62]/30 pb-6">
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#34291F] mb-2">
            {doc.eyebrow}
          </p>
          <h1 className="font-serif text-[32px] sm:text-[44px] font-semibold text-[#34291F] leading-tight">
            {doc.title}
          </h1>
        </header>

        <div className="space-y-6">
          {doc.sections.map((sec, idx) => (
            <div key={idx} className="space-y-2">
              {sec.heading && (
                <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                  {sec.heading}
                </h2>
              )}
              <p className="text-[15px] sm:text-[16px] text-[#34291F]/85 leading-[1.8]">
                {sec.body}
              </p>
            </div>
          ))}
        </div>

        {/* Contact Details Block on Contact / WhatsApp / Returns pages */}
        {(page === 'contact' || page === 'whatsapp-ordering' || page === 'returns') && (
          <div className="pt-6 border-t border-[#B89A62]/30 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href={buildWhatsAppUrl(
                contact.whatsapp,
                'Hello ANJALI JEWELS, I would like to speak with your boutique concierge.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3.5 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/40 hover:border-[#34291F] transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-[#34291F] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                  WhatsApp Concierge
                </p>
                <p className="text-sm font-semibold text-[#34291F] tabular-nums">
                  {contact.whatsapp}
                </p>
              </div>
            </a>

            <a
              href={`tel:${contact.phone.replace(/\s+/g, '')}`}
              className="flex items-center gap-3.5 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/40 hover:border-[#34291F] transition-colors"
            >
              <Phone className="w-5 h-5 text-[#34291F] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                  Direct Call
                </p>
                <p className="text-sm font-semibold text-[#34291F] tabular-nums">
                  {contact.phone}
                </p>
              </div>
            </a>

            <a
              href={`mailto:${contact.email}`}
              className="flex items-center gap-3.5 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/40 hover:border-[#34291F] transition-colors"
            >
              <Mail className="w-5 h-5 text-[#34291F] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                  Official Email
                </p>
                <p className="text-sm font-semibold text-[#34291F]">{contact.email}</p>
              </div>
            </a>

            <a
              href={contact.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3.5 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/40 hover:border-[#34291F] transition-colors"
            >
              <Instagram className="w-5 h-5 text-[#34291F] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                  Instagram
                </p>
                <p className="text-sm font-semibold text-[#34291F]">
                  {contact.instagramHandle}
                </p>
              </div>
            </a>

            <div className="sm:col-span-2 flex items-center gap-3.5 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/40">
              <MapPin className="w-5 h-5 text-[#34291F] shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A]">
                  Boutique Atelier
                </p>
                <p className="text-sm font-semibold text-[#34291F]">{contact.address}</p>
              </div>
            </div>
          </div>
        )}

        <div className="pt-4">
          <button
            type="button"
            onClick={() => navigateByDestination('all')}
            className="px-7 py-3 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors cursor-pointer"
          >
            Explore All Jewellery
          </button>
        </div>
      </article>
    </div>
  );
};
