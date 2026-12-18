import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import nodemailer from 'nodemailer';
import {
  DEFAULT_MENU_CATEGORIES,
  DEFAULT_STORE_DATA,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  type AboutCustomSection,
  type AboutPageContent,
  type ContactPageContent,
  type CustomerEnquiry,
  type GalleryItem,
  type HomePageContent,
  type HomeSectionId,
  type MenuCategoryItem,
  type MenuItem,
  type OfferBanner,
  type OfferItem,
  type ReviewPlaceholder,
  type SeoSettings,
  type StoreDataPayload,
  type StoreSettings,
  type WhyChooseFeature,
} from './src/data/restaurantData.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const OWNER_ADMIN_EMAIL = (process.env.OWNER_ADMIN_EMAIL || 'j7595419@gmail.com')
  .trim()
  .toLowerCase();

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const PUBLISHED_FILE = path.resolve(DATA_DIR, 'cms-published.json');
const DRAFT_FILE = path.resolve(DATA_DIR, 'cms-draft.json');
const ENQUIRIES_FILE = path.resolve(DATA_DIR, 'enquiries.json');
const OTP_FILE = path.resolve(DATA_DIR, 'admin-otp.json');
const USERS_FILE = path.resolve(DATA_DIR, 'admin-users.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

const loginFailures = new Map<string, number[]>();
const otpRequests = new Map<string, number[]>();
const enquirySubmissions = new Map<string, number[]>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_WINDOW = 10;
const MAX_OTP_REQUESTS_PER_WINDOW = 5;
const MAX_ENQUIRIES_PER_WINDOW = 12;

type AdminRole = 'super_admin' | 'editor';

interface AdminUserRecord {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  createdAt: string;
}

interface OtpChallengeRecord {
  challengeId: string;
  userId: string;
  username: string;
  email: string;
  role: AdminRole;
  salt: string;
  hash: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

interface TokenSession {
  sub: string;
  username: string;
  email: string;
  role: AdminRole;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  adminUser?: TokenSession;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(3, local.length - 3))}${local.slice(-1)}@${domain}`;
}

function isEmailDeliveryConfigured(): boolean {
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpUser = (process.env.SMTP_USER || OWNER_ADMIN_EMAIL).trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  return Boolean((smtpUser && smtpPass) || resendKey);
}

function generateAutoPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function normalizeOtpInput(val: string): string {
  return val.replace(/[-\s]/g, '').trim().toUpperCase();
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordAgainstHash(password: string, salt: string, hash: string): boolean {
  const derived = Buffer.from(hashPasswordScrypt(password, salt), 'hex');
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tempFile = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, filePath);
}

function readAdminUsers(): AdminUserRecord[] {
  const ownerDefault: AdminUserRecord = {
    id: 'owner-primary',
    username: 'owner',
    email: OWNER_ADMIN_EMAIL,
    role: 'super_admin',
    createdAt: new Date().toISOString(),
  };

  if (fs.existsSync(USERS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(
            (u): u is AdminUserRecord =>
              Boolean(u && typeof u === 'object' && typeof u.username === 'string')
          )
          .map((u) => ({
            id: String(u.id || `user-${crypto.randomUUID()}`),
            username: String(u.username).toLowerCase(),
            email: OWNER_ADMIN_EMAIL,
            role: (u.role === 'super_admin' ? 'super_admin' : 'editor') as AdminRole,
            createdAt: String(u.createdAt || new Date().toISOString()),
          }));
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      return [ownerDefault];
    }
  }
  return [ownerDefault];
}

function readOtpChallenges(): OtpChallengeRecord[] {
  if (!fs.existsSync(OTP_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(OTP_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (c): c is OtpChallengeRecord =>
        Boolean(c && typeof c === 'object' && typeof c.expiresAt === 'number' && c.expiresAt > now)
    );
  } catch {
    return [];
  }
}

async function sendOwnerCredentialEmail(params: {
  subject: string;
  requestedIdentifier: string;
  autoPassword: string;
  reason: 'login' | 'new_user';
  clientIp: string;
}): Promise<void> {
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpUser = (process.env.SMTP_USER || OWNER_ADMIN_EMAIL).trim();
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT) || 465;
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress =
    (process.env.EMAIL_FROM || '').trim() ||
    (smtpPass ? `"Rajbir Momos Center Admin" <${smtpUser}>` : 'Rajbir Momos Center <onboarding@resend.dev>');

  const heading =
    params.reason === 'new_user'
      ? 'New Admin User ID Created — Auto-Generated Access Password'
      : 'Admin Panel Auto-Generated Login Password';

  const textBody = [
    `Rajbir Momos Center — Security Alert`,
    ``,
    `${heading}`,
    `Requested User ID / Email: ${params.requestedIdentifier}`,
    `One-Time Auto-Generated Password: ${params.autoPassword}`,
    ``,
    `Valid for: 10 minutes (single-use only).`,
    `Request IP: ${params.clientIp}`,
    `Time: ${new Date().toISOString()}`,
    ``,
    `If you did not request Admin Panel access, ignore this email — nobody can enter without this password.`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 12px; overflow: hidden;">
      <div style="background: #0E0E10; color: #FACC15; padding: 18px 24px;">
        <strong style="font-size: 16px;">Rajbir Momos Center · Admin Security</strong>
      </div>
      <div style="padding: 24px; color: #141416; line-height: 1.6;">
        <h2 style="margin: 0 0 12px; font-size: 18px;">${heading}</h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #52525b;">
          Requested User ID: <strong>${params.requestedIdentifier.replace(/[<>&]/g, '')}</strong>
        </p>
        <div style="background: #FAF9F6; border: 2px dashed #DC2626; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 16px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #71717a; margin-bottom: 6px;">
            Auto-Generated One-Time Password
          </div>
          <div style="font-family: monospace; font-size: 26px; font-weight: bold; letter-spacing: 3px; color: #DC2626;">
            ${params.autoPassword}
          </div>
        </div>
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Expires in 10 minutes and works only once. Every login generates a new password sent exclusively to ${OWNER_ADMIN_EMAIL}.
        </p>
      </div>
    </div>
  `;

  if (smtpPass && smtpUser) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    await transporter.sendMail({
      from: fromAddress,
      to: OWNER_ADMIN_EMAIL,
      subject: params.subject,
      text: textBody,
      html: htmlBody,
    });
    return;
  }

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [OWNER_ADMIN_EMAIL],
        subject: params.subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Email service returned ${res.status}: ${errText}`);
    }
    return;
  }

  throw new Error('No email transport configured.');
}

function createAdminToken(user: {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
}): string {
  const payload: TokenSession = {
    sub: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomUUID(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyAdminToken(token: string | undefined): TokenSession | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<TokenSession>;
    if (
      (decoded.role !== 'super_admin' && decoded.role !== 'editor') ||
      typeof decoded.exp !== 'number' ||
      Date.now() > decoded.exp ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.username !== 'string'
    ) {
      return null;
    }
    return {
      sub: decoded.sub,
      username: decoded.username,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      role: decoded.role,
      exp: decoded.exp,
      jti: typeof decoded.jti === 'string' ? decoded.jti : '',
    };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = verifyAdminToken(extractBearerToken(req));
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in to the Admin Dashboard.' });
    return;
  }
  req.adminUser = session;
  next();
}

function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.adminUser || req.adminUser.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin permissions required for this action.' });
    return;
  }
  next();
}

function isRateLimited(map: Map<string, number[]>, ip: string, maxCount: number): boolean {
  const now = Date.now();
  const entries = (map.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  map.set(ip, entries);
  return entries.length >= maxCount;
}

function recordWindowEvent(map: Map<string, number[]>, ip: string): void {
  const now = Date.now();
  const entries = (map.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  entries.push(now);
  map.set(ip, entries);
}

function sanitizeText(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizePrice(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[^\d]/g, '').slice(0, 5);
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeSlugId(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  return cleaned || fallback;
}

function normalizeStorePayload(rawInput: unknown): StoreDataPayload {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
  const def = DEFAULT_STORE_DATA;

  const rawSettings = (raw.settings && typeof raw.settings === 'object'
    ? raw.settings
    : {}) as Record<string, unknown>;
  const rawNav = (rawSettings.navLabels && typeof rawSettings.navLabels === 'object'
    ? rawSettings.navLabels
    : {}) as Record<string, unknown>;

  const settings: StoreSettings = {
    businessName: sanitizeText(rawSettings.businessName, 80, def.settings.businessName) || def.settings.businessName,
    hindiName: sanitizeText(rawSettings.hindiName, 80, def.settings.hindiName),
    tagline: sanitizeText(rawSettings.tagline, 120, def.settings.tagline),
    subTagline: sanitizeText(rawSettings.subTagline, 120, def.settings.subTagline),
    location: sanitizeText(rawSettings.location, 180, def.settings.location),
    contactNumber: sanitizeText(rawSettings.contactNumber, 30, ''),
    whatsappNumber: sanitizeText(rawSettings.whatsappNumber, 30, ''),
    emailAddress: sanitizeText(rawSettings.emailAddress, 120, ''),
    businessHours: sanitizeText(rawSettings.businessHours, 120, ''),
    googleMapsEmbedUrl: sanitizeExternalUrl(
      typeof rawSettings.googleMapsEmbedUrl === 'string' ? rawSettings.googleMapsEmbedUrl : '',
      def.settings.googleMapsEmbedUrl
    ),
    googleMapsLink: sanitizeExternalUrl(
      typeof rawSettings.googleMapsLink === 'string' ? rawSettings.googleMapsLink : '',
      def.settings.googleMapsLink
    ),
    instagramHandle: sanitizeText(rawSettings.instagramHandle, 120, ''),
    facebookHandle: sanitizeText(rawSettings.facebookHandle, 120, ''),
    logoUrl: sanitizeImageUrl(typeof rawSettings.logoUrl === 'string' ? rawSettings.logoUrl : '', def.settings.logoUrl),
    royalLogoUrl: sanitizeImageUrl(
      typeof rawSettings.royalLogoUrl === 'string' ? rawSettings.royalLogoUrl : '',
      def.settings.royalLogoUrl
    ),
    faviconUrl: sanitizeImageUrl(
      typeof rawSettings.faviconUrl === 'string' ? rawSettings.faviconUrl : '',
      def.settings.faviconUrl
    ),
    primaryRed: sanitizeHexColor(rawSettings.primaryRed, def.settings.primaryRed),
    accentYellow: sanitizeHexColor(rawSettings.accentYellow, def.settings.accentYellow),
    darkBg: sanitizeHexColor(rawSettings.darkBg, def.settings.darkBg),
    footerIntro: sanitizeText(rawSettings.footerIntro, 360, def.settings.footerIntro),
    copyrightText: sanitizeText(rawSettings.copyrightText, 160, def.settings.copyrightText),
    navLabels: {
      home: sanitizeText(rawNav.home, 30, def.settings.navLabels.home) || def.settings.navLabels.home,
      about: sanitizeText(rawNav.about, 30, def.settings.navLabels.about) || def.settings.navLabels.about,
      menu: sanitizeText(rawNav.menu, 30, def.settings.navLabels.menu) || def.settings.navLabels.menu,
      gallery: sanitizeText(rawNav.gallery, 30, def.settings.navLabels.gallery) || def.settings.navLabels.gallery,
      contact: sanitizeText(rawNav.contact, 30, def.settings.navLabels.contact) || def.settings.navLabels.contact,
    },
  };

  const rawCategories = Array.isArray(raw.menuCategories) ? raw.menuCategories : null;
  const menuCategories: MenuCategoryItem[] =
    rawCategories && rawCategories.length > 0
      ? rawCategories.slice(0, 30).map((entry, idx) => {
          const cat = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
          return {
            id: sanitizeSlugId(cat.id, `cat-${idx + 1}`),
            name: sanitizeText(cat.name, 60, `Category ${idx + 1}`) || `Category ${idx + 1}`,
            visible: typeof cat.visible === 'boolean' ? cat.visible : true,
          };
        })
      : DEFAULT_MENU_CATEGORIES.map((c) => ({ ...c }));

  const validCategoryNames = new Set(menuCategories.map((c) => c.name));

  const rawMenu = Array.isArray(raw.menuItems) ? raw.menuItems : def.menuItems;
  const menuItems: MenuItem[] = rawMenu.slice(0, 150).map((entry, idx) => {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const rawCat = sanitizeText(item.category, 60, menuCategories[0]?.name || 'Special Momos');
    return {
      id: sanitizeSlugId(item.id, `item-${idx + 1}`),
      name: sanitizeText(item.name, 90, 'Momos Special') || 'Momos Special',
      category: validCategoryNames.has(rawCat) ? rawCat : rawCat || 'Special Momos',
      dietary: item.dietary === 'Non-Veg' ? 'Non-Veg' : 'Veg',
      description: sanitizeText(item.description, 320, ''),
      image: sanitizeImageUrl(typeof item.image === 'string' ? item.image : '', def.settings.logoUrl),
      priceHalf: sanitizePrice(item.priceHalf),
      priceFull: sanitizePrice(item.priceFull),
      piecesInfo: sanitizeText(item.piecesInfo, 40, 'Half / Full Plate'),
      available: typeof item.available === 'boolean' ? item.available : true,
      popular: Boolean(item.popular),
    };
  });

  const rawHome = (raw.homeContent && typeof raw.homeContent === 'object'
    ? raw.homeContent
    : {}) as Record<string, unknown>;
  const validHomeSections: HomeSectionId[] = ['hero', 'specials', 'whyChoose', 'offers'];
  const incomingOrder = Array.isArray(rawHome.sectionOrder)
    ? rawHome.sectionOrder.filter((s): s is HomeSectionId =>
        typeof s === 'string' && validHomeSections.includes(s as HomeSectionId)
      )
    : [];
  const dedupedOrder: HomeSectionId[] = [...new Set(incomingOrder)];
  for (const s of validHomeSections) {
    if (!dedupedOrder.includes(s)) dedupedOrder.push(s);
  }
  const rawHomeVis = (rawHome.sectionVisibility && typeof rawHome.sectionVisibility === 'object'
    ? rawHome.sectionVisibility
    : {}) as Record<string, unknown>;
  const rawWhyList = Array.isArray(rawHome.whyChooseItems)
    ? rawHome.whyChooseItems
    : def.homeContent.whyChooseItems;
  const whyChooseItems: WhyChooseFeature[] = rawWhyList.slice(0, 12).map((entry, idx) => {
    const f = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      id: sanitizeSlugId(f.id, `why-${idx + 1}`),
      title: sanitizeText(f.title, 80, 'Quality Feature') || 'Quality Feature',
      description: sanitizeText(f.description, 280, ''),
    };
  });

  const homeContent: HomePageContent = {
    heroHeading: sanitizeText(rawHome.heroHeading, 140, def.homeContent.heroHeading),
    heroSubheading: sanitizeText(rawHome.heroSubheading, 140, def.homeContent.heroSubheading),
    heroDescription: sanitizeText(rawHome.heroDescription, 360, def.homeContent.heroDescription),
    heroImage: sanitizeImageUrl(
      typeof rawHome.heroImage === 'string' ? rawHome.heroImage : '',
      def.homeContent.heroImage
    ),
    heroPrimaryCta: sanitizeText(rawHome.heroPrimaryCta, 40, def.homeContent.heroPrimaryCta),
    heroWhatsAppCta: sanitizeText(rawHome.heroWhatsAppCta, 40, def.homeContent.heroWhatsAppCta),
    heroMenuCta: sanitizeText(rawHome.heroMenuCta, 40, def.homeContent.heroMenuCta),
    specialsKicker: sanitizeText(rawHome.specialsKicker, 80, def.homeContent.specialsKicker),
    specialsHeading: sanitizeText(rawHome.specialsHeading, 140, def.homeContent.specialsHeading),
    whyChooseKicker: sanitizeText(rawHome.whyChooseKicker, 80, def.homeContent.whyChooseKicker),
    whyChooseHeading: sanitizeText(rawHome.whyChooseHeading, 140, def.homeContent.whyChooseHeading),
    whyChooseSubheading: sanitizeText(rawHome.whyChooseSubheading, 240, def.homeContent.whyChooseSubheading),
    whyChooseItems,
    sectionOrder: dedupedOrder,
    sectionVisibility: {
      hero: typeof rawHomeVis.hero === 'boolean' ? rawHomeVis.hero : true,
      specials: typeof rawHomeVis.specials === 'boolean' ? rawHomeVis.specials : true,
      whyChoose: typeof rawHomeVis.whyChoose === 'boolean' ? rawHomeVis.whyChoose : true,
      offers: typeof rawHomeVis.offers === 'boolean' ? rawHomeVis.offers : true,
    },
  };

  const rawAbout = (raw.aboutContent && typeof raw.aboutContent === 'object'
    ? raw.aboutContent
    : {}) as Record<string, unknown>;
  const rawAboutPhotos = (rawAbout.photos && typeof rawAbout.photos === 'object'
    ? rawAbout.photos
    : {}) as Record<string, unknown>;
  const rawAboutVis = (rawAbout.sectionVisibility && typeof rawAbout.sectionVisibility === 'object'
    ? rawAbout.sectionVisibility
    : {}) as Record<string, unknown>;
  const rawCustomSections = Array.isArray(rawAbout.customSections) ? rawAbout.customSections : [];
  const customSections: AboutCustomSection[] = rawCustomSections.slice(0, 12).map((entry, idx) => {
    const sec = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      id: sanitizeSlugId(sec.id, `about-sec-${idx + 1}`),
      heading: sanitizeText(sec.heading, 120, 'Custom Section') || 'Custom Section',
      body: sanitizeText(sec.body, 800, ''),
      image: typeof sec.image === 'string' && sec.image.trim() ? sanitizeImageUrl(sec.image, '') : '',
      visible: typeof sec.visible === 'boolean' ? sec.visible : true,
    };
  });

  const aboutContent: AboutPageContent = {
    bannerKicker: sanitizeText(rawAbout.bannerKicker, 100, def.aboutContent.bannerKicker),
    bannerHeading: sanitizeText(rawAbout.bannerHeading, 140, def.aboutContent.bannerHeading),
    bannerIntro: sanitizeText(rawAbout.bannerIntro, 500, def.aboutContent.bannerIntro),
    storyKicker: sanitizeText(rawAbout.storyKicker, 80, def.aboutContent.storyKicker),
    storyHeading: sanitizeText(rawAbout.storyHeading, 140, def.aboutContent.storyHeading),
    storyParagraph1: sanitizeText(rawAbout.storyParagraph1, 600, def.aboutContent.storyParagraph1),
    storyParagraph2: sanitizeText(rawAbout.storyParagraph2, 600, def.aboutContent.storyParagraph2),
    philosophyHeading: sanitizeText(rawAbout.philosophyHeading, 100, def.aboutContent.philosophyHeading),
    philosophyText: sanitizeText(rawAbout.philosophyText, 600, def.aboutContent.philosophyText),
    missionHeading: sanitizeText(rawAbout.missionHeading, 100, def.aboutContent.missionHeading),
    missionText: sanitizeText(rawAbout.missionText, 600, def.aboutContent.missionText),
    specialtiesHeading: sanitizeText(rawAbout.specialtiesHeading, 140, def.aboutContent.specialtiesHeading),
    visitCtaHeading: sanitizeText(rawAbout.visitCtaHeading, 140, def.aboutContent.visitCtaHeading),
    visitCtaSubheading: sanitizeText(rawAbout.visitCtaSubheading, 240, def.aboutContent.visitCtaSubheading),
    visitCtaButtonText: sanitizeText(rawAbout.visitCtaButtonText, 50, def.aboutContent.visitCtaButtonText),
    photos: {
      steamed: sanitizeImageUrl(
        typeof rawAboutPhotos.steamed === 'string' ? rawAboutPhotos.steamed : '',
        def.aboutContent.photos.steamed
      ),
      tandoori: sanitizeImageUrl(
        typeof rawAboutPhotos.tandoori === 'string' ? rawAboutPhotos.tandoori : '',
        def.aboutContent.photos.tandoori
      ),
      fried: sanitizeImageUrl(
        typeof rawAboutPhotos.fried === 'string' ? rawAboutPhotos.fried : '',
        def.aboutContent.photos.fried
      ),
      special: sanitizeImageUrl(
        typeof rawAboutPhotos.special === 'string' ? rawAboutPhotos.special : '',
        def.aboutContent.photos.special
      ),
    },
    customSections,
    sectionVisibility: {
      banner: typeof rawAboutVis.banner === 'boolean' ? rawAboutVis.banner : true,
      story: typeof rawAboutVis.story === 'boolean' ? rawAboutVis.story : true,
      philosophyMission: typeof rawAboutVis.philosophyMission === 'boolean' ? rawAboutVis.philosophyMission : true,
      specialties: typeof rawAboutVis.specialties === 'boolean' ? rawAboutVis.specialties : true,
      whyChoose: typeof rawAboutVis.whyChoose === 'boolean' ? rawAboutVis.whyChoose : true,
      visitCta: typeof rawAboutVis.visitCta === 'boolean' ? rawAboutVis.visitCta : true,
    },
  };

  const rawContact = (raw.contactContent && typeof raw.contactContent === 'object'
    ? raw.contactContent
    : {}) as Record<string, unknown>;
  const contactContent: ContactPageContent = {
    pageHeading: sanitizeText(rawContact.pageHeading, 140, def.contactContent.pageHeading),
    pageDescription: sanitizeText(rawContact.pageDescription, 400, def.contactContent.pageDescription),
    formHeading: sanitizeText(rawContact.formHeading, 100, def.contactContent.formHeading),
    formDescription: sanitizeText(rawContact.formDescription, 300, def.contactContent.formDescription),
  };

  const rawGallery = Array.isArray(raw.galleryItems) ? raw.galleryItems : def.galleryItems;
  const galleryItems: GalleryItem[] = rawGallery.slice(0, 80).map((entry, idx) => {
    const g = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const collection = sanitizeText(g.collection, 80, 'Special Momos Collection') || 'Special Momos Collection';
    return {
      id: sanitizeSlugId(g.id, `gal-${idx + 1}`),
      title: sanitizeText(g.title, 100, 'Momos Photo') || 'Momos Photo',
      collection,
      categoryLabel: sanitizeText(g.categoryLabel, 80, collection),
      description: sanitizeText(g.description, 280, ''),
      altText: sanitizeText(g.altText, 160, sanitizeText(g.title, 100, 'Momos Photo')),
      image: sanitizeImageUrl(typeof g.image === 'string' ? g.image : '', def.galleryItems[0].image),
      menuFilter: sanitizeText(g.menuFilter, 60, 'Special Momos'),
      featured: Boolean(g.featured),
    };
  });

  const rawReviews = Array.isArray(raw.reviews) ? raw.reviews : def.reviews;
  const reviews: ReviewPlaceholder[] = rawReviews.slice(0, 20).map((entry, idx) => {
    const rev = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const rawRating = Number(rev.rating);
    const rating =
      Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5
        ? Math.round(rawRating)
        : 5;
    return {
      id: sanitizeSlugId(rev.id, `rev-${idx + 1}`),
      reviewerName: sanitizeText(rev.reviewerName, 80, 'Sample Customer'),
      visitLabel: sanitizeText(rev.visitLabel, 100, 'City Centre, Dhanbad'),
      rating,
      comment: sanitizeText(rev.comment, 350, ''),
    };
  });

  const rawBanner = (raw.offerBanner && typeof raw.offerBanner === 'object'
    ? raw.offerBanner
    : {}) as Record<string, unknown>;
  const offerBanner: OfferBanner = {
    highlightLabel: sanitizeText(rawBanner.highlightLabel, 120, def.offerBanner.highlightLabel),
    heading: sanitizeText(rawBanner.heading, 120, def.offerBanner.heading),
    subheading: sanitizeText(rawBanner.subheading, 240, def.offerBanner.subheading),
    bannerImage:
      typeof rawBanner.bannerImage === 'string' && rawBanner.bannerImage.trim()
        ? sanitizeImageUrl(rawBanner.bannerImage, '')
        : '',
  };

  const rawOffers = Array.isArray(raw.offers) ? raw.offers : def.offers;
  const offers: OfferItem[] = rawOffers.slice(0, 30).map((entry, idx) => {
    const off = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      id: sanitizeSlugId(off.id, `offer-${idx + 1}`),
      title: sanitizeText(off.title, 100, 'Special Momos Offer'),
      description: sanitizeText(off.description, 260, ''),
      badgeText: sanitizeText(off.badgeText, 40, 'Limited Offer'),
      discountDetail: sanitizeText(off.discountDetail, 80, ''),
      startDate: sanitizeText(off.startDate, 20, ''),
      endDate: sanitizeText(off.endDate, 20, ''),
      validNote: sanitizeText(off.validNote, 80, ''),
      image:
        typeof off.image === 'string' && off.image.trim()
          ? sanitizeImageUrl(off.image, '')
          : '',
      active: Boolean(off.active),
    };
  });

  const rawSeo = (raw.seo && typeof raw.seo === 'object' ? raw.seo : {}) as Record<string, unknown>;
  const readPageSeo = (key: 'home' | 'about' | 'menu' | 'gallery' | 'contact') => {
    const entry = (rawSeo[key] && typeof rawSeo[key] === 'object' ? rawSeo[key] : {}) as Record<string, unknown>;
    return {
      title: sanitizeText(entry.title, 140, def.seo[key].title),
      description: sanitizeText(entry.description, 320, def.seo[key].description),
    };
  };
  const seo: SeoSettings = {
    home: readPageSeo('home'),
    about: readPageSeo('about'),
    menu: readPageSeo('menu'),
    gallery: readPageSeo('gallery'),
    contact: readPageSeo('contact'),
    ogImage: sanitizeImageUrl(typeof rawSeo.ogImage === 'string' ? rawSeo.ogImage : '', def.seo.ogImage),
  };

  return {
    settings,
    homeContent,
    aboutContent,
    contactContent,
    menuCategories,
    menuItems,
    galleryItems,
    reviews,
    offerBanner,
    offers,
    seo,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function readPublishedCms(): StoreDataPayload {
  if (fs.existsSync(PUBLISHED_FILE)) {
    try {
      return normalizeStorePayload(JSON.parse(fs.readFileSync(PUBLISHED_FILE, 'utf8')));
    } catch {
      return DEFAULT_STORE_DATA;
    }
  }
  if (fs.existsSync(LEGACY_STORE_FILE)) {
    try {
      const migrated = normalizeStorePayload(JSON.parse(fs.readFileSync(LEGACY_STORE_FILE, 'utf8')));
      atomicWriteJson(PUBLISHED_FILE, migrated);
      return migrated;
    } catch {
      return DEFAULT_STORE_DATA;
    }
  }
  return DEFAULT_STORE_DATA;
}

function readDraftCms(): StoreDataPayload {
  if (fs.existsSync(DRAFT_FILE)) {
    try {
      return normalizeStorePayload(JSON.parse(fs.readFileSync(DRAFT_FILE, 'utf8')));
    } catch {
      return readPublishedCms();
    }
  }
  const published = readPublishedCms();
  return published;
}

function hasDraftChanges(draft: StoreDataPayload, published: StoreDataPayload): boolean {
  const { updatedAt: _dTime, ...dRest } = draft;
  const { updatedAt: _pTime, ...pRest } = published;
  return JSON.stringify(dRest) !== JSON.stringify(pRest);
}

function readEnquiries(): CustomerEnquiry[] {
  if (!fs.existsSync(ENQUIRIES_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function detectImageExtension(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function saveBase64Image(rawData: string): { url?: string; error?: string } {
  const trimmed = rawData.trim();
  if (!trimmed) return { error: 'Empty image payload.' };
  const base64Clean = trimmed.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  const buffer = Buffer.from(base64Clean, 'base64');

  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    return { error: 'Each image must be non-empty and under 5 MB.' };
  }

  const detected = detectImageExtension(buffer);
  if (!detected) {
    return { error: 'Only PNG, JPEG, and WebP images are supported.' };
  }

  const safeFilename = `${crypto.randomUUID()}.${detected.ext}`;
  const resolvedPath = path.resolve(UPLOADS_DIR, safeFilename);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    return { error: 'Invalid upload path.' };
  }

  fs.writeFileSync(resolvedPath, buffer);
  return { url: `/uploads/${safeFilename}` };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Public live CMS store
  app.get('/api/store', (_req, res) => {
    res.json(readPublishedCms());
  });

  // Safe uploaded photo serving with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename || '';
    if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolvedPath);
  });

  // Public Contact Us Enquiry Submission
  app.post('/api/enquiries', express.json({ limit: '32kb' }), (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(enquirySubmissions, clientIp, MAX_ENQUIRIES_PER_WINDOW)) {
      res.status(429).json({ error: 'Too many submissions. Please try again shortly.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fullName = sanitizeText(body.fullName, 100, '');
    const mobileNumber = sanitizeText(body.mobileNumber, 25, '');
    const emailAddress = sanitizeText(body.emailAddress, 120, '');
    const message = sanitizeText(body.message, 1000, '');

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (mobileNumber.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (message.length < 4) {
      res.status(400).json({ error: 'Please enter your message or inquiry.' });
      return;
    }

    recordWindowEvent(enquirySubmissions, clientIp);
    const entry: CustomerEnquiry = {
      id: `enq-${crypto.randomUUID()}`,
      fullName,
      mobileNumber,
      emailAddress,
      message,
      status: 'New',
      createdAt: new Date().toISOString(),
    };

    const existing = readEnquiries();
    const updated = [entry, ...existing].slice(0, 500);
    atomicWriteJson(ENQUIRIES_FILE, updated);
    res.status(201).json({ ok: true, enquiry: entry });
  });

  // SEO sitemap.xml & robots.txt
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const paths = ['/', '/about', '/menu', '/gallery', '/contact'];
    const urls = paths
      .map(
        (p) =>
          `  <url>\n    <loc>${baseUrl}${p}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${p === '/' ? '1.0' : '0.8'}</priority>\n  </url>`
      )
      .join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  // Admin auth status (locked to OWNER_ADMIN_EMAIL + dynamic email OTP)
  app.get('/api/admin/status', (req, res) => {
    const session = verifyAdminToken(extractBearerToken(req));
    res.json({
      mode: 'email_otp',
      emailConfigured: isEmailDeliveryConfigured(),
      ownerEmailMasked: maskEmail(OWNER_ADMIN_EMAIL),
      authenticated: Boolean(session),
      user: session
        ? {
            id: session.sub,
            username: session.username,
            email: session.email,
            role: session.role,
          }
        : null,
    });
  });

  // Step 1 of Login: Generate dynamic password and send ONLY to OWNER_ADMIN_EMAIL
  app.post('/api/admin/request-password', express.json({ limit: '16kb' }), async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(otpRequests, clientIp, MAX_OTP_REQUESTS_PER_WINDOW)) {
      res.status(429).json({
        error: 'Too many password requests. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const identifier = sanitizeText(body.identifier, 120, '').toLowerCase();

    if (!identifier) {
      res.status(400).json({ error: 'Please enter the authorized owner email or approved User ID.' });
      return;
    }

    const users = readAdminUsers();
    let matchedUser: AdminUserRecord | undefined;

    if (identifier === OWNER_ADMIN_EMAIL || identifier === 'owner' || identifier === 'admin') {
      matchedUser = users[0];
    } else if (!identifier.includes('@')) {
      matchedUser = users.find((u) => u.username.toLowerCase() === identifier);
    }

    if (!matchedUser) {
      recordWindowEvent(otpRequests, clientIp);
      res.status(403).json({
        error:
          'Access restricted. Credentials can only be generated for the authorized owner email or an approved User ID.',
      });
      return;
    }

    if (!isEmailDeliveryConfigured()) {
      res.status(503).json({
        error:
          'Email delivery is not configured yet. Add SMTP_USER & SMTP_PASS (Gmail App Password) or RESEND_API_KEY in Secrets so login passwords can be emailed.',
      });
      return;
    }

    recordWindowEvent(otpRequests, clientIp);

    const autoPassword = generateAutoPassword();
    const normalized = normalizeOtpInput(autoPassword);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(normalized, salt);
    const challengeId = crypto.randomUUID();

    const activeChallenges = readOtpChallenges().filter(
      (c) => c.userId !== matchedUser!.id
    );
    activeChallenges.push({
      challengeId,
      userId: matchedUser.id,
      username: matchedUser.username,
      email: OWNER_ADMIN_EMAIL,
      role: matchedUser.role,
      salt,
      hash,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      createdAt: new Date().toISOString(),
    });
    atomicWriteJson(OTP_FILE, activeChallenges);

    try {
      await sendOwnerCredentialEmail({
        subject: `Rajbir Momos Admin Password (${matchedUser.username})`,
        requestedIdentifier: identifier,
        autoPassword,
        reason: 'login',
        clientIp,
      });
    } catch (err) {
      console.error('Failed to send owner credential email:', err);
      res.status(502).json({
        error:
          'Could not send email via configured mail settings. Verify SMTP_USER, SMTP_PASS, or RESEND_API_KEY in Secrets.',
      });
      return;
    }

    res.json({
      challengeId,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      maskedRecipient: maskEmail(OWNER_ADMIN_EMAIL),
      message: `An auto-generated login password has been sent to ${maskEmail(OWNER_ADMIN_EMAIL)}.`,
    });
  });

  // Step 2 of Login: Verify auto-generated password sent to OWNER_ADMIN_EMAIL
  app.post('/api/admin/verify-password', express.json({ limit: '16kb' }), (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(loginFailures, clientIp, MAX_FAILURES_PER_WINDOW)) {
      res.status(429).json({
        error: 'Too many incorrect password attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const challengeId = sanitizeText(body.challengeId, 80, '');
    const enteredPassword = typeof body.password === 'string' ? normalizeOtpInput(body.password) : '';

    if (!challengeId || !enteredPassword) {
      res.status(400).json({ error: 'Request an emailed password first and enter it below.' });
      return;
    }

    const challenges = readOtpChallenges();
    const targetIdx = challenges.findIndex((c) => c.challengeId === challengeId);
    if (targetIdx === -1) {
      recordWindowEvent(loginFailures, clientIp);
      res.status(401).json({ error: 'Password expired or invalid. Please request a fresh password.' });
      return;
    }

    const challenge = challenges[targetIdx];
    if (Date.now() > challenge.expiresAt || challenge.attempts >= 5) {
      challenges.splice(targetIdx, 1);
      atomicWriteJson(OTP_FILE, challenges);
      recordWindowEvent(loginFailures, clientIp);
      res.status(401).json({ error: 'This password has expired or exceeded max tries. Request a new one.' });
      return;
    }

    if (!verifyPasswordAgainstHash(enteredPassword, challenge.salt, challenge.hash)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) {
        challenges.splice(targetIdx, 1);
      }
      atomicWriteJson(OTP_FILE, challenges);
      recordWindowEvent(loginFailures, clientIp);
      res.status(401).json({
        error:
          challenge.attempts >= 5
            ? 'Too many incorrect attempts. Request a fresh password via email.'
            : 'Incorrect password. Check your owner email inbox and try again.',
      });
      return;
    }

    // Consume single-use password immediately so next login requires a fresh emailed password
    challenges.splice(targetIdx, 1);
    atomicWriteJson(OTP_FILE, challenges);
    loginFailures.delete(clientIp);

    const token = createAdminToken({
      id: challenge.userId,
      username: challenge.username,
      email: challenge.email,
      role: challenge.role,
    });

    res.json({
      token,
      user: {
        id: challenge.userId,
        username: challenge.username,
        email: challenge.email,
        role: challenge.role,
      },
    });
  });

  // Admin User IDs Management (Super Admin only — new User IDs auto-generate a password sent to OWNER_ADMIN_EMAIL)
  app.get('/api/admin/users', requireAdmin, requireSuperAdmin, (_req, res) => {
    const users = readAdminUsers().map((u) => ({
      id: u.id,
      username: u.username,
      email: OWNER_ADMIN_EMAIL,
      role: u.role,
      createdAt: u.createdAt,
    }));
    res.json({ users, ownerEmailMasked: maskEmail(OWNER_ADMIN_EMAIL) });
  });

  app.post(
    '/api/admin/users',
    requireAdmin,
    requireSuperAdmin,
    express.json({ limit: '16kb' }),
    async (req, res) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const username = sanitizeText(body.username, 40, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const role: AdminRole = body.role === 'super_admin' ? 'super_admin' : 'editor';

      if (username.length < 3) {
        res.status(400).json({ error: 'User ID must be at least 3 characters (letters, numbers, ., _, -).' });
        return;
      }

      const users = readAdminUsers();
      if (users.some((u) => u.username === username)) {
        res.status(409).json({ error: 'That User ID already exists.' });
        return;
      }

      if (!isEmailDeliveryConfigured()) {
        res.status(503).json({
          error:
            'Configure SMTP_USER & SMTP_PASS or RESEND_API_KEY in Secrets before creating new User IDs.',
        });
        return;
      }

      const created: AdminUserRecord = {
        id: `admin-${crypto.randomUUID()}`,
        username,
        email: OWNER_ADMIN_EMAIL,
        role,
        createdAt: new Date().toISOString(),
      };
      users.push(created);
      atomicWriteJson(USERS_FILE, users);

      const autoPassword = generateAutoPassword();
      try {
        await sendOwnerCredentialEmail({
          subject: `New Rajbir Momos Admin User ID Created: ${username}`,
          requestedIdentifier: `${username} (${role})`,
          autoPassword,
          reason: 'new_user',
          clientIp: req.ip || 'unknown',
        });
      } catch (err) {
        console.error('Failed to email new User ID notification:', err);
      }

      res.status(201).json({
        user: {
          id: created.id,
          username: created.username,
          email: OWNER_ADMIN_EMAIL,
          role: created.role,
          createdAt: created.createdAt,
        },
        message: `User ID "${username}" created. Every login for "${username}" will send a fresh auto-generated password to ${maskEmail(OWNER_ADMIN_EMAIL)}.`,
      });
    }
  );

  app.delete('/api/admin/users/:id', requireAdmin, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const targetId = req.params.id;
    if (targetId === 'owner-primary' || targetId === req.adminUser?.sub) {
      res.status(400).json({ error: 'The primary owner account cannot be deleted.' });
      return;
    }
    const users = readAdminUsers();
    const filtered = users.filter((u) => u.id !== targetId);
    if (filtered.length === users.length) {
      res.status(404).json({ error: 'User ID not found.' });
      return;
    }
    atomicWriteJson(USERS_FILE, filtered);
    res.json({ ok: true });
  });

  // CMS Draft & Publish Management
  app.get('/api/admin/cms', requireAdmin, (_req, res) => {
    const published = readPublishedCms();
    const draft = readDraftCms();
    res.json({
      draft,
      published,
      hasUnpublishedChanges: hasDraftChanges(draft, published),
    });
  });

  app.put('/api/admin/cms/draft', requireAdmin, express.json({ limit: '2mb' }), (req, res) => {
    const normalized = normalizeStorePayload(req.body);
    normalized.updatedAt = new Date().toISOString();
    atomicWriteJson(DRAFT_FILE, normalized);
    const published = readPublishedCms();
    res.json({
      draft: normalized,
      published,
      hasUnpublishedChanges: hasDraftChanges(normalized, published),
    });
  });

  app.post('/api/admin/cms/publish', requireAdmin, express.json({ limit: '2mb' }), (req, res) => {
    const source =
      req.body && typeof req.body === 'object' && Object.keys(req.body as object).length > 0
        ? normalizeStorePayload(req.body)
        : readDraftCms();
    source.updatedAt = new Date().toISOString();
    atomicWriteJson(DRAFT_FILE, source);
    atomicWriteJson(PUBLISHED_FILE, source);
    res.json({
      draft: source,
      published: source,
      hasUnpublishedChanges: false,
    });
  });

  app.post('/api/admin/cms/discard', requireAdmin, (_req, res) => {
    const published = readPublishedCms();
    atomicWriteJson(DRAFT_FILE, published);
    res.json({
      draft: published,
      published,
      hasUnpublishedChanges: false,
    });
  });

  app.post('/api/admin/cms/reset', requireAdmin, express.json({ limit: '16kb' }), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fresh: StoreDataPayload = {
      ...DEFAULT_STORE_DATA,
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(DRAFT_FILE, fresh);
    if (body.publish) {
      atomicWriteJson(PUBLISHED_FILE, fresh);
    }
    const published = readPublishedCms();
    res.json({
      draft: fresh,
      published,
      hasUnpublishedChanges: hasDraftChanges(fresh, published),
    });
  });

  // Backwards-compatible store endpoints
  app.put('/api/admin/store', requireAdmin, express.json({ limit: '2mb' }), (req, res) => {
    const normalized = normalizeStorePayload(req.body);
    normalized.updatedAt = new Date().toISOString();
    atomicWriteJson(DRAFT_FILE, normalized);
    atomicWriteJson(PUBLISHED_FILE, normalized);
    res.json(normalized);
  });

  app.post('/api/admin/reset', requireAdmin, (_req, res) => {
    const fresh: StoreDataPayload = {
      ...DEFAULT_STORE_DATA,
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(DRAFT_FILE, fresh);
    atomicWriteJson(PUBLISHED_FILE, fresh);
    res.json(fresh);
  });

  // Customer Enquiries Management
  app.get('/api/admin/enquiries', requireAdmin, (_req, res) => {
    res.json({ enquiries: readEnquiries() });
  });

  app.patch('/api/admin/enquiries/:id', requireAdmin, express.json({ limit: '16kb' }), (req, res) => {
    const status = req.body?.status;
    if (status !== 'New' && status !== 'Contacted' && status !== 'Resolved') {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    const enquiries = readEnquiries();
    const target = enquiries.find((e) => e.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    target.status = status;
    atomicWriteJson(ENQUIRIES_FILE, enquiries);
    res.json({ enquiry: target });
  });

  app.delete('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const enquiries = readEnquiries();
    const filtered = enquiries.filter((e) => e.id !== req.params.id);
    if (filtered.length === enquiries.length) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    atomicWriteJson(ENQUIRIES_FILE, filtered);
    res.json({ ok: true });
  });

  // Single or multi-image upload (PNG/JPEG/WebP verified by magic bytes)
  app.post('/api/admin/upload', requireAdmin, express.json({ limit: '28mb' }), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    if (Array.isArray(body.files)) {
      const files = body.files.slice(0, 10);
      const urls: string[] = [];
      for (const entry of files) {
        const f = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
        const raw = typeof f.dataBase64 === 'string' ? f.dataBase64 : '';
        const saved = saveBase64Image(raw);
        if (saved.error || !saved.url) {
          res.status(400).json({ error: saved.error || 'Invalid image in batch upload.' });
          return;
        }
        urls.push(saved.url);
      }
      res.status(201).json({ urls, url: urls[0] });
      return;
    }

    const rawData = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
    if (!rawData) {
      res.status(400).json({ error: 'No image data provided.' });
      return;
    }
    const saved = saveBase64Image(rawData);
    if (saved.error || !saved.url) {
      res.status(400).json({ error: saved.error || 'Image upload failed.' });
      return;
    }
    res.status(201).json({ url: saved.url, urls: [saved.url] });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rajbir Momos Center server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
