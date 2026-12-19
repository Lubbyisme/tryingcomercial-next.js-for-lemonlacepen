import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  allowsStatelessAdminSession,
  createSessionToken,
  hashSessionValue,
  revokeCurrentSession,
} from "@/lib/admin-auth";
import { ensureInventorySchema, getDb } from "@/lib/inventory";
import { allowRequest, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bytesA = new TextEncoder().encode(a);
  const bytesB = new TextEncoder().encode(b);
  const length = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let index = 0; index < length; index += 1) {
    diff |= (bytesA[index] ?? 0) ^ (bytesB[index] ?? 0);
  }
  return diff === 0;
}

/** 后台登录：密码正确后写入带过期时间和服务端 jti 的 HttpOnly Cookie。 */
export async function POST(request: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return NextResponse.json({ error: "admin_not_configured" }, { status: 503 });
  }

  const db = getDb();
  if (!(await allowRequest(db, `admin-login:${clientIp(request)}`, 10, 600))) {
    return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: string };
    password = body.password ?? "";
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (!password || !safeEqual(password, expected)) {
    return NextResponse.json({ error: "invalid_password" }, { status: 401 });
  }

  if (!db && !allowsStatelessAdminSession()) {
    return NextResponse.json({ error: "session_store_unavailable" }, { status: 503 });
  }

  let session: Awaited<ReturnType<typeof createSessionToken>>;
  try {
    session = await createSessionToken();
  } catch {
    return NextResponse.json({ error: "session_create_failed" }, { status: 503 });
  }

  if (db) {
    try {
      await ensureInventorySchema(db);
      const ipHash = await hashSessionValue(clientIp(request));
      const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 300);
      await db
        .prepare(
          `INSERT INTO admin_sessions (jti, expires_at, ip_hash, user_agent)
           VALUES (?, datetime(CAST(? AS INTEGER), 'unixepoch'), ?, ?)`
        )
        .bind(session.claims.jti, session.claims.exp, ipHash, userAgent)
        .run();

      // 清理已过期会话；失败不影响本次登录。
      await db
        .prepare("DELETE FROM admin_sessions WHERE expires_at <= datetime('now')")
        .run()
        .catch(() => undefined);
    } catch (error) {
      console.error("[admin login] session persist failed", error);
      return NextResponse.json({ error: "session_persist_failed" }, { status: 503 });
    }
  }

  const secure = new URL(request.url).protocol === "https:";
  const response = NextResponse.json({
    ok: true,
    expiresIn: session.ttlSeconds,
  });
  response.cookies.set(ADMIN_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: session.ttlSeconds,
  });
  return response;
}

/** 退出登录：吊销 D1 中的当前 jti，并清除 Cookie。 */
export async function DELETE() {
  await revokeCurrentSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
  });
  return response;
}
