import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/catalog";
import { listCatalog } from "@/lib/product-repository";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://lemonlacepen.com";

export const dynamic = "force-dynamic";

/** 站点地图：读取后台可见商品；数据库不可用时回退静态目录 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const products = await listCatalog();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/shop`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/lookbook`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/brand`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/legal`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((category) => ({
    url: `${BASE}/shop/${category.slug}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${BASE}/shop/${product.category}/${product.slug}`,
    lastModified: product.updatedAt ? new Date(product.updatedAt + "Z") : lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...staticPages, ...categoryPages, ...productPages];
}
