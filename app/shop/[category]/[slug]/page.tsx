import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import ProductCard from "@/components/ProductCard";
import StickyBuyBar from "@/components/StickyBuyBar";
import AddToBag from "@/components/cart/AddToBag";
import {
  PRODUCTS,
  STATUS_LABEL,
  categoryBySlug,
  formatPrice,
  productBySlug,
  productsByCategory,
} from "@/lib/catalog";

type Props = { params: Promise<{ category: string; slug: string }> };

/**
 * 商品详情按请求渲染，确保价格、库存等改动立即生效。
 * 页面很轻（数据全部来自本地 catalog），边缘 60 秒缓存由 middleware 控制。
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const product = productBySlug(category, slug);
  return {
    title: product?.name ?? "Shop",
    description: product?.summary,
  };
}

export default async function ProductPage({ params }: Props) {
  const { category, slug } = await params;
  const product = productBySlug(category, slug);
  const parent = categoryBySlug(category);
  if (!product || !parent) notFound();

  const related = productsByCategory(category)
    .filter((item) => item.slug !== product.slug)
    .slice(0, 3);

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
            sku: `${product.category}/${product.slug}`,
            category: parent.name,
            brand: { "@type": "Brand", name: "Lemonlacepen" },
            offers: {
              "@type": "Offer",
              url: `https://lemonlacepen.com/shop/${product.category}/${product.slug}`,
              price: product.price,
              priceCurrency: "USD",
              availability: "https://schema.org/PreOrder",
              seller: { "@type": "Organization", name: "Lemonlacepen" },
            },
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

      <section className="section" style={{ paddingTop: "clamp(16px, 2vw, 28px)" }}>
        <div className="container pdp">
          <div className="pdp__gallery">
            <div className={`art grain ${product.art}`}>
              <span className="art__tag">{product.tag}</span>
            </div>
            <p className="pdp__caption">
              Studio study · final photography in production
            </p>
          </div>

          <div className="pdp__info">
            <p className="eyebrow">{parent.name}</p>
            <h1 className="pdp__name">{product.name}</h1>
            <div className="pdp__meta">
              <span className="pdp__price">
                {formatPrice(product.price)}
              </span>
              <span className="pdp__status">{STATUS_LABEL[product.status]}</span>
            </div>
            <p className="pdp__summary">{product.summary}</p>

            <div className="pdp__actions">
              {product.checkoutUrl ? (
                <a
                  href={product.checkoutUrl}
                  className="btn btn--solid"
                  rel="noopener noreferrer"
                >
                  Buy now — {formatPrice(product.price)}
                </a>
              ) : (
                <AddToBag
                  item={{
                    slug: product.slug,
                    category: product.category,
                    name: product.name,
                    price: product.price,
                    art: product.art,
                  }}
                />
              )}
              <Link href="/legal#care" className="link-underline">
                Care & delivery
              </Link>
            </div>

            {product.checkoutUrl ? (
              <p className="pdp__note">
                Secure checkout · you will be redirected to our payment provider.
                Sales tax is calculated at checkout.
              </p>
            ) : (
              <p className="pdp__note">
                Checkout opens with the first run. Members of Studio Notes get a
                48-hour window before public release.
              </p>
            )}

            <table className="specs">
              <tbody>
                {product.specs.map((spec) => (
                  <tr key={spec.label}>
                    <th scope="row">{spec.label}</th>
                    <td>{spec.value}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">Price</th>
                  <td>USD</td>
                </tr>
              </tbody>
            </table>

            {parent.disclosure && (
              <div className="disclosure">
                <h2 className="disclosure__title">What is inside a box</h2>
                <p>{parent.disclosure}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="pdp__detail">
            {product.detail.map((paragraph) => (
              <p key={paragraph.slice(0, 20)}>{paragraph}</p>
            ))}
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <Reveal>
              <p className="eyebrow">More from {parent.name}</p>
            </Reveal>
            <div className="product-grid" style={{ marginTop: 28 }}>
              {related.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      <StickyBuyBar
        item={{
          slug: product.slug,
          category: product.category,
          name: product.name,
          price: product.price,
          art: product.art,
        }}
        priceLabel={formatPrice(product.price)}
        checkoutUrl={product.checkoutUrl}
      />
    </>
  );
}
