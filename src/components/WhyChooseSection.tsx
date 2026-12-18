import {
  Flame,
  HeartHandshake,
  Layers,
  Leaf,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { WHY_CHOOSE_FEATURES, WhyChooseFeature } from '../data/restaurantData';

const FEATURE_ICONS: Record<string, typeof Flame> = {
  fresh: Flame,
  taste: Sparkles,
  varieties: Layers,
  options: Leaf,
  chutney: UtensilsCrossed,
  service: HeartHandshake,
};

interface WhyChooseSectionProps {
  kicker?: string;
  heading?: string;
  subheading?: string;
  items?: WhyChooseFeature[];
}

export function WhyChooseSection({
  kicker = 'Why Choose Rajbir Momos Center?',
  heading = 'Crafted Fresh for Every Momo Craving',
  subheading = 'Simple principles behind every plate we serve at City Centre, Dhanbad.',
  items = WHY_CHOOSE_FEATURES,
}: WhyChooseSectionProps) {
  return (
    <section className="py-16 sm:py-24 bg-white border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12 space-y-2">
          <p
            className="text-sm font-semibold tracking-wide"
            style={{ color: 'var(--brand-red, #DC2626)' }}
          >
            {kicker}
          </p>
          <h2
            className="font-display font-bold text-[#141416] tracking-tight"
            style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', textWrap: 'balance' }}
          >
            {heading}
          </h2>
          <p className="text-base text-neutral-600">{subheading}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((feat) => {
            const Icon = FEATURE_ICONS[feat.id] || Flame;
            return (
              <div
                key={feat.id}
                className="p-6 sm:p-7 rounded-2xl bg-[#FAF9F6] border border-neutral-200 flex flex-col gap-4 transition-colors duration-150 hover:border-[#FACC15]"
              >
                <div
                  className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-display font-bold text-lg text-[#141416]">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
