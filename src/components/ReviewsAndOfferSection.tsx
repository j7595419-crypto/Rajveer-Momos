import { Calendar, Edit3, ShoppingBag, Star, Tag } from 'lucide-react';
import {
  OfferBanner,
  OfferItem,
  ReviewPlaceholder,
  sanitizeImageUrl,
} from '../data/restaurantData';
import { FoodImage } from './FoodImage';

interface ReviewsAndOfferSectionProps {
  reviews: ReviewPlaceholder[];
  offerBanner: OfferBanner;
  offers: OfferItem[];
  onEditReviews: () => void;
  onEditOffers: () => void;
  onOrderNow: () => void;
  onGoContact?: () => void;
}

export function ReviewsAndOfferSection({
  reviews,
  offerBanner,
  offers,
  onEditReviews,
  onEditOffers,
  onOrderNow,
  onGoContact,
}: ReviewsAndOfferSectionProps) {
  const activeOffers = offers.filter((o) => o.active);

  return (
    <>
      {/* Customer Reviews */}
      <section className="py-16 sm:py-24 bg-[#FAF9F6] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-2xl">
              <p
                className="text-sm font-semibold tracking-wide"
                style={{ color: 'var(--brand-red, #DC2626)' }}
              >
                Customer Reviews · Editable Sample Placeholders
              </p>
              <h2
                className="font-display font-bold text-[#141416] tracking-tight"
                style={{
                  fontSize: 'clamp(1.75rem, 3vw, 2.5rem)',
                  textWrap: 'balance',
                }}
              >
                Guest Feedback Space
              </h2>
              <p className="text-base text-neutral-600">
                Sample placeholder layout ready for genuine customer reviews once
                collected from your guests.
              </p>
            </div>

            <button
              type="button"
              onClick={onEditReviews}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-neutral-300 bg-white hover:border-[#DC2626] hover:text-[#DC2626] text-neutral-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Edit Reviews (Admin)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="p-6 sm:p-7 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div
                    className="flex items-center gap-1"
                    aria-label={`${rev.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-4 h-4 ${
                          idx < rev.rating
                            ? 'fill-[#FACC15] text-[#EAB308]'
                            : 'text-neutral-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    {rev.comment}
                  </p>
                </div>

                <div className="pt-4 border-t border-neutral-100">
                  <p className="font-display font-bold text-sm text-[#141416]">
                    {rev.reviewerName}
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {rev.visitLabel}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Special Offer / Craving CTA Banner + Active Offers */}
      <section className="relative py-16 sm:py-20 bg-gradient-to-r from-[#0E0E10] via-[#2A0A0A] to-[#0E0E10] text-white border-b border-white/10 overflow-hidden">
        {offerBanner.bannerImage && (
          <div className="absolute inset-0 opacity-25" aria-hidden="true">
            <img
              src={sanitizeImageUrl(offerBanner.bannerImage, '')}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <p
              className="text-sm font-semibold tracking-wide"
              style={{ color: 'var(--brand-yellow, #FACC15)' }}
            >
              {offerBanner.highlightLabel}
            </p>
            <h2
              className="font-display font-extrabold text-white tracking-tight mx-auto"
              style={{
                fontSize: 'clamp(2rem, 4vw, 3rem)',
                textWrap: 'balance',
              }}
            >
              {offerBanner.heading}
            </h2>
            <p className="text-lg sm:text-xl text-neutral-200 max-w-2xl mx-auto">
              {offerBanner.subheading}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={onOrderNow}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl active:scale-[0.98] text-[#141416] font-bold text-base transition-all duration-150 cursor-pointer"
                style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
              >
                <ShoppingBag className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Order Now</span>
              </button>
              <a
                href="/contact"
                onClick={(e) => {
                  if (onGoContact) {
                    e.preventDefault();
                    onGoContact();
                  }
                }}
                className="inline-flex items-center justify-center px-7 py-3.5 min-h-[48px] rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-base transition-colors"
              >
                Find Us on Map
              </a>
              <button
                type="button"
                onClick={onEditOffers}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 min-h-[48px] rounded-xl border border-white/15 hover:border-[#FACC15] text-neutral-200 hover:text-[#FACC15] font-medium text-sm transition-colors cursor-pointer"
              >
                <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Manage Offers</span>
              </button>
            </div>
          </div>

          {activeOffers.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeOffers.map((offer) => (
                <article
                  key={offer.id}
                  className="rounded-2xl bg-white/5 border border-[#FACC15]/30 overflow-hidden flex flex-col justify-between"
                >
                  {offer.image && (
                    <div className="aspect-[16/9] w-full bg-black/40 overflow-hidden">
                      <FoodImage
                        src={offer.image}
                        alt={offer.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {offer.badgeText && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{offer.badgeText}</span>
                          </p>
                        )}
                        {offer.discountDetail && (
                          <span className="text-xs font-mono font-semibold text-white bg-[#DC2626] px-2 py-0.5 rounded">
                            {offer.discountDetail}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-xl text-white">
                        {offer.title}
                      </h3>
                      <p className="text-sm text-neutral-300 leading-relaxed">
                        {offer.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400 truncate">
                        {(offer.startDate || offer.endDate) && (
                          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {offer.startDate && offer.endDate
                            ? `${offer.startDate} – ${offer.endDate}`
                            : offer.validNote || 'City Centre, Dhanbad'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={onOrderNow}
                        className="text-xs font-bold text-[#FACC15] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Order Offer →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
