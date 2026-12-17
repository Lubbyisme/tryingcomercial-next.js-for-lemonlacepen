import type { MetadataRoute } from "next";

/** 允许搜索引擎抓取内容页，屏蔽结账流程与接口 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/checkout", "/checkout/", "/api/", "/admin", "/admin/"],
      },
    ],
    sitemap: "https://lemonlacepen.com/sitemap.xml",
    host: "https://lemonlacepen.com",
  };
}
