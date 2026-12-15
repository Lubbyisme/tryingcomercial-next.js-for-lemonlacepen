import { NextResponse, type NextRequest } from "next/server";

/**
 * 统一域名：http → https，且 www 子域 301 到裸域，避免 SEO 重复内容。
 * 例如 http://www.lemonlacepen.com/shop → https://lemonlacepen.com/shop
 * 本地开发（localhost）不处理。
 * 注意：Cloudflare 边缘缓存可能跳过 Worker，生产环境仍建议在控制台开启
 * "Always Use HTTPS" 和一条 www→apex 重定向规则作为双保险。
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  if (LOCAL_HOSTS.has(url.hostname)) return NextResponse.next();

  let changed = false;
  if (url.protocol === "http:") {
    url.protocol = "https:";
    changed = true;
  }
  if (url.hostname.startsWith("www.")) {
    url.hostname = url.hostname.slice(4);
    changed = true;
  }
  if (changed) return NextResponse.redirect(url, { status: 301 });
  return NextResponse.next();
}

export const config = {
  // 跳过 Next 内部静态资源，只对页面/接口生效
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
