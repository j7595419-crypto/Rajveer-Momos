import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { IMAGES, StoreSettings, sanitizeImageUrl } from '../data/restaurantData';
import { PageRoute } from '../types/routes';

interface HeaderProps {
  currentRoute: PageRoute;
  settings: StoreSettings;
  onNavigate: (route: PageRoute) => void;
  cartCount: number;
  onOpenOrderDrawer: () => void;
}

export function Header({
  currentRoute,
  settings,
  onNavigate,
  cartCount,
  onOpenOrderDrawer,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks: { label: string; route: PageRoute }[] = [
    { label: settings.navLabels.home || 'Home', route: '/' },
    { label: settings.navLabels.about || 'About Us', route: '/about' },
    { label: settings.navLabels.menu || 'Our Menu', route: '/menu' },
    { label: settings.navLabels.gallery || 'Gallery', route: '/gallery' },
    { label: settings.navLabels.contact || 'Contact Us', route: '/contact' },
  ];

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: PageRoute
  ) => {
    e.preventDefault();
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const nameParts = (settings.businessName || 'Rajbir Momos Center').trim().split(/\s+/);
  const firstWord = nameParts[0] || 'Rajbir';
  const restWords = nameParts.slice(1).join(' ');

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-md border-b border-white/10"
      style={{ backgroundColor: `${settings.darkBg || '#0E0E10'}f2` }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Title with original logo */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--brand-yellow)] focus-visible:outline-offset-2 rounded-md"
        >
          <img
            src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
            alt={`${settings.businessName} emblem`}
            referrerPolicy="no-referrer"
            className="w-10 h-10 object-contain shrink-0"
          />
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0">
            {firstWord}{' '}
            {restWords && (
              <span style={{ color: 'var(--brand-yellow, #FACC15)' }}>
                {restWords}
              </span>
            )}
          </span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links opening separate pages */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium text-neutral-300"
        >
          {navLinks.map((link) => {
            const isActive = currentRoute === link.route;
            return (
              <a
                key={link.route}
                href={link.route}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, link.route)}
                className={`relative py-1 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--brand-yellow)] focus-visible:outline-offset-4 rounded-sm ${
                  isActive ? 'font-semibold' : 'hover:text-[#FACC15]'
                }`}
                style={{
                  color: isActive ? 'var(--brand-yellow, #FACC15)' : undefined,
                }}
              >
                {link.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 bottom-0 w-full h-[2px]"
                    style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenOrderDrawer}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg active:scale-[0.98] text-white text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15] focus-visible:outline-offset-2"
            style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Order Now</span>
            {cartCount > 0 && (
              <span
                className="ml-0.5 px-1.5 py-0.5 text-xs font-mono font-semibold tabular-nums text-[#141416] rounded"
                style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
              >
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/15 text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-[#141416] border-t border-white/10 px-4 py-4 space-y-1"
        >
          {navLinks.map((link) => {
            const isActive = currentRoute === link.route;
            return (
              <a
                key={link.route}
                href={link.route}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, link.route)}
                className={`block px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-neutral-200 hover:bg-white/10 hover:text-[#FACC15]'
                }`}
                style={{
                  backgroundColor: isActive ? 'var(--brand-red, #DC2626)' : undefined,
                }}
              >
                {link.label}
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
}
