import { ArrowRight, MapPin, MessageCircle, ShoppingBag } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import { ReviewsAndOfferSection } from '../components/ReviewsAndOfferSection';
import { WhyChooseSection } from '../components/WhyChooseSection';
import {
  IMAGES,
  MenuCategory,
  StoreDataPayload,
  sanitizeImageUrl,
} from '../data/restaurantData';
import { PageRoute } from '../types/routes';

interface HomePageProps {
  storeData: StoreDataPayload;
  onNavigate: (route: PageRoute) => void;
  onSelectCategoryAndGoMenu: (cat: 'All' | MenuCategory) => void;
  onOpenOrderDrawer: () => void;
  onOpenAdminSection: (section: 'home' | 'offers' | 'menu') => void;
}

export function HomePage({
  storeData,
  onNavigate,
  onSelectCategoryAndGoMenu,
  onOpenOrderDrawer,
  onOpenAdminSection,
}: HomePageProps) {
  const { settings, homeContent, menuItems, reviews, offerBanner, offers } = storeData;

  const findCategoryImage = (cat: string, fallback: string) => {
    const match = menuItems.find((m) => m.category === cat && m.image);
    return match ? match.image : fallback;
  };

  const specialHighlights = [
    {
      title: 'Fried Momos',
      category: 'Fried Momos',
      subtitle: 'Golden crispy crust with fiery red garlic chutney',
      image: findCategoryImage('Fried Momos', IMAGES.fried),
    },
    {
      title: 'Tandoori Momos',
      category: 'Tandoori Momos',
      subtitle: 'Smoky char-grilled tikka glaze with mint dip & onions',
      image: findCategoryImage('Tandoori Momos', IMAGES.tandoori),
    },
    {
      title: 'Veg Momos',
      category: 'Veg Momos',
      subtitle: 'Hand-pleated fresh garden vegetables & aromatic herbs',
      image: findCategoryImage('Veg Momos', IMAGES.steamed),
    },
    {
      title: 'Non-Veg Momos',
      category: 'Non-Veg Momos',
      subtitle: 'Juicy spiced chicken dumplings steamed piping hot',
      image: findCategoryImage('Non-Veg Momos', IMAGES.hero),
    },
  ];

  const renderSection = (sectionId: string) => {
    if (sectionId === 'hero' && homeContent.sectionVisibility.hero) {
      return (
        <section
          key="hero"
          className="relative overflow-hidden text-white"
          style={{ backgroundColor: settings.darkBg || '#0E0E10' }}
        >
          <div className="absolute inset-0">
            <img
              src={sanitizeImageUrl(homeContent.heroImage, IMAGES.hero)}
              alt={`Freshly steamed momos at ${settings.businessName}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#0E0E10]/95 via-[#0E0E10]/80 to-[#0E0E10]/45"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#0E0E10] via-transparent to-[#0E0E10]/50"
              aria-hidden="true"
            />
          </div>

          <div
            className="pointer-events-none absolute right-[22%] bottom-16 hidden lg:flex gap-6 opacity-45"
            aria-hidden="true"
          >
            <div className="w-10 h-28 rounded-full bg-white/15 blur-xl animate-steam-slow" />
            <div className="w-14 h-36 rounded-full bg-[#FACC15]/10 blur-2xl animate-steam-delayed" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium"
                  style={{ color: 'var(--brand-yellow, #FACC15)' }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--brand-red, #DC2626)' }}
                      aria-hidden="true"
                    />
                    <span>{settings.location}</span>
                  </span>
                  {settings.hindiName && (
                    <>
                      <span aria-hidden="true" className="text-white/40">
                        ·
                      </span>
                      <span className="text-neutral-200">{settings.hindiName}</span>
                    </>
                  )}
                </div>

                <h1
                  className="font-display font-extrabold text-white tracking-tight leading-[1.08] max-w-2xl"
                  style={{
                    fontSize: 'clamp(2.25rem, 4.5vw, 3.75rem)',
                    textWrap: 'balance',
                  }}
                >
                  {homeContent.heroHeading}
                </h1>

                <p
                  className="text-xl sm:text-2xl font-bold tracking-wide"
                  style={{ color: 'var(--brand-yellow, #FACC15)' }}
                >
                  {homeContent.heroSubheading}
                </p>

                <p className="text-base sm:text-lg text-neutral-200 leading-relaxed max-w-xl">
                  {homeContent.heroDescription}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onOpenOrderDrawer}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl active:scale-[0.98] text-white font-semibold text-base shadow-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{homeContent.heroPrimaryCta || 'Order Now'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenOrderDrawer}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] active:scale-[0.98] text-white font-semibold text-base transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{homeContent.heroWhatsAppCta || 'Order on WhatsApp'}</span>
                  </button>

                  <a
                    href="/menu"
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectCategoryAndGoMenu('All');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl text-[#141416] font-bold text-base transition-colors whitespace-nowrap shrink-0"
                    style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
                  >
                    <span>{homeContent.heroMenuCta || 'Explore Our Menu'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Uploaded Original Rajbir Momos Logo Crest */}
              <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
                <div className="relative bg-[#141416]/85 backdrop-blur-md border border-[#FACC15]/25 rounded-2xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl">
                  <img
                    src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
                    alt={`${settings.businessName} Official Logo`}
                    referrerPolicy="no-referrer"
                    className="w-44 h-44 sm:w-52 sm:h-52 mx-auto object-contain drop-shadow-xl"
                  />
                  <div className="mt-4 pt-4 border-t border-white/10 space-y-1">
                    <p className="font-display font-bold text-lg text-white">
                      {settings.hindiName || settings.businessName}
                    </p>
                    <p
                      className="text-sm font-medium"
                      style={{ color: 'var(--brand-yellow, #FACC15)' }}
                    >
                      {settings.tagline}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Short Location Information Strip */}
            <div className="mt-14 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div>
                <p className="text-neutral-400">Location</p>
                <p className="font-semibold text-white mt-0.5">{settings.location}</p>
              </div>
              <div>
                <p className="text-neutral-400">Opening Hours</p>
                <p className="font-semibold text-white mt-0.5">
                  {settings.businessHours || '[ADD TIMINGS]'}
                </p>
              </div>
              <div>
                <p className="text-neutral-400">Ordering</p>
                <p
                  className="font-semibold mt-0.5"
                  style={{ color: 'var(--brand-yellow, #FACC15)' }}
                >
                  Dine-In · Takeaway · WhatsApp Ordering
                </p>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (sectionId === 'specials' && homeContent.sectionVisibility.specials) {
      return (
        <section
          key="specials"
          className="py-16 sm:py-20 bg-[#FAF9F6] border-b border-neutral-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="space-y-2">
                <p
                  className="text-sm font-semibold tracking-wide"
                  style={{ color: 'var(--brand-red, #DC2626)' }}
                >
                  {homeContent.specialsKicker}
                </p>
                <h2
                  className="font-display font-bold text-[#141416] tracking-tight"
                  style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
                >
                  {homeContent.specialsHeading}
                </h2>
              </div>
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategoryAndGoMenu('All');
                }}
                className="text-sm font-bold hover:underline whitespace-nowrap shrink-0"
                style={{ color: 'var(--brand-red, #DC2626)' }}
              >
                Open Full Menu Page →
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {specialHighlights.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onSelectCategoryAndGoMenu(card.category)}
                  className="group text-left bg-white rounded-2xl border border-neutral-200 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#141416]">
                    <FoodImage
                      src={card.image}
                      alt={`${card.title} at ${settings.businessName}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <h3 className="font-display font-bold text-lg text-[#141416] group-hover:text-[#DC2626] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-sm text-neutral-600 leading-snug">
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (sectionId === 'whyChoose' && homeContent.sectionVisibility.whyChoose) {
      return (
        <WhyChooseSection
          key="whyChoose"
          kicker={homeContent.whyChooseKicker}
          heading={homeContent.whyChooseHeading}
          subheading={homeContent.whyChooseSubheading}
          items={homeContent.whyChooseItems}
        />
      );
    }

    if (sectionId === 'offers' && homeContent.sectionVisibility.offers) {
      return (
        <ReviewsAndOfferSection
          key="offers"
          reviews={reviews}
          offerBanner={offerBanner}
          offers={offers}
          onEditReviews={() => onOpenAdminSection('home')}
          onEditOffers={() => onOpenAdminSection('offers')}
          onOrderNow={onOpenOrderDrawer}
          onGoContact={() => onNavigate('/contact')}
        />
      );
    }

    return null;
  };

  return <div>{homeContent.sectionOrder.map((id) => renderSection(id))}</div>;
}
