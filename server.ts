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

const ADMIN_ENV_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_ENV_PASSWORD = process.env.ADMIN_PASSWORD || '';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const PUBLISHED_FILE = path.resolve(DATA_DIR, 'cms-published.json');
const DRAFT_FILE = path.resolve(DATA_DIR, 'cms-draft.json');
const ENQUIRIES_FILE = path.resolve(DATA_DIR, 'enquiries.json');
const USERS_FILE = path.resolve(DATA_DIR, 'admin-users.json');
const RESET_TOKENS_FILE = path.resolve(DATA_DIR, 'admin-reset-tokens.json');
const REVOKED_TOKENS_FILE = path.resolve(DATA_DIR, 'admin-revoked-tokens.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_COOKIE_NAME = 'rmc_admin_session';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const REMEMBER_ME_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const loginFailures = new Map<string, number[]>();
const resetRequests = new Map<string, number[]>();
const enquirySubmissions = new Map<string, number[]>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_WINDOW = 10;
const MAX_RESET_REQUESTS_PER_WINDOW = 5;
const MAX_ENQUIRIES_PER_WINDOW = 12;

type AdminRole = 'super_admin' | 'editor';
type AuthMode = 'env' | 'claimed' | 'unclaimed';

interface AdminUserRecord {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  salt: string;
  hash: string;
  passwordChangedAt: number;
  createdAt: string;
}

interface PasswordResetTokenRecord {
  tokenHash: string;
  userId: string;
  email: string;
  expiresAt: number;
  createdAt: string;
}

interface RevokedTokenRecord {
  jti: string;
  exp: number;
}

interface TokenSession {
  sub: string;
  username: string;
  email: string;
  role: AdminRole;
  iat: number;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  adminUser?: TokenSession;
  authSource?: 'bearer' | 'cookie';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(3, local.length - 3))}${local.slice(-1)}@${domain}`;
}

function isEmailDeliveryConfigured(): boolean {
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  return Boolean((smtpUser && smtpPass) || resendKey);
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function verifyPasswordAgainstHash(password: string, salt: string, hash: string): boolean {
  try {
    const derived = Buffer.from(hashPasswordScrypt(password, salt), 'hex');
    const stored = Buffer.from(hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function verifyEnvPassword(password: string): boolean {
  const a = Buffer.from(password, 'utf8');
  const b = Buffer.from(ADMIN_ENV_PASSWORD, 'utf8');
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tempFile = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, filePath);
}

function readAdminUsers(): AdminUserRecord[] {
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (u): u is AdminUserRecord =>
          Boolean(
            u &&
              typeof u === 'object' &&
              typeof u.id === 'string' &&
              typeof u.email === 'string' &&
              typeof u.salt === 'string' &&
              typeof u.hash === 'string' &&
              u.salt.length >= 16 &&
              u.hash.length >= 64
          )
      )
      .map((u) => ({
        id: u.id,
        username: typeof u.username === 'string' && u.username.trim() ? u.username.trim() : u.email.split('@')[0],
        email: u.email.trim().toLowerCase(),
        role: (u.role === 'super_admin' ? 'super_admin' : 'editor') as AdminRole,
        salt: u.salt,
        hash: u.hash,
        passwordChangedAt: typeof u.passwordChangedAt === 'number' ? u.passwordChangedAt : 0,
        createdAt: typeof u.createdAt === 'string' ? u.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function getAuthMode(): AuthMode {
  if (ADMIN_ENV_PASSWORD.length > 0) return 'env';
  return readAdminUsers().length > 0 ? 'claimed' : 'unclaimed';
}

function readResetTokens(): PasswordResetTokenRecord[] {
  if (!fs.existsSync(RESET_TOKENS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(RESET_TOKENS_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (t): t is PasswordResetTokenRecord =>
        Boolean(
          t &&
            typeof t === 'object' &&
            typeof t.tokenHash === 'string' &&
            typeof t.userId === 'string' &&
            typeof t.expiresAt === 'number' &&
            t.expiresAt > now
        )
    );
  } catch {
    return [];
  }
}

function readRevokedTokens(): RevokedTokenRecord[] {
  if (!fs.existsSync(REVOKED_TOKENS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(REVOKED_TOKENS_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (r): r is RevokedTokenRecord =>
        Boolean(r && typeof r === 'object' && typeof r.jti === 'string' && typeof r.exp === 'number' && r.exp > now)
    );
  } catch {
    return [];
  }
}

function isTokenRevoked(jti: string): boolean {
  if (!jti) return false;
  return readRevokedTokens().some((r) => r.jti === jti);
}

function revokeToken(jti: string, exp: number): void {
  if (!jti) return;
  const active = readRevokedTokens().filter((r) => r.jti !== jti);
  active.push({ jti, exp });
  atomicWriteJson(REVOKED_TOKENS_FILE, active.slice(-500));
}

function getPublicBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const rawHost = (req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').toString().split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : 'localhost:3000';
  const rawProto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim();
  const safeProto = rawProto === 'https' ? 'https' : 'http';
  return `${safeProto}://${safeHost}`;
}

async function sendPasswordResetEmail(params: {
  toEmail: string;
  username: string;
  resetUrl: string;
  clientIp: string;
}): Promise<void> {
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT) || 465;
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress =
    (process.env.EMAIL_FROM || '').trim() ||
    (smtpPass && smtpUser
      ? `"Rajbir Momos Center Admin" <${smtpUser}>`
      : 'Rajbir Momos Center <onboarding@resend.dev>');

  const safeUsername = params.username.replace(/[<>&"]/g, '');
  const safeUrl = params.resetUrl.replace(/[<>"']/g, '');

  const textBody = [
    'Rajbir Momos Center — Admin Password Reset',
    '',
    `Hello ${params.username},`,
    '',
    'We received a request to reset your Admin Panel password.',
    'Click the secure link below to create a new password (valid for 15 minutes):',
    '',
    params.resetUrl,
    '',
    `Request IP: ${params.clientIp}`,
    `Time: ${new Date().toISOString()}`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 12px; overflow: hidden;">
      <div style="background: #0E0E10; color: #FACC15; padding: 18px 24px;">
        <strong style="font-size: 16px;">Rajbir Momos Center · Admin Security</strong>
      </div>
      <div style="padding: 24px; color: #141416; line-height: 1.6;">
        <h2 style="margin: 0 0 12px; font-size: 18px;">Reset Your Admin Password</h2>
        <p style="margin: 0 0 14px; font-size: 14px; color: #3f3f46;">
          Hello <strong>${safeUsername}</strong>, click the button below to choose a new password for your Rajbir Momos Center Admin Dashboard.
        </p>
        <div style="text-align: center; margin: 22px 0;">
          <a href="${safeUrl}" style="display: inline-block; background: #DC2626; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; padding: 12px 26px; border-radius: 10px;">
            Reset Admin Password
          </a>
        </div>
        <p style="margin: 0 0 8px; font-size: 12px; color: #71717a;">
          This secure link expires in <strong>15 minutes</strong> and can be used only once.
        </p>
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          If you did not request this reset, please ignore this email. Your existing password remains safe.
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
      to: params.toEmail,
      subject: 'Reset Your Rajbir Momos Center Admin Password',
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
        to: [params.toEmail],
        subject: 'Reset Your Rajbir Momos Center Admin Password',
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

function createAdminToken(
  user: {
    id: string;
    username: string;
    email: string;
    role: AdminRole;
  },
  rememberMe = false
): string {
  const now = Date.now();
  const payload: TokenSession = {
    sub: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + (rememberMe ? REMEMBER_ME_TTL_MS : TOKEN_TTL_MS),
    jti: crypto.randomUUID(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function setSessionCookie(res: Response, token: string, rememberMe: boolean): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${Math.floor(REMEMBER_ME_TTL_MS / 1000)}`);
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractAuthCredential(req: Request): { token?: string; source?: 'bearer' | 'cookie' } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, source: 'bearer' };
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], source: 'cookie' };
  }
  return {};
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
      typeof decoded.username !== 'string' ||
      typeof decoded.jti !== 'string'
    ) {
      return null;
    }

    if (isTokenRevoked(decoded.jti)) {
      return null;
    }

    const mode = getAuthMode();
    if (mode === 'claimed' && decoded.sub !== 'env-admin') {
      const user = readAdminUsers().find((u) => u.id === decoded.sub);
      if (!user) return null;
      const issuedAt = typeof decoded.iat === 'number' ? decoded.iat : 0;
      if (user.passwordChangedAt > 0 && issuedAt < user.passwordChangedAt) {
        return null;
      }
    }

    return {
      sub: decoded.sub,
      username: decoded.username,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      role: decoded.role,
      iat: typeof decoded.iat === 'number' ? decoded.iat : 0,
      exp: decoded.exp,
      jti: decoded.jti,
    };
  } catch {
    return null;
  }
}

function isSameOriginRequest(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'RajbirAdmin') return true;
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (req.headers['x-forwarded-host'] || req.get('host') || '')
      .toString()
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, source } = extractAuthCredential(req);
  const session = verifyAdminToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in to the Admin Dashboard.' });
    return;
  }
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (source === 'cookie' && mutating && !isSameOriginRequest(req)) {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }
  req.adminUser = session;
  req.authSource = source;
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

  // Prevent browser/proxy caching on all admin auth & CMS routes
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Admin auth status
  app.get('/api/admin/status', (req, res) => {
    const mode = getAuthMode();
    const { token } = extractAuthCredential(req);
    const session = verifyAdminToken(token);
    res.json({
      mode,
      emailConfigured: isEmailDeliveryConfigured(),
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

  // One-time Initial Admin Account Setup (only available when unclaimed & no env password is set)
  app.post('/api/admin/setup', express.json({ limit: '16kb' }), (req, res) => {
    if (getAuthMode() !== 'unclaimed') {
      res.status(409).json({
        error: 'Initial admin account has already been configured. Please log in instead.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const username = sanitizeText(body.username, 60, '') || 'Admin';
    const email = sanitizeText(body.email, 120, '').toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body.rememberMe);

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);
    const now = Date.now();
    const newUser: AdminUserRecord = {
      id: `admin-${crypto.randomUUID()}`,
      username,
      email,
      role: 'super_admin',
      salt,
      hash,
      passwordChangedAt: now,
      createdAt: new Date(now).toISOString(),
    };

    atomicWriteJson(USERS_FILE, [newUser]);

    const token = createAdminToken(
      {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        role: newUser.role,
      },
      rememberMe
    );
    setSessionCookie(res, token, rememberMe);

    res.status(201).json({
      token,
      mode: 'claimed',
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        role: newUser.role,
      },
    });
  });

  // Email & Password Login
  app.post('/api/admin/login', express.json({ limit: '16kb' }), (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(loginFailures, clientIp, MAX_FAILURES_PER_WINDOW)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 120, '').toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body.rememberMe);

    if (!isValidEmail(email) || !password) {
      recordWindowEvent(loginFailures, clientIp);
      res.status(401).json({ error: 'Invalid Email or Password' });
      return;
    }

    const mode = getAuthMode();
    if (mode === 'unclaimed') {
      res.status(400).json({
        error: 'Admin account is not set up yet. Complete initial setup first.',
      });
      return;
    }

    if (mode === 'env') {
      const emailMatches = !ADMIN_ENV_EMAIL || email === ADMIN_ENV_EMAIL;
      const passwordMatches = verifyEnvPassword(password);
      if (!emailMatches || !passwordMatches) {
        recordWindowEvent(loginFailures, clientIp);
        res.status(401).json({ error: 'Invalid Email or Password' });
        return;
      }

      loginFailures.delete(clientIp);
      const envUser = {
        id: 'env-admin',
        username: 'Administrator',
        email: ADMIN_ENV_EMAIL || email,
        role: 'super_admin' as AdminRole,
      };
      const token = createAdminToken(envUser, rememberMe);
      setSessionCookie(res, token, rememberMe);
      res.json({ token, mode: 'env', user: envUser });
      return;
    }

    const users = readAdminUsers();
    const matched = users.find((u) => u.email.toLowerCase() === email);
    if (!matched || !verifyPasswordAgainstHash(password, matched.salt, matched.hash)) {
      recordWindowEvent(loginFailures, clientIp);
      res.status(401).json({ error: 'Invalid Email or Password' });
      return;
    }

    loginFailures.delete(clientIp);
    const sessionUser = {
      id: matched.id,
      username: matched.username,
      email: matched.email,
      role: matched.role,
    };
    const token = createAdminToken(sessionUser, rememberMe);
    setSessionCookie(res, token, rememberMe);
    res.json({ token, mode: 'claimed', user: sessionUser });
  });

  // Secure Logout (revokes server token jti and clears HttpOnly session cookie)
  app.post('/api/admin/logout', (req, res) => {
    const { token } = extractAuthCredential(req);
    const session = verifyAdminToken(token);
    if (session) {
      revokeToken(session.jti, session.exp);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Forgot Password — Sends single-use time-limited reset link to registered email
  app.post('/api/admin/forgot-password', express.json({ limit: '16kb' }), async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(resetRequests, clientIp, MAX_RESET_REQUESTS_PER_WINDOW)) {
      res.status(429).json({
        error: 'Too many password reset requests. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 120, '').toLowerCase();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const mode = getAuthMode();
    if (mode === 'env') {
      res.status(400).json({
        error:
          'Admin credentials are currently managed by the ADMIN_PASSWORD secret. Update it in AI Studio Secrets.',
      });
      return;
    }

    if (!isEmailDeliveryConfigured()) {
      res.status(503).json({
        error:
          'Email delivery is not configured yet. Add SMTP_USER & SMTP_PASS (Gmail App Password) or RESEND_API_KEY in Secrets to send reset links.',
      });
      return;
    }

    recordWindowEvent(resetRequests, clientIp);

    const genericSuccess = {
      ok: true,
      message: 'If that email is registered, a password reset link has been sent to your inbox.',
    };

    const user = readAdminUsers().find((u) => u.email.toLowerCase() === email);
    if (!user) {
      res.json(genericSuccess);
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const activeTokens = readResetTokens().filter((t) => t.userId !== user.id);
    activeTokens.push({
      tokenHash,
      userId: user.id,
      email: user.email,
      expiresAt: Date.now() + RESET_TOKEN_TTL_MS,
      createdAt: new Date().toISOString(),
    });
    atomicWriteJson(RESET_TOKENS_FILE, activeTokens);

    const resetUrl = `${getPublicBaseUrl(req)}/admin/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendPasswordResetEmail({
        toEmail: user.email,
        username: user.username,
        resetUrl,
        clientIp,
      });
    } catch (err) {
      console.error('Failed to send password reset email:', err);
      res.status(502).json({
        error:
          'Could not send password reset email. Verify SMTP_USER, SMTP_PASS, or RESEND_API_KEY in Secrets.',
      });
      return;
    }

    res.json(genericSuccess);
  });

  // Verify Password Reset Token (without consuming it)
  app.get('/api/admin/verify-reset-token', (req, res) => {
    const rawToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
      res.json({ valid: false });
      return;
    }

    const incomingHashBuf = Buffer.from(hashResetToken(rawToken), 'hex');
    const activeTokens = readResetTokens();
    const matched = activeTokens.find((entry) => {
      try {
        const storedBuf = Buffer.from(entry.tokenHash, 'hex');
        return storedBuf.length === incomingHashBuf.length && crypto.timingSafeEqual(storedBuf, incomingHashBuf);
      } catch {
        return false;
      }
    });

    if (!matched) {
      res.json({ valid: false });
      return;
    }

    res.json({ valid: true, emailMasked: maskEmail(matched.email) });
  });

  // Reset Password using verified single-use email token
  app.post('/api/admin/reset-password', express.json({ limit: '16kb' }), (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(loginFailures, clientIp, MAX_FAILURES_PER_WINDOW)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
      recordWindowEvent(loginFailures, clientIp);
      res.status(400).json({ error: 'Invalid or expired password reset link.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const incomingHashBuf = Buffer.from(hashResetToken(rawToken), 'hex');
    const activeTokens = readResetTokens();
    const idx = activeTokens.findIndex((entry) => {
      try {
        const storedBuf = Buffer.from(entry.tokenHash, 'hex');
        return storedBuf.length === incomingHashBuf.length && crypto.timingSafeEqual(storedBuf, incomingHashBuf);
      } catch {
        return false;
      }
    });

    if (idx === -1) {
      recordWindowEvent(loginFailures, clientIp);
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    const resetEntry = activeTokens[idx];
    const users = readAdminUsers();
    const userIdx = users.findIndex((u) => u.id === resetEntry.userId);
    if (userIdx === -1) {
      activeTokens.splice(idx, 1);
      atomicWriteJson(RESET_TOKENS_FILE, activeTokens);
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(newPassword, salt);
    users[userIdx] = {
      ...users[userIdx],
      salt,
      hash,
      passwordChangedAt: Date.now(),
    };

    atomicWriteJson(USERS_FILE, users);
    activeTokens.splice(idx, 1);
    atomicWriteJson(RESET_TOKENS_FILE, activeTokens);
    clearSessionCookie(res);

    res.json({
      ok: true,
      message: 'Password reset successfully. Please log in with your new password.',
    });
  });

  // Update Admin Profile (Name / Email)
  app.put('/api/admin/profile', requireAdmin, express.json({ limit: '16kb' }), (req: AuthenticatedRequest, res) => {
    if (getAuthMode() !== 'claimed' || !req.adminUser) {
      res.status(400).json({ error: 'Profile updates are unavailable in environment-secret mode.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const username = sanitizeText(body.username, 60, '');
    const email = sanitizeText(body.email, 120, '').toLowerCase();

    if (username.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const users = readAdminUsers();
    const targetIdx = users.findIndex((u) => u.id === req.adminUser!.sub);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (users.some((u, i) => i !== targetIdx && u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'That email address is already registered to another admin.' });
      return;
    }

    users[targetIdx] = {
      ...users[targetIdx],
      username,
      email,
    };
    atomicWriteJson(USERS_FILE, users);

    const updatedUser = {
      id: users[targetIdx].id,
      username: users[targetIdx].username,
      email: users[targetIdx].email,
      role: users[targetIdx].role,
    };
    const token = createAdminToken(updatedUser, false);
    setSessionCookie(res, token, false);
    res.json({ token, user: updatedUser });
  });

  // Change Password (while logged in)
  app.post(
    '/api/admin/change-password',
    requireAdmin,
    express.json({ limit: '16kb' }),
    (req: AuthenticatedRequest, res) => {
      if (getAuthMode() !== 'claimed' || !req.adminUser) {
        res.status(400).json({ error: 'Password changes are unavailable in environment-secret mode.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({
          error: 'Enter your current password and a new password between 8 and 128 characters.',
        });
        return;
      }

      const users = readAdminUsers();
      const targetIdx = users.findIndex((u) => u.id === req.adminUser!.sub);
      if (targetIdx === -1) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (!verifyPasswordAgainstHash(currentPassword, users[targetIdx].salt, users[targetIdx].hash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(newPassword, salt);
      const changedAt = Date.now();
      users[targetIdx] = {
        ...users[targetIdx],
        salt,
        hash,
        passwordChangedAt: changedAt,
      };
      atomicWriteJson(USERS_FILE, users);

      const refreshedToken = createAdminToken(
        {
          id: users[targetIdx].id,
          username: users[targetIdx].username,
          email: users[targetIdx].email,
          role: users[targetIdx].role,
        },
        false
      );
      setSessionCookie(res, refreshedToken, false);
      res.json({ ok: true, token: refreshedToken, message: 'Password updated successfully.' });
    }
  );

  // Staff Admin Accounts Management (Super Admin only)
  app.get('/api/admin/users', requireAdmin, requireSuperAdmin, (_req, res) => {
    const users = readAdminUsers().map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    }));
    res.json({ users });
  });

  app.post(
    '/api/admin/users',
    requireAdmin,
    requireSuperAdmin,
    express.json({ limit: '16kb' }),
    (req, res) => {
      if (getAuthMode() !== 'claimed') {
        res.status(400).json({ error: 'Team accounts require claimed admin mode.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const username = sanitizeText(body.username, 60, '');
      const email = sanitizeText(body.email, 120, '').toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const role: AdminRole = body.role === 'super_admin' ? 'super_admin' : 'editor';

      if (username.length < 2) {
        res.status(400).json({ error: 'Name / username must be at least 2 characters.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }

      const users = readAdminUsers();
      if (users.some((u) => u.email.toLowerCase() === email)) {
        res.status(409).json({ error: 'An admin account with this email already exists.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(password, salt);
      const now = Date.now();
      const created: AdminUserRecord = {
        id: `admin-${crypto.randomUUID()}`,
        username,
        email,
        role,
        salt,
        hash,
        passwordChangedAt: now,
        createdAt: new Date(now).toISOString(),
      };
      users.push(created);
      atomicWriteJson(USERS_FILE, users);

      res.status(201).json({
        user: {
          id: created.id,
          username: created.username,
          email: created.email,
          role: created.role,
          createdAt: created.createdAt,
        },
      });
    }
  );

  app.delete('/api/admin/users/:id', requireAdmin, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const targetId = req.params.id;
    if (targetId === req.adminUser?.sub) {
      res.status(400).json({ error: 'You cannot delete the currently signed-in account.' });
      return;
    }
    const users = readAdminUsers();
    const filtered = users.filter((u) => u.id !== targetId);
    if (filtered.length === users.length) {
      res.status(404).json({ error: 'Account not found.' });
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
