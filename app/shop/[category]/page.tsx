import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import ProductCard from "@/components/ProductCard";
import {
  CATEGORIES,
  categoryBySlug,
  getMysteryCategorySpec,
  getMysteryDisclosure,
} from "@/lib/catalog";
import { listCatalog } from "@/lib/product-repository";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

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
  const items = await listCatalog({ category });
  const specItems =
    data.slug === "mystery-box"
      ? [...getMysteryCategorySpec(items), ...(data.spec ?? [])]
      : data.spec;
  const disclosureItems =
    data.slug === "mystery-box"
      ? items.flatMap((product) => {
          const disclosure = getMysteryDisclosure(product);
          return disclosure ? [{ product, disclosure }] : [];
        })
      : [];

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
              {specItems && specItems.length > 0 && (
                <ul className="mini-specs">
                  {specItems.map((item) => (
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
                <Reveal key={product.id} delay={(i % 3) * 70}>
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

          {disclosureItems.map(({ product, disclosure }) => (
            <Reveal key={product.id}>
              <div className="disclosure">
                <h2 className="disclosure__title">
                  What is inside: {product.name}
                </h2>
                <p>{disclosure}</p>
              </div>
            </Reveal>
          ))}

          <Reveal>
            <div className="cat-foot">
              <p className="body-sm" style={{ maxWidth: "40ch" }}>
                Shipping rates, delivery windows, returns and sales tax are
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
