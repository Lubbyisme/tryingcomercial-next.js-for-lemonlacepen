"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCart, type CartInput } from "@/components/cart/CartProvider";
import StickyBuyBar from "@/components/StickyBuyBar";
import { formatPrice } from "@/lib/catalog";
import {
  primaryImage,
  variantPrice,
  type CatalogProduct,
  type ProductVariant,
} from "@/lib/product-types";

function variantImage(product: CatalogProduct, variant?: ProductVariant | null) {
  if (!variant?.imageRef) return null;
  return (
    product.images.find(
      (image) => image.key === variant.imageRef || image.url === variant.imageRef
    )?.url ?? null
  );
}

export default function ProductDetail({
  product,
  categoryName,
  disclosure,
}: {
  product: CatalogProduct;
  categoryName: string;
  disclosure?: string;
}) {
  const activeVariants = useMemo(
    () => product.variants.filter((variant) => variant.active),
    [product.variants]
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(
    () => ({ ...(activeVariants[0]?.options ?? {}) })
  );
  const [imageOverride, setImageOverride] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const { add } = useCart();

  const optionGroups = useMemo(() => {
    const groups = new Map<string, Set<string>>();
    for (const variant of activeVariants) {
      for (const [name, value] of Object.entries(variant.options)) {
        if (!name || !value) continue;
        if (!groups.has(name)) groups.set(name, new Set());
        groups.get(name)!.add(value);
      }
    }
    return [...groups.entries()].map(([name, values]) => ({
      name,
      values: [...values],
    }));
  }, [activeVariants]);

  const selectedVariant =
    activeVariants.find((variant) =>
      Object.entries(selectedOptions).every(
        ([name, value]) => variant.options[name] === value
      )
    ) ?? activeVariants[0] ?? null;

  const unitPrice = selectedVariant
    ? variantPrice(product, selectedVariant)
    : product.price;
  const compareAt =
    selectedVariant?.compareAtPrice ?? product.compareAtPrice ?? null;
  const stock = selectedVariant?.stock ?? null;
  const stockKnown = Boolean(stock);
  const available = stock?.available;
  const isUpcoming = product.status === "upcoming";
  const isPreorder = product.status === "preorder";
  const soldOut =
    product.status === "active" && stockKnown && (available ?? 0) <= 0;
  const lowStock =
    product.status === "active" &&
    stockKnown &&
    (available ?? 0) > 0 &&
    (available ?? 0) <= (stock?.lowStockAt ?? 3);

  const externalUrl = selectedVariant?.checkoutUrl || product.checkoutUrl || "";
  const selectedImage =
    imageOverride ||
    variantImage(product, selectedVariant) ||
    primaryImage(product, selectedVariant);

  const cartItem: CartInput = {
    sku: selectedVariant?.sku ?? `${product.category}/${product.slug}`,
    slug: product.slug,
    category: product.category,
    name: product.name,
    price: unitPrice,
    art: product.art,
    variantLabel:
      selectedVariant?.label && selectedVariant.label !== "Standard"
        ? selectedVariant.label
        : undefined,
    image: selectedImage,
  };

  function chooseOption(name: string, value: string) {
    setImageOverride(null);
    setSelectedOptions((prev) => ({ ...prev, [name]: value }));
    setAdded(false);
  }

  function addToBag() {
    if (!selectedVariant || soldOut || isUpcoming) return;
    add(cartItem, 1);
    setAdded(true);
  }

  const buttonLabel = isUpcoming
    ? "Coming soon"
    : soldOut
      ? "Sold out"
      : isPreorder
        ? "Pre-order"
        : added
          ? "Added — view bag"
          : "Add to bag";

  const shouldShowPriceRange = activeVariants.length > 1;
  const priceLabel = formatPrice(unitPrice);

  return (
    <>
      <section className="section" style={{ paddingTop: "clamp(16px, 2vw, 28px)" }}>
        <div className="container pdp">
          <div className="pdp__gallery">
            {selectedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="pdp__hero-image"
                src={selectedImage}
                alt={
                  product.images.find((image) => image.url === selectedImage)?.alt ||
                  product.name
                }
              />
            ) : (
              <div className={`art grain ${product.art}`}>
                <span className="art__tag">{product.tag}</span>
              </div>
            )}

            {product.images.length > 1 && (
              <div className="pdp__thumbs">
                {product.images.map((image, index) => (
                  <button
                    type="button"
                    key={`${image.url}-${index}`}
                    className={`pdp__thumb ${selectedImage === image.url ? "is-active" : ""}`}
                    onClick={() => setImageOverride(image.url)}
                    aria-label={`查看图片 ${index + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image.url} alt={image.alt || `${product.name} ${index + 1}`} />
                  </button>
                ))}
              </div>
            )}
            <p className="pdp__caption">
              {product.images.length > 0
                ? "Studio product photography."
                : "Studio study · final photography in production."}
            </p>
          </div>

          <div className="pdp__info">
            <p className="eyebrow">
              {product.collection ? (
                <span className="pdp__collection">{product.collection}</span>
              ) : (
                categoryName
              )}
            </p>
            <h1 className="pdp__name">{product.name}</h1>

            <div className="pdp__meta">
              <span className="pdp__price">
                {shouldShowPriceRange && !selectedVariant
                  ? formatPrice(product.price)
                  : priceLabel}
                {compareAt && compareAt > unitPrice && (
                  <s className="pdp__compare-price" style={{ marginLeft: 10, opacity: 0.58 }}>
                    {formatPrice(compareAt)}
                  </s>
                )}
              </span>
              <span className="pdp__status">
                {soldOut
                  ? "Sold out"
                  : isPreorder
                    ? "Pre-order"
                    : isUpcoming
                      ? "Coming soon"
                      : lowStock
                        ? `Only ${available} left`
                        : "In stock"}
              </span>
            </div>

            <p className="pdp__summary">{product.summary}</p>

            {optionGroups.length > 0 && (
              <div className="variant-picker">
                {optionGroups.map((group) => (
                  <div className="variant-group" key={group.name}>
                    <span>{group.name}</span>
                    <div className="variant-options">
                      {group.values.map((value) => {
                        const isSelected = selectedOptions[group.name] === value;
                        const possible = activeVariants.some((variant) => {
                          if (variant.options[group.name] !== value) return false;
                          return Object.entries(selectedOptions)
                            .filter(([name]) => name !== group.name)
                            .every(([name, selected]) => variant.options[name] === selected);
                        });
                        const variantForValue = activeVariants.find(
                          (variant) => variant.options[group.name] === value
                        );
                        const unavailable =
                          product.status === "active" &&
                          possible &&
                          variantForValue?.stock &&
                          (variantForValue.stock.available ?? 0) <= 0;
                        return (
                          <button
                            type="button"
                            key={value}
                            className={`variant-option ${isSelected ? "is-selected" : ""}`}
                            disabled={!possible || Boolean(unavailable)}
                            onClick={() => chooseOption(group.name, value)}
                            aria-pressed={isSelected}
                          >
                            {value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pdp__actions">
              {externalUrl && !soldOut && !isUpcoming ? (
                <a
                  href={`${externalUrl}${externalUrl.includes("?") ? "&" : "?"}sku=${encodeURIComponent(cartItem.sku)}`}
                  className="btn btn--solid"
                  rel="noopener noreferrer"
                >
                  Buy now — {priceLabel}
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn--solid"
                  disabled={soldOut || isUpcoming || !selectedVariant}
                  style={
                    soldOut || isUpcoming
                      ? { opacity: 0.45, cursor: "not-allowed" }
                      : undefined
                  }
                  onClick={addToBag}
                >
                  {buttonLabel}
                </button>
              )}
              <Link href="/legal#shipping" className="link-underline">
                Care, shipping & returns
              </Link>
            </div>

            {lowStock && !soldOut && (
              <p className="pdp__note" role="status">
                Only {available} left — small-batch stock.
              </p>
            )}
            {soldOut && (
              <p className="pdp__note" role="status">
                This SKU is currently sold out. Add your email at the bottom for
                restock notes.
              </p>
            )}
            {isPreorder && product.preorderDate && (
              <p className="pdp__note">
                Pre-order now. Expected dispatch or arrival date:{" "}
                {product.preorderDate}. Orders are charged when placed; if the
                date changes, we will notify you.
              </p>
            )}
            {!externalUrl && !soldOut && !isUpcoming && (
              <p className="pdp__note">
                Secure checkout with PayPal. U.S. sales tax and shipping are
                calculated from your address before payment.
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
                  <th scope="row">SKU</th>
                  <td>{cartItem.sku}</td>
                </tr>
                <tr>
                  <th scope="row">Currency</th>
                  <td>USD</td>
                </tr>
              </tbody>
            </table>

            <div className="pdp__compliance">
              <h2>Materials, origin & safety</h2>
              {product.materials && (
                <div className="pdp__compliance-row">
                  <th scope="row">Materials</th>
                  <td>{product.materials}</td>
                </div>
              )}
              {product.countryOfOrigin && (
                <div className="pdp__compliance-row">
                  <th scope="row">Country of origin</th>
                  <td>{product.countryOfOrigin}</td>
                </div>
              )}
              {product.handlingTime && (
                <div className="pdp__compliance-row">
                  <th scope="row">Handling time</th>
                  <td>{product.handlingTime}</td>
                </div>
              )}
              {product.finalSale && (
                <div className="pdp__compliance-row">
                  <th scope="row">Returns</th>
                  <td>Final sale / non-returnable once opened or used, except defective or incorrect items.</td>
                </div>
              )}
              {product.warning && (
                <p className="pdp__warning">
                  <strong>Warning:</strong> {product.warning}
                </p>
              )}
            </div>

            {disclosure && (
              <div className="disclosure">
                <h2 className="disclosure__title">What is inside a box</h2>
                <p>{disclosure}</p>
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

      <StickyBuyBar
        item={cartItem}
        priceLabel={priceLabel}
        checkoutUrl={externalUrl || undefined}
        disabled={soldOut || isUpcoming || !selectedVariant}
        buttonLabel={buttonLabel}
      />
    </>
  );
}
