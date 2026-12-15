import { NextResponse, type NextRequest } from "next/server";

/**
 * 把 www 子域 301 重定向到裸域，避免 SEO 重复内容。
 * 例如 https://www.lemonlacepen.com/shop → https://lemonlacepen.com/shop
 * 本地开发（localhost）和 workers.dev 预览域不会命中，不受影响。
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  if (url.hostname.startsWith("www.")) {
    url.hostname = url.hostname.slice(4);
    return NextResponse.redirect(url, { status: 301 });
  }
  return NextResponse.next();
}

export const config = {
  // 跳过 Next 内部静态资源，只对页面/接口生效
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
