import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AboutCustomSection,
  HomeSectionId,
  StoreDataPayload,
} from '../../data/restaurantData';
import { AdminImagePicker } from './AdminImagePicker';

const HOME_SECTION_LABELS: Record<HomeSectionId, string> = {
  hero: 'Hero Banner & Quick Location Strip',
  specials: 'Our Special Momos (4 Highlights)',
  whyChoose: 'Why Choose Us Section',
  offers: 'Customer Reviews & Special Offer Banner',
};

interface EditorBaseProps {
  draft: StoreDataPayload;
  onChange: (updater: (prev: StoreDataPayload) => StoreDataPayload) => void;
  adminToken: string;
  onError: (msg: string) => void;
}

export function HomeEditor({ draft, onChange, adminToken, onError }: EditorBaseProps) {
  const { homeContent, reviews } = draft;

  const updateHome = (patch: Partial<typeof homeContent>) => {
    onChange((prev) => ({
      ...prev,
      homeContent: { ...prev.homeContent, ...patch },
    }));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= homeContent.sectionOrder.length) return;
    const copy = [...homeContent.sectionOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    updateHome({ sectionOrder: copy });
  };

  const addReview = () => {
    onChange((prev) => ({
      ...prev,
      reviews: [
        ...prev.reviews,
        {
          id: `rev-${Date.now()}`,
          reviewerName: 'New Customer Review',
          visitLabel: 'City Centre, Dhanbad',
          rating: 5,
          comment: 'Add genuine customer feedback here.',
        },
      ],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Hero Banner Content &amp; Background Photo
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Main Hero Heading
            </label>
            <input
              type="text"
              value={homeContent.heroHeading}
              onChange={(e) => updateHome({ heroHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#DC2626]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Hero Subheading / Tagline
            </label>
            <input
              type="text"
              value={homeContent.heroSubheading}
              onChange={(e) => updateHome({ heroSubheading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#DC2626]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Hero Description
          </label>
          <textarea
            rows={2}
            value={homeContent.heroDescription}
            onChange={(e) => updateHome({ heroDescription: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#DC2626]"
          />
        </div>

        <AdminImagePicker
          label="Hero Banner Photograph"
          value={homeContent.heroImage}
          onChange={(url) => updateHome({ heroImage: url })}
          adminToken={adminToken}
          onError={onError}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Order Button Label
            </label>
            <input
              type="text"
              value={homeContent.heroPrimaryCta}
              onChange={(e) => updateHome({ heroPrimaryCta: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              WhatsApp Button Label
            </label>
            <input
              type="text"
              value={homeContent.heroWhatsAppCta}
              onChange={(e) => updateHome({ heroWhatsAppCta: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Menu Button Label
            </label>
            <input
              type="text"
              value={homeContent.heroMenuCta}
              onChange={(e) => updateHome({ heroMenuCta: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Special Momos & Why Choose Headings */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Home Page Section Headings &amp; Features
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Specials Section Kicker
            </label>
            <input
              type="text"
              value={homeContent.specialsKicker}
              onChange={(e) => updateHome({ specialsKicker: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Specials Section Heading
            </label>
            <input
              type="text"
              value={homeContent.specialsHeading}
              onChange={(e) => updateHome({ specialsHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Why Choose Us Kicker
            </label>
            <input
              type="text"
              value={homeContent.whyChooseKicker}
              onChange={(e) => updateHome({ whyChooseKicker: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Why Choose Us Heading
            </label>
            <input
              type="text"
              value={homeContent.whyChooseHeading}
              onChange={(e) => updateHome({ whyChooseHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Why Choose Us Subheading
          </label>
          <input
            type="text"
            value={homeContent.whyChooseSubheading}
            onChange={(e) => updateHome({ whyChooseSubheading: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {homeContent.whyChooseItems.map((feat, idx) => (
            <div key={feat.id} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-2">
              <input
                type="text"
                value={feat.title}
                onChange={(e) => {
                  const next = [...homeContent.whyChooseItems];
                  next[idx] = { ...feat, title: e.target.value };
                  updateHome({ whyChooseItems: next });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-bold"
              />
              <textarea
                rows={2}
                value={feat.description}
                onChange={(e) => {
                  const next = [...homeContent.whyChooseItems];
                  next[idx] = { ...feat, description: e.target.value };
                  updateHome({ whyChooseItems: next });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section Order & Visibility */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-3">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Home Page Section Order &amp; Show/Hide
        </h3>
        <div className="space-y-2">
          {homeContent.sectionOrder.map((secId, idx) => (
            <div
              key={secId}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200"
            >
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#141416] cursor-pointer">
                <input
                  type="checkbox"
                  checked={homeContent.sectionVisibility[secId]}
                  onChange={(e) =>
                    updateHome({
                      sectionVisibility: {
                        ...homeContent.sectionVisibility,
                        [secId]: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[#DC2626]"
                />
                <span>{HOME_SECTION_LABELS[secId]}</span>
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  aria-label="Move section up"
                  className="p-1.5 rounded-lg border border-neutral-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === homeContent.sectionOrder.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  aria-label="Move section down"
                  className="p-1.5 rounded-lg border border-neutral-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Reviews Editor */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#141416]">
              Customer Reviews on Home Page
            </h3>
            <p className="text-xs text-neutral-500">
              Replace sample placeholders with genuine guest feedback.
            </p>
          </div>
          <button
            type="button"
            onClick={addReview}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#141416] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Review</span>
          </button>
        </div>

        <div className="space-y-3">
          {reviews.map((rev, idx) => (
            <div key={rev.id} className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={rev.reviewerName}
                  onChange={(e) => {
                    const copy = [...reviews];
                    copy[idx] = { ...rev, reviewerName: e.target.value };
                    onChange((p) => ({ ...p, reviews: copy }));
                  }}
                  placeholder="Customer Name"
                  className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold"
                />
                <input
                  type="text"
                  value={rev.visitLabel}
                  onChange={(e) => {
                    const copy = [...reviews];
                    copy[idx] = { ...rev, visitLabel: e.target.value };
                    onChange((p) => ({ ...p, reviews: copy }));
                  }}
                  placeholder="Visit / Order Type"
                  className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => {
                          const copy = [...reviews];
                          copy[idx] = { ...rev, rating: star };
                          onChange((p) => ({ ...p, reviews: copy }));
                        }}
                        aria-label={`Set ${star} stars`}
                        className="cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= rev.rating
                              ? 'fill-[#FACC15] text-[#EAB308]'
                              : 'text-neutral-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        reviews: p.reviews.filter((r) => r.id !== rev.id),
                      }))
                    }
                    aria-label="Delete review"
                    className="text-[#DC2626] hover:underline text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={rev.comment}
                onChange={(e) => {
                  const copy = [...reviews];
                  copy[idx] = { ...rev, comment: e.target.value };
                  onChange((p) => ({ ...p, reviews: copy }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AboutEditor({ draft, onChange, adminToken, onError }: EditorBaseProps) {
  const { aboutContent } = draft;

  const updateAbout = (patch: Partial<typeof aboutContent>) => {
    onChange((prev) => ({
      ...prev,
      aboutContent: { ...prev.aboutContent, ...patch },
    }));
  };

  const addCustomSection = () => {
    const newSec: AboutCustomSection = {
      id: `about-sec-${Date.now()}`,
      heading: 'New Story / Kitchen Highlight',
      body: 'Describe your hygiene standards, fresh ingredients, or catering service.',
      image: '',
      visible: true,
    };
    updateAbout({ customSections: [...aboutContent.customSections, newSec] });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          About Page Intro &amp; Banner
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Banner Kicker
            </label>
            <input
              type="text"
              value={aboutContent.bannerKicker}
              onChange={(e) => updateAbout({ bannerKicker: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Banner Heading
            </label>
            <input
              type="text"
              value={aboutContent.bannerHeading}
              onChange={(e) => updateAbout({ bannerHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Introduction Paragraph
          </label>
          <textarea
            rows={3}
            value={aboutContent.bannerIntro}
            onChange={(e) => updateAbout({ bannerIntro: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Our Story, Philosophy &amp; Mission
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Story Kicker
            </label>
            <input
              type="text"
              value={aboutContent.storyKicker}
              onChange={(e) => updateAbout({ storyKicker: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Story Heading
            </label>
            <input
              type="text"
              value={aboutContent.storyHeading}
              onChange={(e) => updateAbout({ storyHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
        <textarea
          rows={2}
          value={aboutContent.storyParagraph1}
          onChange={(e) => updateAbout({ storyParagraph1: e.target.value })}
          placeholder="Story Paragraph 1"
          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
        />
        <textarea
          rows={2}
          value={aboutContent.storyParagraph2}
          onChange={(e) => updateAbout({ storyParagraph2: e.target.value })}
          placeholder="Story Paragraph 2"
          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700">
              Food Philosophy Heading &amp; Text
            </label>
            <input
              type="text"
              value={aboutContent.philosophyHeading}
              onChange={(e) => updateAbout({ philosophyHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold"
            />
            <textarea
              rows={3}
              value={aboutContent.philosophyText}
              onChange={(e) => updateAbout({ philosophyText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-700">
              Our Mission Heading &amp; Text
            </label>
            <input
              type="text"
              value={aboutContent.missionHeading}
              onChange={(e) => updateAbout({ missionHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold"
            />
            <textarea
              rows={3}
              value={aboutContent.missionText}
              onChange={(e) => updateAbout({ missionText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
      </div>

      {/* About Story 4 Photos */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          About Page Food Photography Grid
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AdminImagePicker
            label="Photo 1 (Steamed)"
            value={aboutContent.photos.steamed}
            onChange={(url) =>
              updateAbout({ photos: { ...aboutContent.photos, steamed: url } })
            }
            adminToken={adminToken}
            onError={onError}
          />
          <AdminImagePicker
            label="Photo 2 (Tandoori)"
            value={aboutContent.photos.tandoori}
            onChange={(url) =>
              updateAbout({ photos: { ...aboutContent.photos, tandoori: url } })
            }
            adminToken={adminToken}
            onError={onError}
          />
          <AdminImagePicker
            label="Photo 3 (Fried)"
            value={aboutContent.photos.fried}
            onChange={(url) =>
              updateAbout({ photos: { ...aboutContent.photos, fried: url } })
            }
            adminToken={adminToken}
            onError={onError}
          />
          <AdminImagePicker
            label="Photo 4 (Special Platter)"
            value={aboutContent.photos.special}
            onChange={(url) =>
              updateAbout({ photos: { ...aboutContent.photos, special: url } })
            }
            adminToken={adminToken}
            onError={onError}
          />
        </div>
      </div>

      {/* Custom Sections */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#141416]">
              Custom About Sections
            </h3>
            <p className="text-xs text-neutral-500">
              Add extra story blocks, hygiene highlights, or catering details.
            </p>
          </div>
          <button
            type="button"
            onClick={addCustomSection}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#141416] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Section</span>
          </button>
        </div>

        {aboutContent.customSections.map((sec, idx) => (
          <div key={sec.id} className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sec.visible}
                  onChange={(e) => {
                    const copy = [...aboutContent.customSections];
                    copy[idx] = { ...sec, visible: e.target.checked };
                    updateAbout({ customSections: copy });
                  }}
                  className="w-4 h-4 accent-[#DC2626]"
                />
                <span>Show Section</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  updateAbout({
                    customSections: aboutContent.customSections.filter((s) => s.id !== sec.id),
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
            <input
              type="text"
              value={sec.heading}
              onChange={(e) => {
                const copy = [...aboutContent.customSections];
                copy[idx] = { ...sec, heading: e.target.value };
                updateAbout({ customSections: copy });
              }}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
            />
            <textarea
              rows={2}
              value={sec.body}
              onChange={(e) => {
                const copy = [...aboutContent.customSections];
                copy[idx] = { ...sec, body: e.target.value };
                updateAbout({ customSections: copy });
              }}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm"
            />
            <AdminImagePicker
              label="Optional Section Photo"
              value={sec.image}
              onChange={(url) => {
                const copy = [...aboutContent.customSections];
                copy[idx] = { ...sec, image: url };
                updateAbout({ customSections: copy });
              }}
              adminToken={adminToken}
              onError={onError}
            />
          </div>
        ))}
      </div>

      {/* Section Visibility */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-3">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Show / Hide Built-in About Sections
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(
            [
              ['banner', 'Top About Banner'],
              ['story', 'Our Story & 4 Photos'],
              ['philosophyMission', 'Philosophy & Mission Cards'],
              ['specialties', '12 Signature Categories'],
              ['whyChoose', 'Why Choose Us Section'],
              ['visitCta', 'Visit Our Restaurant CTA'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200 text-xs font-semibold cursor-pointer"
            >
              <input
                type="checkbox"
                checked={aboutContent.sectionVisibility[key]}
                onChange={(e) =>
                  updateAbout({
                    sectionVisibility: {
                      ...aboutContent.sectionVisibility,
                      [key]: e.target.checked,
                    },
                  })
                }
                className="w-4 h-4 accent-[#DC2626]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactEditor({
  draft,
  onChange,
}: Omit<EditorBaseProps, 'adminToken' | 'onError'>) {
  const { settings, contactContent } = draft;

  const updateSettings = (patch: Partial<typeof settings>) =>
    onChange((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  const updateContact = (patch: Partial<typeof contactContent>) =>
    onChange((prev) => ({
      ...prev,
      contactContent: { ...prev.contactContent, ...patch },
    }));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Contact Details, WhatsApp &amp; Opening Hours
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={settings.contactNumber}
              onChange={(e) => updateSettings({ contactNumber: e.target.value })}
              placeholder="e.g. +91 98765 43210"
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              WhatsApp Order Number (with country code)
            </label>
            <input
              type="tel"
              value={settings.whatsappNumber}
              onChange={(e) => updateSettings({ whatsappNumber: e.target.value })}
              placeholder="e.g. 919876543210"
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={settings.emailAddress}
              onChange={(e) => updateSettings({ emailAddress: e.target.value })}
              placeholder="e.g. contact@rajbirmomos.com"
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Opening Hours
            </label>
            <input
              type="text"
              value={settings.businessHours}
              onChange={(e) => updateSettings({ businessHours: e.target.value })}
              placeholder="e.g. Daily 3:00 PM – 10:30 PM"
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Shop Address / Location
          </label>
          <input
            type="text"
            value={settings.location}
            onChange={(e) => updateSettings({ location: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Google Maps Embed URL
            </label>
            <input
              type="url"
              value={settings.googleMapsEmbedUrl}
              onChange={(e) => updateSettings({ googleMapsEmbedUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Google Maps Directions Link
            </label>
            <input
              type="url"
              value={settings.googleMapsLink}
              onChange={(e) => updateSettings({ googleMapsLink: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Contact Us Page Headings &amp; Social Handles
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Page Heading
            </label>
            <input
              type="text"
              value={contactContent.pageHeading}
              onChange={(e) => updateContact({ pageHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Contact Form Heading
            </label>
            <input
              type="text"
              value={contactContent.formHeading}
              onChange={(e) => updateContact({ formHeading: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
        <textarea
          rows={2}
          value={contactContent.pageDescription}
          onChange={(e) => updateContact({ pageDescription: e.target.value })}
          placeholder="Page description"
          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
        />
        <textarea
          rows={2}
          value={contactContent.formDescription}
          onChange={(e) => updateContact({ formDescription: e.target.value })}
          placeholder="Form description"
          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Instagram Handle
            </label>
            <input
              type="text"
              value={settings.instagramHandle}
              onChange={(e) => updateSettings({ instagramHandle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Facebook Page Name
            </label>
            <input
              type="text"
              value={settings.facebookHandle}
              onChange={(e) => updateSettings({ facebookHandle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsEditor({
  draft,
  onChange,
  adminToken,
  onError,
  onResetDefaults,
}: EditorBaseProps & { onResetDefaults: () => void }) {
  const { settings } = draft;
  const updateSettings = (patch: Partial<typeof settings>) =>
    onChange((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Restaurant Identity &amp; Logos
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Business Name
            </label>
            <input
              type="text"
              value={settings.businessName}
              onChange={(e) => updateSettings({ businessName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Hindi Business Name
            </label>
            <input
              type="text"
              value={settings.hindiName}
              onChange={(e) => updateSettings({ hindiName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Primary Tagline
            </label>
            <input
              type="text"
              value={settings.tagline}
              onChange={(e) => updateSettings({ tagline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Sub-Tagline
            </label>
            <input
              type="text"
              value={settings.subTagline}
              onChange={(e) => updateSettings({ subTagline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <AdminImagePicker
            label="Primary Header/Footer Logo"
            value={settings.logoUrl}
            onChange={(url) => updateSettings({ logoUrl: url })}
            adminToken={adminToken}
            onError={onError}
          />
          <AdminImagePicker
            label="Royal Heritage Logo"
            value={settings.royalLogoUrl}
            onChange={(url) => updateSettings({ royalLogoUrl: url })}
            adminToken={adminToken}
            onError={onError}
          />
          <AdminImagePicker
            label="Website Browser Favicon"
            value={settings.faviconUrl}
            onChange={(url) => updateSettings({ faviconUrl: url })}
            adminToken={adminToken}
            onError={onError}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Brand Theme Colors (Red, Yellow/Gold, Black)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(
            [
              ['primaryRed', 'Primary Accent Red'],
              ['accentYellow', 'Highlight Yellow / Gold'],
              ['darkBg', 'Header & Footer Black'],
            ] as const
          ).map(([field, label]) => (
            <div key={field} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-2">
              <label className="block text-xs font-semibold text-neutral-700">
                {label}
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={settings[field]}
                  onChange={(e) => updateSettings({ [field]: e.target.value })}
                  className="w-10 h-10 rounded-lg border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings[field]}
                  onChange={(e) => updateSettings({ [field]: e.target.value })}
                  className="flex-1 px-2.5 py-2 rounded-lg border border-neutral-300 font-mono text-xs bg-white"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Navigation Labels &amp; Footer Content
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(
            [
              ['home', 'Home Link'],
              ['about', 'About Link'],
              ['menu', 'Menu Link'],
              ['gallery', 'Gallery Link'],
              ['contact', 'Contact Link'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                {label}
              </label>
              <input
                type="text"
                value={settings.navLabels[key]}
                onChange={(e) =>
                  updateSettings({
                    navLabels: { ...settings.navLabels, [key]: e.target.value },
                  })
                }
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Footer Introduction Text
          </label>
          <textarea
            rows={2}
            value={settings.footerIntro}
            onChange={(e) => updateSettings({ footerIntro: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Footer Copyright Text
          </label>
          <input
            type="text"
            value={settings.copyrightText}
            onChange={(e) => updateSettings({ copyrightText: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
          />
        </div>

        <div className="pt-3 border-t border-neutral-200 flex items-center justify-between gap-4">
          <p className="text-xs text-neutral-500">
            Need a fresh start? Reset draft back to clean default restaurant content.
          </p>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-[#DC2626] hover:bg-red-50 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Draft to Defaults</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function SeoEditor({ draft, onChange, adminToken, onError }: EditorBaseProps) {
  const { seo } = draft;
  const updatePageSeo = (
    page: 'home' | 'about' | 'menu' | 'gallery' | 'contact',
    field: 'title' | 'description',
    val: string
  ) => {
    onChange((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [page]: { ...prev.seo[page], [field]: val },
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#141416]">
              Per-Page SEO Titles &amp; Meta Descriptions
            </h3>
            <p className="text-xs text-neutral-500">
              Updates search engine metadata dynamically for each of the 5 pages.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#DC2626] hover:underline"
            >
              <span>sitemap.xml</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#DC2626] hover:underline"
            >
              <span>robots.txt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="space-y-4">
          {(
            [
              ['home', 'Home Page (/)'],
              ['about', 'About Us Page (/about)'],
              ['menu', 'Our Menu Page (/menu)'],
              ['gallery', 'Gallery Page (/gallery)'],
              ['contact', 'Contact Us Page (/contact)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-2.5">
              <p className="font-display font-bold text-xs text-[#DC2626]">{label}</p>
              <input
                type="text"
                value={seo[key].title}
                onChange={(e) => updatePageSeo(key, 'title', e.target.value)}
                placeholder="Meta Title"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
              />
              <textarea
                rows={2}
                value={seo[key].description}
                onChange={(e) => updatePageSeo(key, 'description', e.target.value)}
                placeholder="Meta Description"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
              />
            </div>
          ))}
        </div>

        <AdminImagePicker
          label="OpenGraph Social Share Image"
          value={seo.ogImage}
          onChange={(url) =>
            onChange((prev) => ({ ...prev, seo: { ...prev.seo, ogImage: url } }))
          }
          adminToken={adminToken}
          onError={onError}
        />
      </div>
    </div>
  );
}
