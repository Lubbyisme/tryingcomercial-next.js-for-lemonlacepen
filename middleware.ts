import { NextResponse, type NextRequest } from "next/server";

/**
 * 统一域名：http → https，且 www 子域 301 到裸域，避免 SEO 重复内容。
 * 例如 http://www.lemonlacepen.com/shop → https://lemonlacepen.com/shop
 * 本地开发（localhost）不处理。
 * 注意：Cloudflare 边缘缓存可能跳过 Worker，生产环境仍建议在控制台开启
 * "Always Use HTTPS" 和一条 www→apex 重定向规则作为双保险。
 *
 * 缓存：HTML 只缓存 60 秒（stale-while-revalidate 5 分钟），
 * 避免价格/库存更新后长期显示旧内容；静态资源仍由 Next 长期缓存。
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);

function isLocalHostname(hostname: string) {
  if (LOCAL_HOSTS.has(hostname)) return true;
  // 局域网手机预览（192.168.x.x / 10.x.x.x / 172.16-31.x.x）不做 HTTPS 跳转。
  return (
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

const HTML_CACHE = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";

function isAsset(pathname: string) {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/textures/") ||
    pathname.startsWith("/api/") ||
    /\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|woff2?|txt|xml)$/i.test(pathname)
  );
}

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const isLocal = isLocalHostname(url.hostname);

  if (!isLocal) {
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
  }

  const response = NextResponse.next();
  const pathname = url.pathname;

  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) {
    response.headers.set("Cache-Control", "no-store, private");
  } else if (!isAsset(pathname)) {
    response.headers.set("Cache-Control", HTML_CACHE);
  }
  return response;
}

export const config = {
  // 跳过 Next 内部静态资源，只对页面/接口生效
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
