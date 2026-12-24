import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Reveal from "@/components/Reveal";
import ProductCard from "@/components/ProductCard";
import ProductDetail from "@/components/product/ProductDetail";
import { categoryBySlug, getMysteryDisclosure } from "@/lib/catalog";
import {
  getProductByPath,
  listCatalog,
} from "@/lib/product-repository";
import {
  priceBounds,
  variantPrice,
  type CatalogProduct,
} from "@/lib/product-types";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://lemonlacepen.com";

type Props = { params: Promise<{ category: string; slug: string }> };

function availability(product: CatalogProduct, available?: number) {
  if (product.status === "preorder") return "https://schema.org/PreOrder";
  if (product.status === "upcoming") return "https://schema.org/OutOfStock";
  if (typeof available === "number" && available <= 0) {
    return "https://schema.org/OutOfStock";
  }
  return "https://schema.org/InStock";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const match = await getProductByPath(category, slug);
  const product = match?.product;
  return {
    title: product?.seoTitle || product?.name || "Shop",
    description: product?.seoDescription || product?.summary,
    alternates: {
      canonical: `${SITE_URL}/shop/${product?.category ?? category}/${product?.slug ?? slug}`,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { category, slug } = await params;
  const match = await getProductByPath(category, slug);
  if (!match) {
    const parent = categoryBySlug(category);
    if (!parent) notFound();
    notFound();
  }

  if (match.redirectedFrom) {
    permanentRedirect(`/shop/${match.product.category}/${match.product.slug}`);
  }

  const product = match.product;
  const parent = categoryBySlug(product.category);
  if (!parent) notFound();

  const categoryProducts = await listCatalog({ category: product.category });
  const related = categoryProducts
    .filter((item) => item.id !== product.id)
    .slice(0, 3);

  const bounds = priceBounds(product);
  const disclosure = getMysteryDisclosure(product);
  const activeVariants = product.variants.filter((variant) => variant.active);
  const images = product.images.map((image) =>
    image.url.startsWith("http") ? image.url : `${SITE_URL}${image.url}`
  );

  const offers =
    activeVariants.length > 1
      ? {
          "@type": "AggregateOffer",
          priceCurrency: "USD",
          lowPrice: bounds.min.toFixed(2),
          highPrice: bounds.max.toFixed(2),
          offerCount: activeVariants.length,
          availability: availability(
            product,
            activeVariants.every((variant) => (variant.stock?.available ?? 1) <= 0)
              ? 0
              : 1
          ),
          offers: activeVariants.map((variant) => ({
            "@type": "Offer",
            sku: variant.sku,
            price: variantPrice(product, variant).toFixed(2),
            priceCurrency: "USD",
            availability: availability(product, variant.stock?.available),
            url: `${SITE_URL}/shop/${product.category}/${product.slug}`,
          })),
        }
      : {
          "@type": "Offer",
          sku: activeVariants[0]?.sku ?? `${product.category}/${product.slug}`,
          url: `${SITE_URL}/shop/${product.category}/${product.slug}`,
          price: product.price.toFixed(2),
          priceCurrency: "USD",
          availability: availability(
            product,
            activeVariants[0]?.stock?.available
          ),
          seller: { "@type": "Organization", name: "Lemonlacepen" },
        };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            description: product.summary,
            image: images.length ? images : undefined,
            sku: activeVariants[0]?.sku ?? `${product.category}/${product.slug}`,
            category: parent.name,
            brand: { "@type": "Brand", name: "Lemonlacepen" },
            material: product.materials || undefined,
            countryOfOrigin: product.countryOfOrigin || undefined,
            offers,
          }),
        }}
      />

      <div className="container" style={{ paddingTop: "clamp(24px, 3vw, 40px)" }}>
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/shop">Shop</Link>
          <span>/</span>
          <Link href={`/shop/${parent.slug}`}>{parent.name}</Link>
          <span>/</span>
          <span>{product.name}</span>
        </nav>
      </div>

      <ProductDetail
        product={product}
        categoryName={parent.name}
        disclosure={disclosure ?? undefined}
      />

      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <Reveal>
              <p className="eyebrow">More from {parent.name}</p>
            </Reveal>
            <div className="product-grid" style={{ marginTop: 28 }}>
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
