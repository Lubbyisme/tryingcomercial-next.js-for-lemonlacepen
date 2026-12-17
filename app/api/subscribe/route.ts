import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Cloudflare D1 的最小类型，避免依赖全局 workers-types */
type D1Like = {
  prepare: (sql: string) => {
    bind: (...values: unknown[]) => { run: () => Promise<unknown> };
  };
};

type Payload = { email?: string; source?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Studio Notes 订阅：把邮箱写入 D1，用于验证需求 */
export async function POST(request: Request) {
  let payload: Payload = {};
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const email = (payload.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  const source = (payload.source ?? "site").slice(0, 120);

  try {
    const { env } = getCloudflareContext();
    const db = (env as Record<string, unknown>).DB as D1Like | undefined;

    if (!db) {
      return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
    }

    await db
      .prepare(
        "INSERT INTO subscribers (email, source) VALUES (?, ?) ON CONFLICT(email) DO NOTHING"
      )
      .bind(email, source)
      .run();

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 502 });
  }
}
