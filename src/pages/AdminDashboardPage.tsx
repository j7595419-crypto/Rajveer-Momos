import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Eye,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  RotateCcw,
  Save,
  SearchCheck,
  Settings,
  Tag,
  UserCog,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CustomerEnquiry,
  DEFAULT_STORE_DATA,
  IMAGES,
  StoreDataPayload,
  sanitizeImageUrl,
} from '../data/restaurantData';
import { AdminAuthGate, AdminUserSession } from '../components/admin/AdminAuthGate';
import {
  AboutEditor,
  ContactEditor,
  HomeEditor,
  SeoEditor,
  SettingsEditor,
} from '../components/admin/AdminContentEditors';
import {
  EnquiriesEditor,
  GalleryEditor,
  MenuManagerEditor,
  OffersEditor,
  ProfileRolesEditor,
} from '../components/admin/AdminCatalogEditors';
import { PageRoute, getAdminSubroute } from '../types/routes';

export type AdminSectionId =
  | 'dashboard'
  | 'home'
  | 'about'
  | 'menu'
  | 'gallery'
  | 'contact'
  | 'offers'
  | 'enquiries'
  | 'settings'
  | 'seo'
  | 'profile';

interface AdminDashboardPageProps {
  initialSection?: AdminSectionId;
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  publishedData: StoreDataPayload;
  onPublishedUpdated: (next: StoreDataPayload) => void;
  onPreviewDraft: (draft: StoreDataPayload) => void;
  onNavigate: (route: PageRoute) => void;
}

const SIDEBAR_ITEMS: { id: AdminSectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'home', label: 'Home Page', icon: Home },
  { id: 'about', label: 'About Us', icon: FileText },
  { id: 'menu', label: 'Menu Management', icon: UtensilsCrossed },
  { id: 'gallery', label: 'Gallery', icon: Images },
  { id: 'contact', label: 'Contact Us', icon: Phone },
  { id: 'offers', label: 'Offers', icon: Tag },
  { id: 'enquiries', label: 'Customer Enquiries', icon: Inbox },
  { id: 'settings', label: 'Website Settings', icon: Settings },
  { id: 'seo', label: 'SEO Settings', icon: SearchCheck },
  { id: 'profile', label: 'Admin Profile', icon: UserCog },
];

export function AdminDashboardPage({
  initialSection = 'dashboard',
  adminToken,
  onTokenChange,
  publishedData,
  onPublishedUpdated,
  onPreviewDraft,
  onNavigate,
}: AdminDashboardPageProps) {
  const [activeSection, setActiveSection] = useState<AdminSectionId>(initialSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [statusLoading, setStatusLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'env' | 'claimed' | 'unclaimed'>('unclaimed');
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [userSession, setUserSession] = useState<AdminUserSession | null>(null);
  const [cookieAuthenticated, setCookieAuthenticated] = useState(false);

  const [authView, setAuthView] = useState<'login' | 'forgot' | 'reset'>(() => {
    const sub = getAdminSubroute(window.location.pathname);
    return sub === 'reset-password' ? 'reset' : 'login';
  });
  const [resetToken, setResetToken] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('token') || '';
  });

  const [draft, setDraft] = useState<StoreDataPayload>(publishedData);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);

  const [saving, setSaving] = useState(false);
  const [bannerNotice, setBannerNotice] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [confirmAction, setConfirmAction] = useState<'publish' | 'discard' | null>(null);

  const syncUrlToSection = useCallback((section: AdminSectionId, replace = false) => {
    const targetPath = `/admin/${section}`;
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }
  }, []);

  const selectSection = useCallback(
    (section: AdminSectionId) => {
      setActiveSection(section);
      syncUrlToSection(section);
    },
    [syncUrlToSection]
  );

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const onPopState = () => {
      const sub = getAdminSubroute(window.location.pathname);
      if (sub === 'reset-password') {
        const params = new URLSearchParams(window.location.search);
        setResetToken(params.get('token') || '');
        setAuthView('reset');
      } else if (sub === 'login') {
        setAuthView('login');
      } else if (sub) {
        setActiveSection(sub);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const authHeaders = useCallback(
    (token: string | null): Record<string, string> => {
      const headers: Record<string, string> = { 'X-Requested-With': 'RajbirAdmin' };
      if (token) headers.Authorization = `Bearer ${token}`;
      return headers;
    },
    []
  );

  const loadWorkspace = useCallback(
    async (token: string | null) => {
      try {
        const [cmsRes, enqRes] = await Promise.all([
          fetch('/api/admin/cms', {
            credentials: 'include',
            headers: authHeaders(token),
          }),
          fetch('/api/admin/enquiries', {
            credentials: 'include',
            headers: authHeaders(token),
          }),
        ]);

        if (cmsRes.status === 401 || enqRes.status === 401) {
          onTokenChange(null);
          setCookieAuthenticated(false);
          setUserSession(null);
          return;
        }

        if (cmsRes.ok) {
          const cmsData = (await cmsRes.json()) as {
            draft: StoreDataPayload;
            published: StoreDataPayload;
            hasUnpublishedChanges: boolean;
          };
          setDraft(cmsData.draft);
          setHasUnpublishedChanges(cmsData.hasUnpublishedChanges);
          onPublishedUpdated(cmsData.published);
        }

        if (enqRes.ok) {
          const enqData = (await enqRes.json()) as { enquiries: CustomerEnquiry[] };
          setEnquiries(enqData.enquiries || []);
        }
      } catch {
        setErrorBanner('Failed to load CMS data from server.');
      }
    },
    [onPublishedUpdated, onTokenChange]
  );

  useEffect(() => {
    let cancelled = false;
    setStatusLoading(true);
    fetch('/api/admin/status', {
      credentials: 'include',
      headers: authHeaders(adminToken),
    })
      .then((res) => res.json())
      .then(
        (data: {
          mode: 'env' | 'claimed' | 'unclaimed';
          emailConfigured?: boolean;
          authenticated: boolean;
          user: AdminUserSession | null;
        }) => {
          if (cancelled) return;
          setAuthMode(data.mode);
          setEmailConfigured(Boolean(data.emailConfigured));
          if (data.authenticated && data.user) {
            setUserSession(data.user);
            setCookieAuthenticated(true);
            loadWorkspace(adminToken);
            const sub = getAdminSubroute(window.location.pathname);
            if (!sub || sub === 'login' || sub === 'reset-password') {
              setActiveSection(initialSection || 'dashboard');
              syncUrlToSection(initialSection || 'dashboard', true);
            }
          } else {
            if (adminToken) onTokenChange(null);
            setCookieAuthenticated(false);
            setUserSession(null);
            const sub = getAdminSubroute(window.location.pathname);
            if (sub !== 'reset-password' && window.location.pathname !== '/admin/login') {
              window.history.replaceState(null, '', '/admin/login');
              setAuthView('login');
            }
          }
        }
      )
      .catch(() => {
        if (!cancelled) setErrorBanner('Unable to reach server.');
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminToken, authHeaders, initialSection, loadWorkspace, onTokenChange, syncUrlToSection]);

  const showSuccess = (msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => setBannerNotice(''), 3200);
  };

  const handleAuthenticated = (
    token: string,
    user: AdminUserSession,
    mode: 'env' | 'claimed'
  ) => {
    setAuthMode(mode);
    setUserSession(user);
    setCookieAuthenticated(true);
    onTokenChange(token);
    setActiveSection('dashboard');
    syncUrlToSection('dashboard', true);
    loadWorkspace(token);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(adminToken),
      });
    } catch {
      // Clear local session state even if network is unreachable
    }
    onTokenChange(null);
    setCookieAuthenticated(false);
    setUserSession(null);
    setErrorBanner('');
    setBannerNotice('');
    setAuthView('login');
    window.history.replaceState(null, '', '/admin/login');
  };

  const handleDraftUpdate = (updater: (prev: StoreDataPayload) => StoreDataPayload) => {
    setDraft((prev) => updater(prev));
    setHasUnpublishedChanges(true);
  };

  const isAuthenticated = Boolean(userSession && (adminToken || cookieAuthenticated));

  const handleSaveDraft = async (): Promise<StoreDataPayload | null> => {
    if (!isAuthenticated) return null;
    setSaving(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/admin/cms/draft', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(adminToken),
        },
        body: JSON.stringify(draft),
      });
      if (res.status === 401) {
        await handleLogout();
        return null;
      }
      const data = (await res.json()) as {
        draft?: StoreDataPayload;
        hasUnpublishedChanges?: boolean;
        error?: string;
      };
      if (!res.ok || !data.draft) {
        setErrorBanner(data.error || 'Could not save draft.');
        return null;
      }
      setDraft(data.draft);
      setHasUnpublishedChanges(Boolean(data.hasUnpublishedChanges));
      showSuccess('Draft saved privately');
      return data.draft;
    } catch {
      setErrorBanner('Network error saving draft.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewChanges = async () => {
    const saved = await handleSaveDraft();
    if (saved) {
      onPreviewDraft(saved);
    }
  };

  const handlePublishConfirmed = async () => {
    if (!isAuthenticated) return;
    setConfirmAction(null);
    setSaving(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/admin/cms/publish', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(adminToken),
        },
        body: JSON.stringify(draft),
      });
      if (res.status === 401) {
        await handleLogout();
        return;
      }
      const data = (await res.json()) as {
        draft?: StoreDataPayload;
        published?: StoreDataPayload;
        error?: string;
      };
      if (!res.ok || !data.published || !data.draft) {
        setErrorBanner(data.error || 'Publish failed.');
        return;
      }
      setDraft(data.draft);
      setHasUnpublishedChanges(false);
      onPublishedUpdated(data.published);
      showSuccess('All changes published live to website!');
    } catch {
      setErrorBanner('Network error publishing changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardConfirmed = async () => {
    if (!isAuthenticated) return;
    setConfirmAction(null);
    setSaving(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/admin/cms/discard', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(adminToken),
      });
      if (res.status === 401) {
        await handleLogout();
        return;
      }
      const data = (await res.json()) as { draft?: StoreDataPayload };
      if (res.ok && data.draft) {
        setDraft(data.draft);
        setHasUnpublishedChanges(false);
        showSuccess('Draft reverted to currently published website');
      }
    } catch {
      setErrorBanner('Could not discard changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(DEFAULT_STORE_DATA);
    setHasUnpublishedChanges(true);
    showSuccess('Draft reset to clean default content (click Publish Changes to go live)');
  };

  if (!isAuthenticated || !userSession) {
    return (
      <AdminAuthGate
        mode={authMode}
        emailConfigured={emailConfigured}
        initialView={authView}
        resetToken={resetToken}
        loading={statusLoading}
        settings={publishedData.settings}
        onAuthenticated={handleAuthenticated}
        onNavigateAuthView={(next) => {
          setAuthView(next);
          if (next === 'login') {
            setResetToken('');
            window.history.replaceState(null, '', '/admin/login');
          } else if (next === 'forgot') {
            window.history.replaceState(null, '', '/admin/login');
          }
        }}
        onBackToSite={() => onNavigate('/')}
      />
    );
  }

  const newEnquiryCount = enquiries.filter((e) => e.status === 'New').length;
  const activeOfferCount = draft.offers.filter((o) => o.active).length;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141416] flex">
      {/* Desktop Dark Black Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0E0E10] text-white border-r border-white/10 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10">
          <img
            src={sanitizeImageUrl(draft.settings.logoUrl, IMAGES.logoChef)}
            alt={draft.settings.businessName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-white truncate">
              {draft.settings.businessName}
            </p>
            <p className="text-[11px] font-semibold text-[#FACC15] truncate">
              Admin CMS Panel
            </p>
          </div>
        </div>

        <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#DC2626] text-white'
                    : 'text-neutral-300 hover:bg-white/10 hover:text-[#FACC15]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'enquiries' && newEnquiryCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#141416] text-[10px] font-mono font-bold tabular-nums">
                    {newEnquiryCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>View Live Website</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#FACC15] hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 h-full bg-[#0E0E10] text-white flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <span className="font-display font-bold text-sm text-[#FACC15]">
                Admin Dashboard
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      isActive ? 'bg-[#DC2626] text-white' : 'text-neutral-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-300 hover:bg-white/10 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>View Live Website</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#FACC15] hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Sticky CMS Control Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-neutral-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-lg border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#141416]">
                {SIDEBAR_ITEMS.find((i) => i.id === activeSection)?.label}
              </h1>
              <p className="text-[11px] font-medium text-neutral-500">
                {hasUnpublishedChanges
                  ? 'Draft has unpublished edits'
                  : 'All edits match live published website'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-neutral-300 bg-white hover:border-[#141416] text-xs font-semibold text-neutral-800 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handlePreviewChanges}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#141416] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview Changes</span>
            </button>

            {hasUnpublishedChanges && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmAction('discard')}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-600 hover:text-[#DC2626] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmAction('publish')}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Publish Changes</span>
            </button>
          </div>
        </header>

        {/* Feedback Banners */}
        {bannerNotice && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {bannerNotice}
          </div>
        )}
        {errorBanner && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-xs font-semibold flex items-center justify-between">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Section Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
          {activeSection === 'dashboard' && (
            <div className="space-y-6">
              {/* Real Dynamic KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Total Menu Items</p>
                  <p className="font-display font-bold text-3xl font-mono tabular-nums text-[#141416]">
                    {draft.menuItems.length}
                  </p>
                  <p className="text-xs text-neutral-500">
                    Across {draft.menuCategories.filter((c) => c.visible).length} active categories
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Total Gallery Images</p>
                  <p className="font-display font-bold text-3xl font-mono tabular-nums text-[#141416]">
                    {draft.galleryItems.length}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {draft.galleryItems.filter((g) => g.featured).length} featured highlights
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Customer Enquiries</p>
                  <p className="font-display font-bold text-3xl font-mono tabular-nums text-[#141416]">
                    {enquiries.length}
                  </p>
                  <p className="text-xs font-semibold text-[#DC2626]">
                    {newEnquiryCount} awaiting reply
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Active Offers</p>
                  <p className="font-display font-bold text-3xl font-mono tabular-nums text-[#141416]">
                    {activeOfferCount}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {draft.offers.length} total offer cards
                  </p>
                </div>
              </div>

              {/* Quick Page Shortcuts */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <h2 className="font-display font-bold text-base text-[#141416]">
                  Edit Any of Your 5 Website Pages
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {(
                    [
                      ['home', 'Home Page', '/'],
                      ['about', 'About Us', '/about'],
                      ['menu', 'Our Menu', '/menu'],
                      ['gallery', 'Gallery', '/gallery'],
                      ['contact', 'Contact Us', '/contact'],
                    ] as const
                  ).map(([sec, label, path]) => (
                    <div
                      key={sec}
                      className="p-4 rounded-xl bg-[#FAF9F6] border border-neutral-200 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <p className="font-display font-bold text-sm text-[#141416]">{label}</p>
                        <p className="text-[11px] font-mono text-neutral-500">{path}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => selectSection(sec)}
                          className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Edit →
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(path)}
                          aria-label={`Open ${label}`}
                          className="text-neutral-500 hover:text-[#141416] cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Enquiries */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-base text-[#141416]">
                    Recent Customer Enquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => selectSection('enquiries')}
                    className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    View All →
                  </button>
                </div>

                {enquiries.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No customer messages received yet. Submissions from the Contact Us page will show here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {enquiries.slice(0, 4).map((enq) => (
                      <div
                        key={enq.id}
                        className="p-3.5 rounded-xl bg-[#FAF9F6] border border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#141416]">{enq.fullName}</span>{' '}
                          <span className="text-neutral-500 font-mono">({enq.mobileNumber})</span>
                          <p className="text-neutral-600 line-clamp-1 mt-0.5">{enq.message}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-white border border-neutral-200 font-semibold">
                          {enq.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'home' && (
            <HomeEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'about' && (
            <AboutEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'menu' && (
            <MenuManagerEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'gallery' && (
            <GalleryEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'contact' && (
            <ContactEditor draft={draft} onChange={handleDraftUpdate} />
          )}

          {activeSection === 'offers' && (
            <OffersEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'enquiries' && (
            <EnquiriesEditor
              enquiries={enquiries}
              adminToken={adminToken || ''}
              onEnquiriesChange={setEnquiries}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
              onResetDefaults={handleResetDefaults}
            />
          )}

          {activeSection === 'seo' && (
            <SeoEditor
              draft={draft}
              onChange={handleDraftUpdate}
              adminToken={adminToken || ''}
              onError={setErrorBanner}
            />
          )}

          {activeSection === 'profile' && (
            <ProfileRolesEditor
              adminToken={adminToken || ''}
              authMode={authMode === 'env' ? 'env' : 'claimed'}
              user={userSession}
              onUserUpdated={(nextToken, nextUser) => {
                onTokenChange(nextToken);
                setUserSession(nextUser);
              }}
              onError={setErrorBanner}
            />
          )}
        </main>
      </div>

      {/* Confirmation Dialog for Publish / Discard */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-neutral-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display font-bold text-lg text-[#141416]">
              {confirmAction === 'publish'
                ? 'Publish Changes Live?'
                : 'Discard Unpublished Draft Changes?'}
            </h2>
            <p className="text-sm text-neutral-600">
              {confirmAction === 'publish'
                ? 'Your updated text, prices, photos, offers, and settings will immediately go live across all 5 pages of Rajbir Momos Center.'
                : 'All unsaved or draft-only edits will be reverted back to the currently published live website.'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={
                  confirmAction === 'publish'
                    ? handlePublishConfirmed
                    : handleDiscardConfirmed
                }
                className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                {confirmAction === 'publish' ? 'Yes, Publish Live' : 'Yes, Discard Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
