import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import ProductCard from "@/components/ProductCard";
import { CATEGORIES, categoryBySlug, productsByCategory } from "@/lib/catalog";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const data = categoryBySlug(category);
  return {
    title: data?.name ?? "Shop",
    description: data?.description,
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const data = categoryBySlug(category);
  if (!data) notFound();

  const index = CATEGORIES.indexOf(data);
  const items = productsByCategory(category);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/shop">Shop</Link>
            <span>/</span>
            <span>{data.name}</span>
          </nav>

          <div className="page-hero__grid">
            <div>
              <p className="eyebrow">Category 0{index + 1}</p>
              <h1 className="h1" style={{ marginTop: 20 }}>
                {data.name}
              </h1>
              <p className="cat-tagline">{data.tagline}</p>
            </div>
            <div>
              <p className="lede">{data.description}</p>
              {data.spec && (
                <ul className="mini-specs">
                  {data.spec.map((item) => (
                    <li key={item.label}>
                      <span>{item.label}</span>
                      <span>{item.value}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <div className="cat-strip">
          {CATEGORIES.map((item) => (
            <Link
              key={item.slug}
              href={`/shop/${item.slug}`}
              className="chip"
              data-active={item.slug === data.slug}
            >
              {item.name}
            </Link>
          ))}
        </div>
      </div>

      <section className="section" style={{ paddingTop: "clamp(36px, 4vw, 56px)" }}>
        <div className="container">
          {items.length > 0 ? (
            <div className="product-grid">
              {items.map((product, i) => (
                <Reveal key={product.slug} delay={(i % 3) * 70}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="lede">
              This category is still being packed. Join Studio Notes and we will
              tell you when the first run lands.
            </p>
          )}

          {data.disclosure && (
            <Reveal>
              <div className="disclosure">
                <h2 className="disclosure__title">What is inside a box</h2>
                <p>{data.disclosure}</p>
              </div>
            </Reveal>
          )}

          <Reveal>
            <div className="cat-foot">
              <p className="body-sm" style={{ maxWidth: "40ch" }}>
                Prices include VAT. Shipping rates and delivery windows are
                published on the{" "}
                <Link href="/legal#shipping" style={{ textDecoration: "underline" }}>
                  client care page
                </Link>
                .
              </p>
              <Link href="/#notes" className="btn btn--solid">
                Join Studio Notes
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
