import { cookies } from "next/headers";
import { ensureInventorySchema, getDb } from "@/lib/inventory";

/**
 * 后台会话：
 * - Cookie 值是带 exp/jti 的 HMAC 签名 token，而不是固定密码哈希；
 * - 生产 D1 保存会话台账，退出登录可按 jti 吊销；
 * - 本地没有 D1 时退化为无状态 HMAC 校验，便于预览。
 *
 * 密钥优先使用 ADMIN_SESSION_SECRET；未配置时由 ADMIN_PASSWORD 派生，
 * 因此修改后台密码也会使旧会话失效。
 */
export const ADMIN_COOKIE = "lmp_admin";

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

export type AdminSessionClaims = {
  sub: "admin";
  iat: number;
  exp: number;
  jti: string;
};

function ttlSeconds(): number {
  const raw = Number(process.env.ADMIN_SESSION_TTL_SECONDS);
  return Number.isFinite(raw) && raw > 0
    ? Math.floor(raw)
    : DEFAULT_TTL_SECONDS;
}

function encoder() {
  return new TextEncoder();
}

function base64UrlEncode(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? encoder().encode(input) : input;
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function getSigningKey(): Promise<CryptoKey | null> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  const secretMaterial = `lmp-admin-session-v1:${sessionSecret || password}`;
  return crypto.subtle.importKey(
    "raw",
    encoder().encode(secretMaterial),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function randomJti(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export async function createSessionToken(now = Math.floor(Date.now() / 1000)) {
  const key = await getSigningKey();
  if (!key) throw new Error("admin_not_configured");

  const claims: AdminSessionClaims = {
    sub: "admin",
    iat: now,
    exp: now + ttlSeconds(),
    jti: randomJti(),
  };
  const payload = base64UrlEncode(JSON.stringify(claims));
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder().encode(payload)
  );
  const signature = base64UrlEncode(new Uint8Array(signatureBuffer));
  return {
    token: `${payload}.${signature}`,
    claims,
    ttlSeconds: ttlSeconds(),
  };
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<AdminSessionClaims | null> {
  if (!token) return null;
  const key = await getSigningKey();
  if (!key) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;

  const signatureBytes = base64UrlDecode(signature);
  if (!signatureBytes) return null;

  let valid = false;
  try {
    valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as unknown as BufferSource,
      encoder().encode(payload) as unknown as BufferSource
    );
  } catch {
    return null;
  }
  if (!valid) return null;

  const payloadBytes = base64UrlDecode(payload);
  if (!payloadBytes) return null;

  let claims: AdminSessionClaims;
  try {
    claims = JSON.parse(new TextDecoder().decode(payloadBytes)) as AdminSessionClaims;
  } catch {
    return null;
  }

  if (
    claims.sub !== "admin" ||
    typeof claims.jti !== "string" ||
    typeof claims.exp !== "number" ||
    claims.exp <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }
  return claims;
}

/** 仅做 HMAC/过期校验；数据库会话是否被吊销由 isAdmin 检查。 */
export async function readSessionFromCookie(): Promise<AdminSessionClaims | null> {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value);
}

export async function hashSessionValue(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder().encode(`lmp-session-meta:${value}`)
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function allowsStatelessAdminSession(): boolean {
  // 仅显式用于本机 next start/dev（.env.local 不会部署）。
  return process.env.ADMIN_ALLOW_STATELESS_SESSION === "true";
}

export async function isAdmin(): Promise<boolean> {
  if (!process.env.ADMIN_PASSWORD) return false;

  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  const claims = await verifySessionToken(token);
  if (!claims) return false;

  const db = getDb();
  if (!db) {
    if (allowsStatelessAdminSession()) return true;
    console.error("[admin-auth] D1 session store unavailable in deployed runtime");
    return false;
  }

  try {
    await ensureInventorySchema(db);
    const row = await db
      .prepare(
        `SELECT 1 AS ok
           FROM admin_sessions
          WHERE jti = ?
            AND revoked_at IS NULL
            AND expires_at > datetime('now')`
      )
      .bind(claims.jti)
      .first<{ ok: number }>();
    return Boolean(row?.ok);
  } catch (error) {
    // 鉴权依赖的会话表查询失败时失败关闭，避免数据库异常期间绕过吊销状态。
    console.error("[admin-auth] session lookup failed", error);
    return false;
  }
}

export async function revokeSessionToken(token: string | undefined | null) {
  const claims = await verifySessionToken(token);
  if (!claims) return;
  const db = getDb();
  if (!db) return;
  try {
    await ensureInventorySchema(db);
    await db
      .prepare(
        `UPDATE admin_sessions
            SET revoked_at = COALESCE(revoked_at, datetime('now'))
          WHERE jti = ?`
      )
      .bind(claims.jti)
      .run();
  } catch (error) {
    console.error("[admin-auth] revoke session failed", error);
  }
}

export async function revokeCurrentSession() {
  const store = await cookies();
  await revokeSessionToken(store.get(ADMIN_COOKIE)?.value);
}
