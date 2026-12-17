import type { MetadataRoute } from "next";
import { CATEGORIES, PRODUCTS } from "@/lib/catalog";

const BASE = "https://lemonlacepen.com";

/** 站点地图：让搜索引擎发现全部页面，商品增删会自动同步 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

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

  const productPages: MetadataRoute.Sitemap = PRODUCTS.map((product) => ({
    url: `${BASE}/shop/${product.category}/${product.slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...staticPages, ...categoryPages, ...productPages];
}
