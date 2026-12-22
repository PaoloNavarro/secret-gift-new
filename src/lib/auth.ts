import crypto from 'node:crypto';

const ADMIN_COOKIE = 'secretgift_admin_session';
const COOLDOWN_COOKIE = 'secretgift_cooldown_until';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getAdminPin(): string {
  return (
    import.meta.env.ADMIN_PIN ||
    process.env.ADMIN_PIN ||
    import.meta.env.APP_PIN ||
    process.env.APP_PIN ||
    ''
  ).trim();
}

export function isAdminPinConfigured(): boolean {
  return getAdminPin().length > 0;
}

function getSigningSecret(): string {
  const base =
    getAdminPin() ||
    (import.meta.env.MONGODB_URI || process.env.MONGODB_URI || '') ||
    'secretgift-local-signing-secret';
  return crypto.createHash('sha256').update(`secretgift:v1:${base}`).digest('hex');
}

export function verifyAdminPinValue(pin: string): boolean {
  const clean = pin.trim();
  const expected = getAdminPin();
  if (!clean || !expected) return false;
  const a = Buffer.from(clean);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signToken(payload: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
}

export function createAdminCookieHeader(isSecure: boolean): string {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = `adm1.${exp}`;
  const sig = signToken(payload);
  const parts = [
    `${ADMIN_COOKIE}=${payload}.${sig}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function clearAdminCookieHeader(): string {
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function createCooldownCookieHeader(untilMs: number, isSecure: boolean): string {
  const payload = `cd1.${untilMs}`;
  const sig = signToken(payload);
  const parts = [
    `${COOLDOWN_COOKIE}=${payload}.${sig}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=15',
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

export function getCooldownRemainingMs(request: Request): number {
  const cookies = parseCookies(request.headers.get('cookie'));
  const token = cookies[COOLDOWN_COOKIE];
  if (!token) return 0;
  const segments = token.split('.');
  if (segments.length !== 3) return 0;
  const [version, untilStr, sig] = segments;
  if (version !== 'cd1') return 0;
  const expected = signToken(`${version}.${untilStr}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return 0;
  const until = Number(untilStr);
  if (!Number.isFinite(until)) return 0;
  return Math.max(0, until - Date.now());
}

export function hasValidAdminCookie(request: Request): boolean {
  const cookies = parseCookies(request.headers.get('cookie'));
  const token = cookies[ADMIN_COOKIE];
  if (!token) return false;
  const segments = token.split('.');
  if (segments.length !== 3) return false;
  const [version, expStr, sig] = segments;
  if (version !== 'adm1') return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = signToken(`${version}.${expStr}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function isAuthorizedAdmin(request: Request): boolean {
  if (!isAdminPinConfigured()) return true;
  if (hasValidAdminCookie(request)) return true;
  const headerPin = request.headers.get('x-admin-pin')?.trim() || '';
  return headerPin ? verifyAdminPinValue(headerPin) : false;
}

export function unauthorizedAdminResponse(): Response {
  return new Response(
    JSON.stringify({ error: 'Ingresá el PIN de administrador para auditar el sorteo.', code: 'ADMIN_PIN_REQUIRED' }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
}
