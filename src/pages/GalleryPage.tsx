import { useMemo, useState } from 'react';
import { Expand, Sparkles, X } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import {
  GalleryItem,
  IMAGES,
  MenuCategory,
  StoreSettings,
  sanitizeImageUrl,
} from '../data/restaurantData';

interface GalleryPageProps {
  galleryItems: GalleryItem[];
  settings: StoreSettings;
  onSelectCategoryAndGoMenu: (category: MenuCategory) => void;
}

export function GalleryPage({
  galleryItems,
  settings,
  onSelectCategoryAndGoMenu,
}: GalleryPageProps) {
  const [activeCollection, setActiveCollection] = useState<string>('All Collections');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryItem | null>(null);

  const collections = useMemo(() => {
    const unique = Array.from(new Set(galleryItems.map((g) => g.collection).filter(Boolean)));
    return ['All Collections', ...unique];
  }, [galleryItems]);

  const visibleItems = useMemo(() => {
    return galleryItems.filter((item) => {
      const matchCol =
        activeCollection === 'All Collections' || item.collection === activeCollection;
      const matchFeatured = !featuredOnly || item.featured;
      return matchCol && matchFeatured;
    });
  }, [galleryItems, activeCollection, featuredOnly]);

  return (
    <div>
      {/* 1. Gallery Introduction Header */}
      <section className="bg-[#0E0E10] text-white py-12 sm:py-16 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <p
            className="text-sm font-semibold tracking-wide"
            style={{ color: 'var(--brand-yellow, #FACC15)' }}
          >
            {settings.businessName} · Food Photography Gallery
          </p>
          <h1
            className="font-display font-extrabold text-white tracking-tight max-w-3xl"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Our Momos &amp; Chutney Gallery
          </h1>
          <p className="text-base sm:text-lg text-neutral-300 max-w-2xl leading-relaxed">
            Explore visual collections of our Fried, Tandoori, Veg, Non-Veg,
            and Special Momos served with signature spicy chutneys. Click any
            photo to zoom in.
          </p>
        </div>
      </section>

      {/* Collection Filters + 3-Column Desktop Grid */}
      <section className="py-12 sm:py-16 bg-[#FAF9F6] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <div className="flex flex-wrap items-center gap-2">
              {collections.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setActiveCollection(col)}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    activeCollection === col
                      ? 'text-white'
                      : 'bg-white text-neutral-700 border border-neutral-200 hover:border-[#DC2626]'
                  }`}
                  style={{
                    backgroundColor:
                      activeCollection === col ? 'var(--brand-red, #DC2626)' : undefined,
                  }}
                >
                  {col}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFeaturedOnly((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                featuredOnly
                  ? 'bg-[#141416] text-[#FACC15] border-[#141416]'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Featured Only</span>
            </button>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-neutral-200 p-10 text-center space-y-2">
              <p className="font-display font-semibold text-lg text-[#141416]">
                No photos match this filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCollection('All Collections');
                  setFeaturedOnly(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
              >
                Show All Photos
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedPhoto(item)}
                  className="group relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#141416] border border-neutral-200 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DC2626] focus-visible:outline-offset-2"
                >
                  <FoodImage
                    src={item.image}
                    alt={item.altText || item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-black/60 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <Expand className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-5 space-y-1">
                    <p
                      className="text-xs font-semibold"
                      style={{ color: 'var(--brand-yellow, #FACC15)' }}
                    >
                      {item.collection}
                    </p>
                    <h2 className="font-display font-bold text-lg text-white">
                      {item.title}
                    </h2>
                    <p className="text-xs text-neutral-300 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Brand Identity Showcase */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p
              className="text-sm font-semibold tracking-wide"
              style={{ color: 'var(--brand-red, #DC2626)' }}
            >
              Brand Identity &amp; Counter Visuals
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#141416]">
              Official {settings.businessName} Brand Crests
            </h2>
            <p className="text-sm text-neutral-600">
              Official emblems used across our storefront, packaging, and digital menu.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-8 rounded-2xl bg-[#0E0E10] text-white flex flex-col sm:flex-row items-center gap-6">
              <img
                src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
                alt={`${settings.businessName} Golden Chef Emblem`}
                referrerPolicy="no-referrer"
                className="w-36 h-36 object-contain shrink-0"
              />
              <div className="space-y-1.5 text-center sm:text-left">
                <p className="text-xs font-semibold text-[#FACC15]">
                  Primary Signboard Emblem
                </p>
                <h3 className="font-display font-bold text-xl">
                  Chef Golden Premium Logo
                </h3>
                <p className="text-sm text-neutral-300">
                  Our signature chef character presenting steaming hot momos
                  with red chili chutney.
                </p>
              </div>
            </div>

            <div className="p-8 rounded-2xl bg-[#0E0E10] text-white flex flex-col sm:flex-row items-center gap-6">
              <img
                src={sanitizeImageUrl(settings.royalLogoUrl, IMAGES.logoRoyal)}
                alt={`${settings.businessName} Royal Black and Gold Emblem`}
                referrerPolicy="no-referrer"
                className="w-36 h-36 object-contain shrink-0"
              />
              <div className="space-y-1.5 text-center sm:text-left">
                <p className="text-xs font-semibold text-[#FACC15]">
                  Packaging &amp; Heritage Crest
                </p>
                <h3 className="font-display font-bold text-xl">
                  Black &amp; Gold Royal Logo
                </h3>
                <p className="text-sm text-neutral-300">
                  Designed for takeaway boxes, store signage, and special platters.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lightbox Modal on Click */}
      {selectedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedPhoto.title}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="bg-[#141416] border border-white/15 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] w-full bg-black">
              <FoodImage
                src={selectedPhoto.image}
                alt={selectedPhoto.altText || selectedPhoto.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                aria-label="Close photo preview"
                className="absolute top-3 right-3 w-10 h-10 rounded-lg bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#FACC15]">
                  {selectedPhoto.collection}
                </p>
                <h3 className="font-display font-bold text-xl text-white">
                  {selectedPhoto.title}
                </h3>
                <p className="text-sm text-neutral-300">
                  {selectedPhoto.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectCategoryAndGoMenu(selectedPhoto.menuFilter);
                  setSelectedPhoto(null);
                }}
                className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Order from Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
