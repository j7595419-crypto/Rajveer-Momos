import { useMemo, useState } from 'react';
import { Edit3, MessageCircle, Plus, Search } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import {
  MenuCategory,
  MenuCategoryItem,
  MenuItem,
} from '../data/restaurantData';

interface OurMenuPageProps {
  items: MenuItem[];
  categories: MenuCategoryItem[];
  activeCategory: 'All' | MenuCategory;
  onCategoryChange: (cat: 'All' | MenuCategory) => void;
  onAddToOrder: (item: MenuItem, portion: 'Half' | 'Full') => void;
  onQuickWhatsAppItem: (item: MenuItem, portion: 'Half' | 'Full') => void;
  onOpenAdminMenu: () => void;
}

function DietaryMark({ dietary }: { dietary: 'Veg' | 'Non-Veg' }) {
  const isVeg = dietary === 'Veg';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 border ${
          isVeg ? 'border-emerald-700' : 'border-[#B91C1C]'
        } rounded-[2px]`}
        aria-hidden="true"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isVeg ? 'bg-emerald-700' : 'bg-[#B91C1C]'
          }`}
        />
      </span>
      <span>{dietary}</span>
    </span>
  );
}

export function OurMenuPage({
  items,
  categories,
  activeCategory,
  onCategoryChange,
  onAddToOrder,
  onQuickWhatsAppItem,
  onOpenAdminMenu,
}: OurMenuPageProps) {
  const [dietFilter, setDietFilter] = useState<'All' | 'Veg' | 'Non-Veg'>('All');
  const [sortOrder, setSortOrder] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [portionById, setPortionById] = useState<Record<string, 'Half' | 'Full'>>({});

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible),
    [categories]
  );

  const visibleCategorySet = useMemo(
    () => new Set(visibleCategories.map((c) => c.name)),
    [visibleCategories]
  );

  const primaryNames = useMemo(
    () => visibleCategories.slice(0, 6),
    [visibleCategories]
  );
  const extraNames = useMemo(
    () => visibleCategories.slice(6),
    [visibleCategories]
  );

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (visibleCategorySet.size > 0 && !visibleCategorySet.has(item.category)) {
        return false;
      }
      const matchCat = activeCategory === 'All' || item.category === activeCategory;
      const matchDiet = dietFilter === 'All' || item.dietary === dietFilter;
      const matchSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      return matchCat && matchDiet && matchSearch;
    });

    if (sortOrder === 'default') return list;

    return [...list].sort((a, b) => {
      const priceA = Number(a.priceFull || a.priceHalf || 0);
      const priceB = Number(b.priceFull || b.priceHalf || 0);
      if (!priceA && !priceB) return 0;
      if (!priceA) return 1;
      if (!priceB) return -1;
      return sortOrder === 'price-asc' ? priceA - priceB : priceB - priceA;
    });
  }, [items, visibleCategorySet, activeCategory, dietFilter, searchQuery, sortOrder]);

  const getPortion = (id: string): 'Half' | 'Full' =>
    portionById[id] || 'Full';

  const setPortion = (id: string, portion: 'Half' | 'Full') => {
    setPortionById((prev) => ({ ...prev, [id]: portion }));
  };

  return (
    <div>
      {/* Page Header Banner */}
      <section className="bg-[#0E0E10] text-white py-12 sm:py-16 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p
              className="text-sm font-semibold tracking-wide"
              style={{ color: 'var(--brand-yellow, #FACC15)' }}
            >
              Rajbir Momos Center · Digital Food Menu
            </p>
            <h1
              className="font-display font-extrabold text-white tracking-tight"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
            >
              Our Momos Menu
            </h1>
            <p className="text-base text-neutral-300 leading-relaxed">
              Browse all {visibleCategories.length} momos categories—Fried, Tandoori,
              Steamed, Veg, Non-Veg, Kurkure, Afghani, Peri Peri, Chilli, Gravy,
              Cheese, and Special Momos.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAdminMenu}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl text-[#141416] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
          >
            <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Edit Prices &amp; Photos (Admin)</span>
          </button>
        </div>
      </section>

      {/* Main Menu Catalog */}
      <section className="py-12 sm:py-16 bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Search, Sort & Veg/Non-Veg Toggle */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fried, tandoori, kurkure, afghani, cheese..."
                aria-label="Search momos menu"
                className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-neutral-200 text-sm text-[#141416] placeholder:text-neutral-400 focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'default' | 'price-asc' | 'price-desc')}
                aria-label="Sort menu items"
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white border border-neutral-200 text-xs font-semibold text-neutral-700 focus:outline-none focus:border-[#DC2626]"
              >
                <option value="default">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>

              <div
                role="group"
                aria-label="Filter by Veg or Non-Veg"
                className="inline-flex items-center p-1 bg-neutral-200/70 rounded-xl"
              >
                {(['All', 'Veg', 'Non-Veg'] as const).map((diet) => (
                  <button
                    key={diet}
                    type="button"
                    onClick={() => setDietFilter(diet)}
                    className={`px-3.5 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      dietFilter === diet
                        ? 'bg-white text-[#141416] shadow-sm'
                        : 'text-neutral-600 hover:text-[#141416]'
                    }`}
                  >
                    {diet}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Requested Filter Bar */}
          <div className="space-y-3 mb-8">
            <div
              role="tablist"
              aria-label="Primary menu filters"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'All'}
                onClick={() => onCategoryChange('All')}
                className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === 'All'
                    ? 'text-white'
                    : 'bg-white text-neutral-800 border border-neutral-200 hover:border-[#DC2626]'
                }`}
                style={{
                  backgroundColor:
                    activeCategory === 'All' ? 'var(--brand-red, #DC2626)' : undefined,
                }}
              >
                All
              </button>
              {primaryNames.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat.name}
                  onClick={() => onCategoryChange(cat.name)}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat.name
                      ? 'text-white'
                      : 'bg-white text-neutral-800 border border-neutral-200 hover:border-[#DC2626]'
                  }`}
                  style={{
                    backgroundColor:
                      activeCategory === cat.name ? 'var(--brand-red, #DC2626)' : undefined,
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Extended Specialty Filters */}
            {extraNames.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-neutral-500 mr-1">
                  More Varieties:
                </span>
                {extraNames.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.name)}
                    className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategory === cat.name
                        ? 'bg-[#141416] text-[#FACC15]'
                        : 'bg-white text-neutral-700 border border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeCategory === 'All' && !searchQuery && (
            <p className="text-xs text-neutral-500 mb-6">
              Showing {filteredItems.length} momos items across {visibleCategories.length} categories.
            </p>
          )}

          {/* Food Cards Grid */}
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-neutral-200 p-10 text-center space-y-3">
              <p className="font-display font-semibold text-lg text-[#141416]">
                No dishes found for this filter
              </p>
              <p className="text-sm text-neutral-600">
                Try switching back to All or add a new dish in the Admin Panel.
              </p>
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('All');
                  setDietFilter('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 min-h-[40px] rounded-lg bg-[#DC2626] text-white text-sm font-semibold cursor-pointer"
              >
                Show All Menu Items
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {filteredItems.map((item) => {
                const selectedPortion = getPortion(item.id);
                const activePrice =
                  selectedPortion === 'Half' ? item.priceHalf : item.priceFull;
                const isAvailable = item.available !== false;

                return (
                  <article
                    key={item.id}
                    className={`group flex flex-col bg-white rounded-2xl border border-neutral-200 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                      !isAvailable ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#141416]">
                      <FoodImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {!isAvailable && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                          <span className="px-3 py-1 rounded-md bg-white text-[#141416] text-xs font-bold">
                            Currently Unavailable
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                          <span className="font-medium text-neutral-600 truncate">
                            {item.category}
                          </span>
                          <DietaryMark dietary={item.dietary} />
                        </div>

                        <h2 className="font-display font-bold text-lg text-[#141416] leading-snug">
                          {item.name}
                        </h2>

                        <p className="text-sm text-neutral-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-neutral-100 space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div
                            role="group"
                            aria-label={`Select portion for ${item.name}`}
                            className="inline-flex items-center p-0.5 bg-neutral-100 rounded-lg"
                          >
                            {(['Half', 'Full'] as const).map((size) => (
                              <button
                                key={size}
                                type="button"
                                onClick={() => setPortion(item.id, size)}
                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                  selectedPortion === size
                                    ? 'bg-[#141416] text-white'
                                    : 'text-neutral-600 hover:text-[#141416]'
                                }`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>

                          <div className="text-right">
                            {activePrice ? (
                              <p className="font-mono font-semibold text-base tabular-nums text-[#141416]">
                                ₹{activePrice}
                              </p>
                            ) : (
                              <button
                                type="button"
                                onClick={onOpenAdminMenu}
                                className="text-xs font-medium text-neutral-500 hover:text-[#DC2626] underline underline-offset-2 cursor-pointer"
                              >
                                Price TBD · Edit
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => onAddToOrder(item, selectedPortion)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                            style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                          >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Add to Cart</span>
                          </button>
                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => onQuickWhatsAppItem(item, selectedPortion)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Order Now</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
