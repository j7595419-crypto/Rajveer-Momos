import { ArrowRight, Flame, Heart, MapPin, Sparkles, Utensils } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import { WhyChooseSection } from '../components/WhyChooseSection';
import {
  IMAGES,
  MenuCategory,
  StoreDataPayload,
  sanitizeImageUrl,
} from '../data/restaurantData';
import { PageRoute } from '../types/routes';

interface AboutUsPageProps {
  storeData: StoreDataPayload;
  onNavigate: (route: PageRoute) => void;
  onSelectCategoryAndGoMenu: (cat: MenuCategory) => void;
}

export function AboutUsPage({
  storeData,
  onNavigate,
  onSelectCategoryAndGoMenu,
}: AboutUsPageProps) {
  const { settings, aboutContent, homeContent, menuCategories } = storeData;
  const visibleCategories = menuCategories.filter((c) => c.visible);
  const visibleCustomSections = aboutContent.customSections.filter((s) => s.visible);

  return (
    <div>
      {/* Page Banner */}
      {aboutContent.sectionVisibility.banner && (
        <section
          className="text-white py-14 sm:py-20 border-b border-white/10"
          style={{ backgroundColor: settings.darkBg || '#0E0E10' }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-8 space-y-4">
                <p
                  className="text-sm font-semibold tracking-wide"
                  style={{ color: 'var(--brand-yellow, #FACC15)' }}
                >
                  {aboutContent.bannerKicker} · {settings.hindiName}
                </p>
                <h1
                  className="font-display font-extrabold text-white tracking-tight"
                  style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
                >
                  {aboutContent.bannerHeading}
                </h1>
                <p className="text-base sm:text-lg text-neutral-200 leading-relaxed max-w-2xl">
                  {aboutContent.bannerIntro}
                </p>
              </div>

              <div className="lg:col-span-4 flex justify-start lg:justify-end">
                <div className="p-5 rounded-2xl bg-[#141416] border border-[#FACC15]/25 flex items-center gap-4">
                  <img
                    src={sanitizeImageUrl(settings.royalLogoUrl, IMAGES.logoRoyal)}
                    alt={`${settings.businessName} Royal Emblem`}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 object-contain shrink-0"
                  />
                  <div>
                    <p className="font-display font-bold text-base text-white">
                      {settings.tagline}
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      {settings.location}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Our Story */}
      {aboutContent.sectionVisibility.story && (
        <section className="py-16 sm:py-20 bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p
                className="text-sm font-semibold tracking-wide"
                style={{ color: 'var(--brand-red, #DC2626)' }}
              >
                {aboutContent.storyKicker}
              </p>
              <h2
                className="font-display font-bold text-[#141416] tracking-tight"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                {aboutContent.storyHeading}
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                {aboutContent.storyParagraph1}
              </p>
              <p className="text-base text-neutral-700 leading-relaxed">
                {aboutContent.storyParagraph2}
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#141416]">
                <FoodImage
                  src={aboutContent.photos.steamed}
                  alt="Freshly steamed momos plated with spicy red chutney"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#141416]">
                <FoodImage
                  src={aboutContent.photos.tandoori}
                  alt="Smoky tandoori momos with mint and red chutneys"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#141416]">
                <FoodImage
                  src={aboutContent.photos.fried}
                  alt="Golden crispy fried momos with dips"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#141416]">
                <FoodImage
                  src={aboutContent.photos.special}
                  alt={`${settings.businessName} special platter`}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Our Food Philosophy & Our Mission */}
      {aboutContent.sectionVisibility.philosophyMission && (
        <section className="py-16 sm:py-20 bg-[#FAF9F6] border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl bg-white border border-neutral-200 space-y-4">
              <div
                className="w-11 h-11 rounded-xl text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
              >
                <Utensils className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-display font-bold text-2xl text-[#141416]">
                {aboutContent.philosophyHeading}
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                {aboutContent.philosophyText}
              </p>
            </div>

            <div className="p-8 rounded-2xl bg-white border border-neutral-200 space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#141416] text-[#FACC15] flex items-center justify-center">
                <Heart className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-display font-bold text-2xl text-[#141416]">
                {aboutContent.missionHeading}
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed">
                {aboutContent.missionText}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Custom Admin-Added About Sections */}
      {visibleCustomSections.map((sec, idx) => (
        <section
          key={sec.id}
          className={`py-14 sm:py-16 border-b border-neutral-200 ${
            idx % 2 === 0 ? 'bg-white' : 'bg-[#FAF9F6]'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className={`${sec.image ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#141416]">
                {sec.heading}
              </h2>
              <p className="text-base text-neutral-700 leading-relaxed whitespace-pre-line">
                {sec.body}
              </p>
            </div>
            {sec.image && (
              <div className="lg:col-span-5 aspect-[4/3] rounded-2xl overflow-hidden bg-[#141416]">
                <FoodImage
                  src={sec.image}
                  alt={sec.heading}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </section>
      ))}

      {/* Our Specialties */}
      {aboutContent.sectionVisibility.specialties && (
        <section className="py-16 sm:py-20 bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p
                className="text-sm font-semibold tracking-wide"
                style={{ color: 'var(--brand-red, #DC2626)' }}
              >
                Our Specialties
              </p>
              <h2
                className="font-display font-bold text-[#141416] tracking-tight"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                {aboutContent.specialtiesHeading}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {visibleCategories.map((category, idx) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectCategoryAndGoMenu(category.name)}
                  className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 hover:border-[#DC2626] text-left transition-colors cursor-pointer group"
                >
                  <p
                    className="text-xs font-mono font-semibold"
                    style={{ color: 'var(--brand-red, #DC2626)' }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </p>
                  <p className="font-display font-bold text-sm sm:text-base text-[#141416] mt-1 group-hover:text-[#DC2626] transition-colors">
                    {category.name}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Why Customers Choose Us */}
      {aboutContent.sectionVisibility.whyChoose && (
        <WhyChooseSection
          kicker={homeContent.whyChooseKicker}
          heading={homeContent.whyChooseHeading}
          subheading={homeContent.whyChooseSubheading}
          items={homeContent.whyChooseItems}
        />
      )}

      {/* Visit Our Restaurant CTA */}
      {aboutContent.sectionVisibility.visitCta && (
        <section className="py-16 bg-gradient-to-r from-[#0E0E10] via-[#2A0A0A] to-[#0E0E10] text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <div
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--brand-yellow, #FACC15)' }}
            >
              <Flame className="w-4 h-4" aria-hidden="true" />
              <span>{settings.location}</span>
            </div>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
              {aboutContent.visitCtaHeading}
            </h2>
            <p className="text-base sm:text-lg text-neutral-300">
              {aboutContent.visitCtaSubheading}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/contact');
                }}
                className="inline-flex items-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl text-[#141416] font-bold text-base transition-colors"
                style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
              >
                <MapPin className="w-5 h-5" aria-hidden="true" />
                <span>{aboutContent.visitCtaButtonText || 'Visit Our Restaurant'}</span>
              </a>
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/menu');
                }}
                className="inline-flex items-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl text-white font-semibold text-base transition-colors"
                style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Browse Our Menu</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
