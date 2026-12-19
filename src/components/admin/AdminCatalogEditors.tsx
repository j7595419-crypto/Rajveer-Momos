import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Mail,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  CustomerEnquiry,
  GalleryItem,
  IMAGES,
  MenuCategoryItem,
  MenuItem,
  OfferItem,
  StoreDataPayload,
} from '../../data/restaurantData';
import { AdminUserSession } from './AdminAuthGate';
import { AdminImagePicker, uploadFilesToServer } from './AdminImagePicker';

interface BaseCatalogProps {
  draft: StoreDataPayload;
  onChange: (updater: (prev: StoreDataPayload) => StoreDataPayload) => void;
  adminToken: string;
  onError: (msg: string) => void;
}

export function MenuManagerEditor({
  draft,
  onChange,
  adminToken,
  onError,
}: BaseCatalogProps) {
  const [subTab, setSubTab] = useState<'items' | 'categories'>('items');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'price-asc' | 'price-desc'>('default');
  const [newCategoryName, setNewCategoryName] = useState('');

  const updateItem = (id: string, patch: Partial<MenuItem>) => {
    onChange((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const addItem = () => {
    const firstCat = draft.menuCategories[0]?.name || 'Special Momos';
    const created: MenuItem = {
      id: `momo-${Date.now()}`,
      name: 'New Momos Variety',
      category: firstCat,
      dietary: 'Veg',
      description: 'Freshly prepared momos served hot with signature spicy chutney.',
      image: IMAGES.special,
      priceHalf: '',
      priceFull: '',
      piecesInfo: 'Half / Full Plate',
      available: true,
    };
    onChange((prev) => ({ ...prev, menuItems: [created, ...prev.menuItems] }));
  };

  const deleteItem = (id: string) => {
    onChange((prev) => ({
      ...prev,
      menuItems: prev.menuItems.filter((m) => m.id !== id),
    }));
  };

  const addCategory = (e: FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (draft.menuCategories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      onError('That category already exists.');
      return;
    }
    const created: MenuCategoryItem = {
      id: `cat-${Date.now()}`,
      name: clean,
      visible: true,
    };
    onChange((prev) => ({
      ...prev,
      menuCategories: [...prev.menuCategories, created],
    }));
    setNewCategoryName('');
  };

  const renameCategory = (catId: string, oldName: string, nextName: string) => {
    onChange((prev) => ({
      ...prev,
      menuCategories: prev.menuCategories.map((c) =>
        c.id === catId ? { ...c, name: nextName } : c
      ),
      menuItems: prev.menuItems.map((item) =>
        item.category === oldName ? { ...item, category: nextName } : item
      ),
    }));
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.menuCategories.length) return;
    const copy = [...draft.menuCategories];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onChange((prev) => ({ ...prev, menuCategories: copy }));
  };

  const filteredItems = draft.menuItems
    .filter((item) => {
      const q = search.trim().toLowerCase();
      const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'price-asc' || sortBy === 'price-desc') {
        const pA = Number(a.priceFull || a.priceHalf || 0);
        const pB = Number(b.priceFull || b.priceHalf || 0);
        return sortBy === 'price-asc' ? pA - pB : pB - pA;
      }
      return 0;
    });

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/80">
          <button
            type="button"
            onClick={() => setSubTab('items')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'items' ? 'bg-[#0E0E10] text-white' : 'text-neutral-700'
            }`}
          >
            Food Items ({draft.menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'categories' ? 'bg-[#0E0E10] text-white' : 'text-neutral-700'
            }`}
          >
            Categories ({draft.menuCategories.length})
          </button>
        </div>

        {subTab === 'items' && (
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Momos Dish</span>
          </button>
        )}
      </div>

      {subTab === 'items' ? (
        <div className="space-y-4">
          {/* Search, Category Filter & Sort */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold bg-white"
            >
              <option value="All">All Categories</option>
              {draft.menuCategories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'default' | 'name' | 'price-asc' | 'price-desc')
              }
              aria-label="Sort items"
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold bg-white"
            >
              <option value="default">Sort: Default Order</option>
              <option value="name">Sort: Name (A-Z)</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          <div className="space-y-4">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                  <div className="sm:col-span-5">
                    <AdminImagePicker
                      label="Dish Photo"
                      value={item.image}
                      onChange={(url) => updateItem(item.id, { image: url })}
                      adminToken={adminToken}
                      onError={onError}
                    />
                  </div>

                  <div className="sm:col-span-7 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                          Dish Name
                        </label>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(item.id, { name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm font-semibold"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                            Category
                          </label>
                          <select
                            value={item.category}
                            onChange={(e) => updateItem(item.id, { category: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                          >
                            {draft.menuCategories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                            Veg / Non-Veg
                          </label>
                          <select
                            value={item.dietary}
                            onChange={(e) =>
                              updateItem(item.id, {
                                dietary: e.target.value as 'Veg' | 'Non-Veg',
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                          >
                            <option value="Veg">Veg</option>
                            <option value="Non-Veg">Non-Veg</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                          Half Price (₹)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.priceHalf}
                          onChange={(e) =>
                            updateItem(item.id, {
                              priceHalf: e.target.value.replace(/[^\d]/g, '').slice(0, 5),
                            })
                          }
                          placeholder="TBD"
                          className="w-full px-3 py-2 rounded-lg border border-neutral-300 font-mono text-sm tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                          Full Price (₹)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.priceFull}
                          onChange={(e) =>
                            updateItem(item.id, {
                              priceFull: e.target.value.replace(/[^\d]/g, '').slice(0, 5),
                            })
                          }
                          placeholder="TBD"
                          className="w-full px-3 py-2 rounded-lg border border-neutral-300 font-mono text-sm tabular-nums"
                        />
                      </div>

                      <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-neutral-200 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.available !== false}
                          onChange={(e) =>
                            updateItem(item.id, { available: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#16A34A]"
                        />
                        <span>In Stock</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                        Short Description
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
          <form onSubmit={addCategory} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name (e.g. Baked Momos)"
              className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {draft.menuCategories.map((cat, idx) => (
              <div
                key={cat.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200"
              >
                <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                  <input
                    type="checkbox"
                    checked={cat.visible}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        menuCategories: prev.menuCategories.map((c) =>
                          c.id === cat.id ? { ...c, visible: e.target.checked } : c
                        ),
                      }))
                    }
                    aria-label={`Toggle ${cat.name} visibility`}
                    className="w-4 h-4 accent-[#DC2626]"
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => renameCategory(cat.id, cat.name, e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveCategory(idx, -1)}
                    className="p-1.5 rounded-lg border border-neutral-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draft.menuCategories.length - 1}
                    onClick={() => moveCategory(idx, 1)}
                    className="p-1.5 rounded-lg border border-neutral-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        menuCategories: prev.menuCategories.filter((c) => c.id !== cat.id),
                      }))
                    }
                    className="p-1.5 rounded-lg border border-red-200 text-[#DC2626] bg-white cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function GalleryEditor({
  draft,
  onChange,
  adminToken,
  onError,
}: BaseCatalogProps) {
  const [batchUploading, setBatchUploading] = useState(false);

  const handleMultiUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    e.target.value = '';
    if (!files || files.length === 0) return;

    setBatchUploading(true);
    onError('');
    try {
      const urls = await uploadFilesToServer(files, adminToken);
      const added: GalleryItem[] = urls.map((url, i) => ({
        id: `gal-${Date.now()}-${i}`,
        title: `New Momos Photo ${i + 1}`,
        collection: 'Special Momos Collection',
        categoryLabel: 'Special Momos Collection',
        description: 'Freshly prepared momos plated at Rajbir Momos Center.',
        altText: 'Rajbir Momos Center food photograph',
        image: url,
        menuFilter: draft.menuCategories[0]?.name || 'Special Momos',
        featured: false,
      }));
      onChange((prev) => ({ ...prev, galleryItems: [...added, ...prev.galleryItems] }));
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Batch upload failed.');
    } finally {
      setBatchUploading(false);
    }
  };

  const addEmptyPhoto = () => {
    const created: GalleryItem = {
      id: `gal-${Date.now()}`,
      title: 'Fresh Momos Highlight',
      collection: 'Special Momos Collection',
      categoryLabel: 'Special Momos Collection',
      description: 'Add caption for this gallery image.',
      altText: 'Fresh momos plated with chutney',
      image: IMAGES.special,
      menuFilter: 'Special Momos',
      featured: false,
    };
    onChange((prev) => ({ ...prev, galleryItems: [created, ...prev.galleryItems] }));
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.galleryItems.length) return;
    const copy = [...draft.galleryItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onChange((prev) => ({ ...prev, galleryItems: copy }));
  };

  const updatePhoto = (id: string, patch: Partial<GalleryItem>) => {
    onChange((prev) => ({
      ...prev,
      galleryItems: prev.galleryItems.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-base text-[#141416]">
            Gallery Photo Manager ({draft.galleryItems.length} Photos)
          </h3>
          <p className="text-xs text-neutral-500">
            Upload multiple JPG, PNG, or WebP photos at once, edit alt text, or mark featured.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{batchUploading ? 'Uploading...' : 'Upload Multiple Photos'}</span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleMultiUpload}
            />
          </label>
          <button
            type="button"
            onClick={addEmptyPhoto}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141416] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Card</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {draft.galleryItems.map((item, idx) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.featured}
                  onChange={(e) => updatePhoto(item.id, { featured: e.target.checked })}
                  className="w-4 h-4 accent-[#FACC15]"
                />
                <span>Featured Gallery Highlight</span>
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => movePhoto(idx, -1)}
                  className="p-1.5 rounded-lg border border-neutral-300 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.galleryItems.length - 1}
                  onClick={() => movePhoto(idx, 1)}
                  className="p-1.5 rounded-lg border border-neutral-300 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      galleryItems: prev.galleryItems.filter((g) => g.id !== item.id),
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-[#DC2626] text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5">
                <AdminImagePicker
                  label="Gallery Photo"
                  value={item.image}
                  onChange={(url) => updatePhoto(item.id, { image: url })}
                  adminToken={adminToken}
                  onError={onError}
                />
              </div>
              <div className="sm:col-span-7 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updatePhoto(item.id, { title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Collection Name
                    </label>
                    <input
                      type="text"
                      value={item.collection}
                      onChange={(e) =>
                        updatePhoto(item.id, {
                          collection: e.target.value,
                          categoryLabel: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Alt Text (SEO Accessibility)
                    </label>
                    <input
                      type="text"
                      value={item.altText}
                      onChange={(e) => updatePhoto(item.id, { altText: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Linked Menu Category
                    </label>
                    <select
                      value={item.menuFilter}
                      onChange={(e) => updatePhoto(item.id, { menuFilter: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    >
                      {draft.menuCategories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => updatePhoto(item.id, { description: e.target.value })}
                  placeholder="Photo description"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OffersEditor({
  draft,
  onChange,
  adminToken,
  onError,
}: BaseCatalogProps) {
  const { offerBanner, offers } = draft;

  const addOffer = () => {
    const created: OfferItem = {
      id: `offer-${Date.now()}`,
      title: 'Special Combo Offer',
      badgeText: 'Limited Deal',
      discountDetail: 'Combo Special',
      description: 'Describe your momos combo deal or seasonal discount.',
      startDate: '',
      endDate: '',
      validNote: 'Valid on Dine-In & Takeaway',
      image: '',
      active: true,
    };
    onChange((prev) => ({ ...prev, offers: [created, ...prev.offers] }));
  };

  const updateOffer = (id: string, patch: Partial<OfferItem>) => {
    onChange((prev) => ({
      ...prev,
      offers: prev.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-[#141416]">
          Special Offer Banner
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Highlight Label
            </label>
            <input
              type="text"
              value={offerBanner.highlightLabel}
              onChange={(e) =>
                onChange((p) => ({
                  ...p,
                  offerBanner: { ...p.offerBanner, highlightLabel: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Main Offer Heading
            </label>
            <input
              type="text"
              value={offerBanner.heading}
              onChange={(e) =>
                onChange((p) => ({
                  ...p,
                  offerBanner: { ...p.offerBanner, heading: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
            />
          </div>
        </div>
        <input
          type="text"
          value={offerBanner.subheading}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              offerBanner: { ...p.offerBanner, subheading: e.target.value },
            }))
          }
          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
        />
        <AdminImagePicker
          label="Optional Banner Backdrop Photo"
          value={offerBanner.bannerImage}
          onChange={(url) =>
            onChange((p) => ({
              ...p,
              offerBanner: { ...p.offerBanner, bannerImage: url },
            }))
          }
          adminToken={adminToken}
          onError={onError}
        />
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#141416]">
              Promotional Offer Cards ({offers.length})
            </h3>
            <p className="text-xs text-neutral-500">
              Active offers display directly in the homepage offer section.
            </p>
          </div>
          <button
            type="button"
            onClick={addOffer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Offer</span>
          </button>
        </div>

        {offers.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-neutral-300 text-center space-y-2">
            <ImagePlus className="w-8 h-8 text-neutral-400 mx-auto" />
            <p className="text-sm font-semibold text-neutral-700">No offers added yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={offer.active}
                      onChange={(e) => updateOffer(offer.id, { active: e.target.checked })}
                      className="w-4 h-4 accent-[#DC2626]"
                    />
                    <span>Active on Live Website</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        offers: p.offers.filter((o) => o.id !== offer.id),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={offer.title}
                    onChange={(e) => updateOffer(offer.id, { title: e.target.value })}
                    placeholder="Offer Title"
                    className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
                  />
                  <input
                    type="text"
                    value={offer.badgeText}
                    onChange={(e) => updateOffer(offer.id, { badgeText: e.target.value })}
                    placeholder="Badge (e.g. Evening Deal)"
                    className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={offer.discountDetail}
                    onChange={(e) => updateOffer(offer.id, { discountDetail: e.target.value })}
                    placeholder="Discount (e.g. 20% OFF)"
                    className="px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-mono font-semibold"
                  />
                </div>

                <textarea
                  rows={2}
                  value={offer.description}
                  onChange={(e) => updateOffer(offer.id, { description: e.target.value })}
                  placeholder="Offer details..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={offer.startDate}
                      onChange={(e) => updateOffer(offer.id, { startDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={offer.endDate}
                      onChange={(e) => updateOffer(offer.id, { endDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Validity Note
                    </label>
                    <input
                      type="text"
                      value={offer.validNote}
                      onChange={(e) => updateOffer(offer.id, { validNote: e.target.value })}
                      placeholder="e.g. Valid 5 PM – 9 PM"
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs"
                    />
                  </div>
                </div>

                <AdminImagePicker
                  label="Optional Offer Card Photo"
                  value={offer.image}
                  onChange={(url) => updateOffer(offer.id, { image: url })}
                  adminToken={adminToken}
                  onError={onError}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function EnquiriesEditor({
  enquiries,
  adminToken,
  onEnquiriesChange,
  onError,
}: {
  enquiries: CustomerEnquiry[];
  adminToken: string;
  onEnquiriesChange: (next: CustomerEnquiry[]) => void;
  onError: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'New' | 'Contacted' | 'Resolved'>('All');

  const handleStatusChange = async (id: string, status: CustomerEnquiry['status']) => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'RajbirAdmin',
      };
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        onError('Could not update enquiry status.');
        return;
      }
      onEnquiriesChange(enquiries.map((e) => (e.id === id ? { ...e, status } : e)));
    } catch {
      onError('Network error updating enquiry.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'RajbirAdmin' };
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      if (!res.ok) {
        onError('Could not delete enquiry.');
        return;
      }
      onEnquiriesChange(enquiries.filter((e) => e.id !== id));
    } catch {
      onError('Network error deleting enquiry.');
    }
  };

  const filtered = enquiries.filter((e) => {
    const matchStatus = statusFilter === 'All' || e.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.mobileNumber.toLowerCase().includes(q) ||
      e.message.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name, phone, or message..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'All' | 'New' | 'Contacted' | 'Resolved')
          }
          className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold bg-white"
        >
          <option value="All">All Statuses ({enquiries.length})</option>
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center space-y-2">
          <MessageCircle className="w-8 h-8 text-neutral-400 mx-auto" />
          <p className="font-display font-semibold text-base text-[#141416]">
            No customer enquiries yet
          </p>
          <p className="text-xs text-neutral-500">
            Messages submitted via the Contact Us page form appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enq) => (
            <div
              key={enq.id}
              className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-base text-[#141416]">
                    {enq.fullName}
                  </p>
                  <p className="text-xs font-mono text-neutral-600 mt-0.5">
                    {enq.mobileNumber}
                    {enq.emailAddress ? ` · ${enq.emailAddress}` : ''} ·{' '}
                    {new Date(enq.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={enq.status}
                    onChange={(e) =>
                      handleStatusChange(enq.id, e.target.value as CustomerEnquiry['status'])
                    }
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                      enq.status === 'New'
                        ? 'bg-red-50 border-red-200 text-[#DC2626]'
                        : enq.status === 'Contacted'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Resolved">Resolved</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleDelete(enq.id)}
                    aria-label="Delete enquiry"
                    className="p-2 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-neutral-700 bg-[#FAF9F6] border border-neutral-200 rounded-xl p-3.5 whitespace-pre-line">
                {enq.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: 'super_admin' | 'editor';
  createdAt: string;
}

export function ProfileRolesEditor({
  adminToken,
  authMode,
  user,
  onUserUpdated,
  onError,
}: {
  adminToken: string;
  authMode: 'env' | 'claimed';
  user: AdminUserSession;
  onUserUpdated: (token: string, nextUser: AdminUserSession) => void;
  onError: (msg: string) => void;
}) {
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPwd, setNewUserPwd] = useState('');
  const [newUserRole, setNewUserRole] = useState<'editor' | 'super_admin'>('editor');
  const [userMsg, setUserMsg] = useState('');

  useEffect(() => {
    setUsername(user.username);
    setEmail(user.email);
  }, [user.username, user.email]);

  const buildHeaders = (withJson = false): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'RajbirAdmin' };
    if (withJson) h['Content-Type'] = 'application/json';
    if (adminToken) h.Authorization = `Bearer ${adminToken}`;
    return h;
  };

  useEffect(() => {
    if (user.role !== 'super_admin' || authMode !== 'claimed') return;
    fetch('/api/admin/users', {
      credentials: 'include',
      headers: buildHeaders(false),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { users?: AdminUserRow[] } | null) => {
        if (data?.users) setUsers(data.users);
      })
      .catch(() => {});
  }, [adminToken, authMode, user.role]);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    onError('');
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ username: username.trim(), email: email.trim().toLowerCase() }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUserSession;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        onError(data.error || 'Could not update profile.');
        return;
      }
      onUserUpdated(data.token, data.user);
      setProfileMsg('Profile updated successfully.');
    } catch {
      onError('Network error updating profile.');
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    onError('');
    if (newPassword.length < 8) {
      onError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onError('New passwords do not match.');
      return;
    }
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; message?: string; error?: string };
      if (!res.ok) {
        onError(data.error || 'Could not change password.');
        return;
      }
      if (data.token) {
        onUserUpdated(data.token, user);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg(data.message || 'Password updated successfully.');
    } catch {
      onError('Network error changing password.');
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    onError('');
    setUserMsg('');
    if (newUserPwd.length < 8) {
      onError('Staff password must be at least 8 characters long.');
      return;
    }
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          username: newUserUsername.trim(),
          email: newUserEmail.trim().toLowerCase(),
          password: newUserPwd,
          role: newUserRole,
        }),
      });
      const data = (await res.json()) as { user?: AdminUserRow; error?: string };
      if (!res.ok || !data.user) {
        onError(data.error || 'Could not create team account.');
        return;
      }
      setUsers((prev) => [...prev, data.user!]);
      setNewUserUsername('');
      setNewUserEmail('');
      setNewUserPwd('');
      setUserMsg(`Account created for ${data.user.email}.`);
    } catch {
      onError('Network error creating team account.');
    }
  };

  const handleDeleteUser = async (id: string) => {
    onError('');
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildHeaders(false),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        onError(data.error || 'Could not remove team account.');
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch {
      onError('Network error removing team account.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Secure Account Settings</span>
          </div>
          <h3 className="font-display font-bold text-base text-[#141416]">
            Signed-In Admin Account
          </h3>
          <p className="text-xs text-neutral-600">
            Email: <strong className="font-mono text-[#141416]">{user.email}</strong> · Role:{' '}
            <strong className="text-[#DC2626]">
              {user.role === 'super_admin' ? 'Super Admin' : 'Editor'}
            </strong>
          </p>
        </div>

        {authMode === 'env' ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-neutral-200 p-4 flex items-start gap-3 text-xs text-neutral-700 leading-relaxed">
            <Mail className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Login credentials are currently managed by the{' '}
              <code className="font-mono bg-neutral-200/70 px-1 rounded">ADMIN_EMAIL</code> and{' '}
              <code className="font-mono bg-neutral-200/70 px-1 rounded">ADMIN_PASSWORD</code>{' '}
              environment secrets. Update them in the AI Studio Secrets panel to change them.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form onSubmit={handleProfileSave} className="space-y-3">
              <p className="text-xs font-bold text-neutral-800">Profile Details</p>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Display Name"
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin Email Address"
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
              {profileMsg && <p className="text-xs text-emerald-700 font-semibold">{profileMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#141416] text-white text-xs font-semibold cursor-pointer"
              >
                Update Profile
              </button>
            </form>

            <form onSubmit={handlePasswordChange} className="space-y-3">
              <p className="text-xs font-bold text-neutral-800">Change Password</p>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ characters)"
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm"
              />
              {pwdMsg && <p className="text-xs text-emerald-700 font-semibold">{pwdMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Change Password
              </button>
            </form>
          </div>
        )}
      </div>

      {user.role === 'super_admin' && authMode === 'claimed' && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#DC2626]" />
              <h3 className="font-display font-bold text-base text-[#141416]">
                Role-Based Access &amp; Staff Accounts
              </h3>
            </div>
            <p className="text-xs text-neutral-500">
              Add authorized team members with their own email and encrypted password.
            </p>
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input
              type="text"
              required
              value={newUserUsername}
              onChange={(e) => setNewUserUsername(e.target.value)}
              placeholder="Name"
              className="px-3 py-2.5 rounded-lg border border-neutral-300 text-xs"
            />
            <input
              type="email"
              required
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="Email address"
              className="px-3 py-2.5 rounded-lg border border-neutral-300 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newUserPwd}
              onChange={(e) => setNewUserPwd(e.target.value)}
              placeholder="Password (8+ chars)"
              className="px-3 py-2.5 rounded-lg border border-neutral-300 text-xs"
            />
            <select
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value as 'editor' | 'super_admin')}
              className="px-3 py-2.5 rounded-lg border border-neutral-300 text-xs bg-white"
            >
              <option value="editor">Editor</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              Add User
            </button>
          </form>

          {userMsg && <p className="text-xs text-emerald-700 font-semibold">{userMsg}</p>}

          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200 text-xs"
              >
                <div>
                  <span className="font-bold text-[#141416]">{u.username}</span>{' '}
                  <span className="text-neutral-500 font-mono">({u.email})</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 rounded bg-[#0E0E10] text-[#FACC15] font-semibold">
                    {u.role === 'super_admin' ? 'Super Admin' : 'Editor'}
                  </span>
                  {u.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u.id)}
                      className="inline-flex items-center gap-1 text-[#DC2626] hover:underline font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
