import type { D1Like } from "@/lib/inventory";

/**
 * 基于 D1 的滑动窗口限流，保护写库接口不被脚本反复调用。
 * 设计取舍：数据库异常或表缺失时一律放行（fail-open），
 * 宁可少一层防护，也不能因为限流表出问题而让正常客户下不了单。
 */

export const RATE_WINDOW_SECONDS = 600;
export const RATE_MAX_PER_WINDOW = 6;

/** Cloudflare 会在边缘注入真实访客 IP；本地开发回退到 unknown */
export function clientIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function allowRequest(
  db: D1Like | undefined,
  key: string,
  max = RATE_MAX_PER_WINDOW,
  windowSeconds = RATE_WINDOW_SECONDS
): Promise<boolean> {
  if (!db) return true;

  const now = Math.floor(Date.now() / 1000);
  const since = now - windowSeconds;

  try {
    const row = await db
      .prepare("SELECT COUNT(*) AS n FROM rate_limit WHERE key = ? AND ts >= ?")
      .bind(key, since)
      .first<{ n: number }>();

    if (Number(row?.n ?? 0) >= max) return false;

    await db
      .prepare("INSERT INTO rate_limit (key, ts) VALUES (?, ?)")
      .bind(key, now)
      .run();

    // 偶尔清理一天前的记录，避免表无限增长
    if (Math.random() < 0.05) {
      await db
        .prepare("DELETE FROM rate_limit WHERE ts < ?")
        .bind(now - 86400)
        .run()
        .catch(() => undefined);
    }

    return true;
  } catch {
    return true;
  }
}
