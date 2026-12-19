import { CSSProperties, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Eye, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { OrderCartItem, OrderDrawer } from './components/OrderDrawer';
import {
  DEFAULT_STORE_DATA,
  MenuCategory,
  MenuItem,
  StoreDataPayload,
  sanitizeImageUrl,
} from './data/restaurantData';
import { AboutUsPage } from './pages/AboutUsPage';
import { AdminDashboardPage, AdminSectionId } from './pages/AdminDashboardPage';
import { ContactUsPage } from './pages/ContactUsPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { OurMenuPage } from './pages/OurMenuPage';
import { PageRoute, ROUTES, getAdminSubroute, normalizeRoute } from './types/routes';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState<PageRoute>(() =>
    normalizeRoute(window.location.pathname)
  );

  const [publishedData, setPublishedData] = useState<StoreDataPayload>(DEFAULT_STORE_DATA);
  const [draftPreviewData, setDraftPreviewData] = useState<StoreDataPayload | null>(null);
  const [isPreviewingDraft, setIsPreviewingDraft] = useState(false);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSectionId>(() => {
    const sub = getAdminSubroute(window.location.pathname);
    if (sub && sub !== 'login' && sub !== 'reset-password') {
      return sub;
    }
    return 'dashboard';
  });

  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');
  const [cart, setCart] = useState<OrderCartItem[]>([]);
  const [orderDrawerOpen, setOrderDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeData =
    isPreviewingDraft && draftPreviewData ? draftPreviewData : publishedData;

  const navigate = useCallback((route: PageRoute) => {
    const normalized = normalizeRoute(route);
    if (window.location.pathname !== normalized) {
      window.history.pushState(null, '', normalized);
    }
    setCurrentRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(normalizeRoute(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update per-page SEO title, meta description, OG tags, and favicon dynamically from CMS
  useEffect(() => {
    const seoKey =
      currentRoute === '/'
        ? 'home'
        : currentRoute === '/about'
        ? 'about'
        : currentRoute === '/menu'
        ? 'menu'
        : currentRoute === '/gallery'
        ? 'gallery'
        : currentRoute === '/contact'
        ? 'contact'
        : null;

    const meta = seoKey ? activeData.seo[seoKey] : ROUTES['/admin'];
    document.title = meta.title;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', meta.description);

    const faviconEl = document.querySelector('link[rel="icon"]');
    if (faviconEl && activeData.settings.faviconUrl) {
      faviconEl.setAttribute(
        'href',
        sanitizeImageUrl(activeData.settings.faviconUrl, '/assets/logo-chef.png')
      );
    }
  }, [currentRoute, activeData]);

  // Load persisted live CMS store data from Express server
  useEffect(() => {
    let cancelled = false;
    fetch('/api/store')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StoreDataPayload | null) => {
        if (!cancelled && data && Array.isArray(data.menuItems)) {
          setPublishedData(data);
        }
      })
      .catch(() => {
        // Keep bundled defaults if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const totalCartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleAddToOrder = (item: MenuItem, portion: 'Half' | 'Full') => {
    setCart((prev) => {
      const existing = prev.find(
        (e) => e.item.id === item.id && e.portion === portion
      );
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id && e.portion === portion
            ? { ...e, quantity: e.quantity + 1 }
            : e
        );
      }
      return [...prev, { item, portion, quantity: 1 }];
    });
    setToastMessage(`Added ${item.name} (${portion}) to your cart`);
  };

  const handleQuickWhatsAppItem = (item: MenuItem, portion: 'Half' | 'Full') => {
    const cleanWaDigits = activeData.settings.whatsappNumber.replace(/\D/g, '');
    const rawPrice = portion === 'Half' ? item.priceHalf : item.priceFull;
    const priceLabel = rawPrice ? `₹${rawPrice}` : 'Price TBD';
    if (cleanWaDigits.length >= 10) {
      const target = cleanWaDigits.length === 10 ? `91${cleanWaDigits}` : cleanWaDigits;
      const text = encodeURIComponent(
        `Hello *${activeData.settings.businessName}* (${activeData.settings.location})!\nI would like to order:\n1. ${item.name} (${portion} Plate) — ${priceLabel}`
      );
      window.open(`https://wa.me/${target}?text=${text}`, '_blank', 'noopener,noreferrer');
    } else {
      handleAddToOrder(item, portion);
      setOrderDrawerOpen(true);
    }
  };

  const handleUpdateQty = (
    itemId: string,
    portion: 'Half' | 'Full',
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((e) =>
          e.item.id === itemId && e.portion === portion
            ? { ...e, quantity: e.quantity + delta }
            : e
        )
        .filter((e) => e.quantity > 0)
    );
  };

  const handleSelectCategoryAndGoMenu = (cat: 'All' | MenuCategory) => {
    setActiveCategory(cat);
    navigate('/menu');
  };

  const handleOpenAdmin = (section: AdminSectionId = 'dashboard') => {
    setAdminInitialSection(section);
    const targetPath = `/admin/${section}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setCurrentRoute('/admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const brandVars = {
    '--brand-red': activeData.settings.primaryRed || '#DC2626',
    '--brand-yellow': activeData.settings.accentYellow || '#FACC15',
    '--brand-dark': activeData.settings.darkBg || '#0E0E10',
  } as CSSProperties;

  if (currentRoute === '/admin') {
    return (
      <div style={brandVars}>
        <AdminDashboardPage
          initialSection={adminInitialSection}
          adminToken={adminToken}
          onTokenChange={setAdminToken}
          publishedData={publishedData}
          onPublishedUpdated={(next) => {
            setPublishedData(next);
            setIsPreviewingDraft(false);
            setDraftPreviewData(null);
          }}
          onPreviewDraft={(draft) => {
            setDraftPreviewData(draft);
            setIsPreviewingDraft(true);
            navigate('/');
          }}
          onNavigate={navigate}
        />
      </div>
    );
  }

  return (
    <div
      style={brandVars}
      className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141416]"
    >
      {/* Draft Preview Banner when previewing unpublished CMS edits */}
      {isPreviewingDraft && (
        <div className="bg-[#FACC15] text-[#141416] px-4 py-2.5 border-b border-black/15 flex flex-wrap items-center justify-between gap-3 text-xs font-bold z-50">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Draft Preview Mode — Viewing unpublished Admin edits</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0E0E10] text-white text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Admin Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPreviewingDraft(false);
                setDraftPreviewData(null);
              }}
              aria-label="Exit draft preview"
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <Header
        currentRoute={currentRoute}
        settings={activeData.settings}
        onNavigate={navigate}
        cartCount={totalCartCount}
        onOpenOrderDrawer={() => setOrderDrawerOpen(true)}
      />

      <main className="flex-1">
        {currentRoute === '/' && (
          <HomePage
            storeData={activeData}
            onNavigate={navigate}
            onSelectCategoryAndGoMenu={handleSelectCategoryAndGoMenu}
            onOpenOrderDrawer={() => setOrderDrawerOpen(true)}
            onOpenAdminSection={(sec) => handleOpenAdmin(sec)}
          />
        )}

        {currentRoute === '/about' && (
          <AboutUsPage
            storeData={activeData}
            onNavigate={navigate}
            onSelectCategoryAndGoMenu={(cat) => handleSelectCategoryAndGoMenu(cat)}
          />
        )}

        {currentRoute === '/menu' && (
          <OurMenuPage
            items={activeData.menuItems}
            categories={activeData.menuCategories}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            onAddToOrder={handleAddToOrder}
            onQuickWhatsAppItem={handleQuickWhatsAppItem}
            onOpenAdminMenu={() => handleOpenAdmin('menu')}
          />
        )}

        {currentRoute === '/gallery' && (
          <GalleryPage
            galleryItems={activeData.galleryItems}
            settings={activeData.settings}
            onSelectCategoryAndGoMenu={(cat) => handleSelectCategoryAndGoMenu(cat)}
          />
        )}

        {currentRoute === '/contact' && (
          <ContactUsPage
            settings={activeData.settings}
            contactContent={activeData.contactContent}
            onOpenAdminStore={() => handleOpenAdmin('contact')}
            onOrderWhatsApp={() => setOrderDrawerOpen(true)}
          />
        )}
      </main>

      <Footer
        settings={activeData.settings}
        menuCategories={activeData.menuCategories}
        onNavigate={navigate}
        onSelectMenuCategory={(cat) => handleSelectCategoryAndGoMenu(cat)}
        onOrderWhatsApp={() => setOrderDrawerOpen(true)}
        onOpenAdmin={() => handleOpenAdmin('dashboard')}
      />

      {/* Compact Floating WhatsApp Order Button */}
      <button
        type="button"
        onClick={() => setOrderDrawerOpen(true)}
        aria-label="Open WhatsApp order tray"
        className="fixed bottom-5 right-5 z-30 w-13 h-13 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-xl shadow-black/25 flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15] focus-visible:outline-offset-2"
      >
        <MessageCircle className="w-6 h-6" aria-hidden="true" />
        {totalCartCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#DC2626] text-white text-[11px] font-mono font-bold tabular-nums flex items-center justify-center">
            {totalCartCount}
          </span>
        )}
      </button>

      {/* Live Tray Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-5 z-30 bg-[#141416] text-white border border-white/15 rounded-xl px-4 py-3 shadow-xl flex items-center gap-3 text-sm max-w-xs"
        >
          <span className="truncate">{toastMessage}</span>
          {totalCartCount > 0 && (
            <button
              type="button"
              onClick={() => setOrderDrawerOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#FACC15] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View Cart</span>
            </button>
          )}
        </div>
      )}

      <OrderDrawer
        isOpen={orderDrawerOpen}
        onClose={() => setOrderDrawerOpen(false)}
        cart={cart}
        settings={activeData.settings}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onOpenOwnerEditor={() => handleOpenAdmin('contact')}
      />
    </div>
  );
}
