import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import ProductCard from "@/components/ProductCard";
import { CATEGORIES } from "@/lib/catalog";
import { listCatalog } from "@/lib/product-repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Journals, inserts, decor, accessories and sealed mystery boxes — small-batch stationery. Prices in USD.",
};

export default async function ShopPage() {
  const products = await listCatalog();
  const featured = products.filter((product) => product.featured);

  return (
    <>
      <section className="page-hero page-hero--pattern">
        <div className="page-hero__mask" aria-hidden="true" />
        <div className="container page-hero__grid">
          <div>
            <p className="eyebrow">The shop</p>
            <h1 className="h1" style={{ marginTop: 20 }}>
              Everything,
              <br />
              in five <em style={{ fontStyle: "italic", color: "var(--rose)" }}>parts</em>.
            </h1>
          </div>
          <p className="lede">
            Covers, pages, decoration, hardware — and one box where we choose for
            you. Released in small runs, one category at a time, priced in US
            dollars.
          </p>
        </div>
      </section>

      {/* 分类 */}
      <section className="section" style={{ paddingBottom: 0 }}>
        <div className="container">
          <div className="cat-grid">
            {CATEGORIES.map((category, index) => {
              const count = products.filter(
                (product) => product.category === category.slug
              ).length;
              return (
                <Reveal key={category.slug} delay={index * 60}>
                  <Link href={`/shop/${category.slug}`} className="cat-card">
                    <div className="cat-card__art">
                      <div className={`art grain ${category.art}`} />
                    </div>
                    <div className="cat-card__body">
                      <span className="num">0{index + 1}</span>
                      <h2 className="cat-card__name">{category.name}</h2>
                      <p className="cat-card__tagline">{category.tagline}</p>
                      <span className="cat-card__count">{count} pieces</span>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 全部商品 */}
      <section className="section">
        <div className="container">
          <Reveal>
            <div className="worlds__head">
              <div>
                <p className="eyebrow">All pieces</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  The first collection.
                </h2>
              </div>
              <p className="body-sm" style={{ maxWidth: "32ch" }}>
                Small runs and studio photography are added as each piece is
                packed. Prices are shown in USD.
              </p>
            </div>
          </Reveal>

          {products.length > 0 ? (
            <div className="product-grid">
              {products.map((product, index) => (
                <Reveal key={product.id} delay={(index % 3) * 70}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="lede">
              Products are being prepared. Please check back soon or join Studio
              Notes for the release.
            </p>
          )}
        </div>
      </section>

      {/* 精选 / 导流 */}
      {featured.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <Reveal>
              <div className="editor-note">
                <p className="eyebrow">Start here</p>
                <p className="editor-note__text">
                  If you are buying your first piece, start with a cover and one
                  insert set — the cover is what you touch every day, the insert is
                  what you replace.
                </p>
                <Link href="/shop/mystery-box" className="btn btn--rose">
                  Or let us choose — mystery box
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      )}
    </>
  );
}
