import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { AuthUser } from "@/types/lounge";

const SESSION_COOKIE_NAME = "scenic_lounge_session";

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "scenic-lounge-pro-dev-fallback-secret-change-in-prod"
  );
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
}

export function isGoogleServiceAccountConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  );
}

export function isAdminEmail(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS || "admin@scenic-lounge.demo";
  const admins = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}

// ============================================================
// Signed Cookie Session (HMAC-SHA256)
// ============================================================

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function encodeSessionToken(user: AuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function decodeSessionToken(token: string): AuthUser | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expected = signPayload(payload);
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as AuthUser;
    if (!parsed.email) return null;
    return {
      ...parsed,
      isAdmin: isAdminEmail(parsed.email),
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return decodeSessionToken(token);
}

export async function setSessionCookie(user: AuthUser) {
  const cookieStore = await cookies();
  const token = encodeSessionToken(user);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90 days persistent auto-login
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

// ============================================================
// Google OAuth 2.0 Authorization URL & Token Exchange
// ============================================================

export function getGoogleOAuthUrl(
  origin: string,
  forceSelectAccount = false
): string {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL || origin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "online",
  });
  if (forceSelectAccount) {
    params.set("prompt", "select_account");
  }
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCodeForUser(
  code: string,
  origin: string
): Promise<AuthUser> {
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL || origin}/api/auth/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    throw new Error("Không thể trao đổi mã xác thực Google OAuth.");
  }

  const tokenData = (await tokenRes.json()) as { access_token: string };
  const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    throw new Error("Không thể lấy thông tin tài khoản Gmail.");
  }

  const info = (await userRes.json()) as {
    email: string;
    name?: string;
    picture?: string;
  };

  const email = info.email.toLowerCase();
  return {
    email,
    displayName: info.name || email.split("@")[0],
    avatarUrl: info.picture,
    loginMethod: "Google OAuth",
    isAdmin: isAdminEmail(email),
  };
}

// ============================================================
// Google Service Account JWT Access Token (for Drive v3 & Sheets v4)
// Zero-bloat implementation using Node crypto
// ============================================================

let cachedSaToken: { token: string; expiresAt: number } | null = null;

export async function getGoogleServiceAccountToken(
  scopes: string[] = [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/spreadsheets",
  ]
): Promise<string | null> {
  if (!isGoogleServiceAccountConfigured()) return null;

  if (cachedSaToken && cachedSaToken.expiresAt > Date.now() + 60_000) {
    return cachedSaToken.token;
  }

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL!
    .trim()
    .replace(/^["']|["']$/g, "");
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  ).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: email,
      scope: scopes.join(" "),
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  ).toString("base64url");

  const sign = crypto.createSign("RSA-SHA256");
  sign.update(`${header}.${claim}`);
  sign.end();
  const signature = sign.sign(privateKey, "base64url");
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    console.error("Failed to fetch Google Service Account token:", await res.text());
    return null;
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedSaToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };
  return cachedSaToken.token;
}
