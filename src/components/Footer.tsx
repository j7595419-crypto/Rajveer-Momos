import { Facebook, Instagram, Lock, MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  IMAGES,
  MenuCategory,
  MenuCategoryItem,
  StoreSettings,
  sanitizeImageUrl,
} from '../data/restaurantData';
import { PageRoute } from '../types/routes';

interface FooterProps {
  settings: StoreSettings;
  menuCategories: MenuCategoryItem[];
  onNavigate: (route: PageRoute) => void;
  onSelectMenuCategory: (cat: MenuCategory) => void;
  onOrderWhatsApp: () => void;
  onOpenAdmin: () => void;
}

export function Footer({
  settings,
  menuCategories,
  onNavigate,
  onSelectMenuCategory,
  onOrderWhatsApp,
  onOpenAdmin,
}: FooterProps) {
  const go = (e: React.MouseEvent<HTMLAnchorElement>, route: PageRoute) => {
    e.preventDefault();
    onNavigate(route);
  };

  const footerPages: { label: string; route: PageRoute }[] = [
    { label: settings.navLabels.home || 'Home', route: '/' },
    { label: settings.navLabels.about || 'About Us', route: '/about' },
    { label: settings.navLabels.menu || 'Our Menu', route: '/menu' },
    { label: settings.navLabels.gallery || 'Gallery', route: '/gallery' },
    { label: settings.navLabels.contact || 'Contact Us', route: '/contact' },
  ];

  const visibleCategories = menuCategories.filter((c) => c.visible);
  const nameParts = (settings.businessName || 'Rajbir Momos Center').trim().split(/\s+/);
  const firstWord = nameParts[0] || 'Rajbir';
  const restWords = nameParts.slice(1).join(' ');

  return (
    <footer
      className="text-neutral-300 border-t border-white/10"
      style={{ backgroundColor: settings.darkBg || '#0E0E10' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => go(e, '/')}
              className="inline-flex items-center gap-3"
            >
              <img
                src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
                alt={`${settings.businessName} Logo`}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain shrink-0"
              />
              <div>
                <p className="font-display font-bold text-lg text-white">
                  {firstWord}{' '}
                  {restWords && (
                    <span style={{ color: 'var(--brand-yellow, #FACC15)' }}>
                      {restWords}
                    </span>
                  )}
                </p>
                <p
                  className="text-xs font-medium"
                  style={{ color: 'var(--brand-yellow, #FACC15)' }}
                >
                  {settings.tagline}
                </p>
              </div>
            </a>
            <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
              {settings.footerIntro}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="/contact"
                onClick={(e) => go(e, '/contact')}
                aria-label={`${settings.businessName} Instagram`}
                className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 hover:border-[#FACC15] hover:text-[#FACC15] flex items-center justify-center transition-colors"
              >
                <Instagram className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="/contact"
                onClick={(e) => go(e, '/contact')}
                aria-label={`${settings.businessName} Facebook`}
                className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 hover:border-[#FACC15] hover:text-[#FACC15] flex items-center justify-center transition-colors"
              >
                <Facebook className="w-4 h-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onOrderWhatsApp}
                aria-label="Order on WhatsApp"
                className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 hover:border-[#16A34A] hover:text-[#22C55E] flex items-center justify-center transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Quick Navigation (Separate Pages) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display font-bold text-sm text-white">
              Quick Links
            </h3>
            <ul className="space-y-2 text-sm">
              {footerPages.map((page) => (
                <li key={page.route}>
                  <a
                    href={page.route}
                    onClick={(e) => go(e, page.route)}
                    className="hover:text-[#FACC15] transition-colors"
                  >
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Menu Categories (Opens /menu filtered) */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-display font-bold text-sm text-white">
              Menu Categories
            </h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:text-sm">
              {visibleCategories.map((cat) => (
                <li key={cat.id}>
                  <a
                    href="/menu"
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectMenuCategory(cat.name);
                    }}
                    className="hover:text-[#FACC15] transition-colors line-clamp-1"
                  >
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Details, WhatsApp & Owner Admin */}
          <div className="lg:col-span-3 space-y-5">
            <div className="space-y-3">
              <h3 className="font-display font-bold text-sm text-white">
                Contact Details
              </h3>
              <ul className="space-y-3 text-sm text-neutral-400">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--brand-red, #DC2626)' }}
                    aria-hidden="true"
                  />
                  <span>{settings.location}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--brand-yellow, #FACC15)' }}
                    aria-hidden="true"
                  />
                  <span>{settings.contactNumber || '[ADD PHONE NUMBER]'}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <MessageCircle className="w-4 h-4 text-[#22C55E] shrink-0" aria-hidden="true" />
                  <span>
                    {settings.whatsappNumber
                      ? `WhatsApp: ${settings.whatsappNumber}`
                      : '[ADD WHATSAPP NUMBER]'}
                  </span>
                </li>
              </ul>

              <button
                type="button"
                onClick={onOrderWhatsApp}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </button>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <h3 className="font-display font-bold text-sm text-white">
                Admin Panel
              </h3>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white/10 hover:bg-[#FACC15] text-white hover:text-[#141416] border border-white/15 hover:border-[#FACC15] text-xs font-bold transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Open Admin Panel</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>{settings.copyrightText}</p>
          <div className="flex items-center gap-5">
            <span>{settings.location}</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 hover:underline font-semibold transition-colors cursor-pointer"
              style={{ color: 'var(--brand-yellow, #FACC15)' }}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Admin Login</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
