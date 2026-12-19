import Link from "next/link";
import { formatPrice } from "@/lib/catalog";
import {
  isSoldOut,
  priceLabel,
  primaryImage,
  type CatalogProduct,
} from "@/lib/product-types";

/** 商品卡：列表页、分类页与详情页“更多”区块共用 */
export default function ProductCard({ product }: { product: CatalogProduct }) {
  const image = primaryImage(product);
  const soldOut = isSoldOut(product);
  const badge = soldOut
    ? "Sold out"
    : product.status === "preorder"
      ? "Pre-order"
      : product.status === "upcoming"
        ? "Coming soon"
        : "";

  return (
    <Link href={`/shop/${product.category}/${product.slug}`} className="product">
      <div className="product__art">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="product__image" src={image} alt={product.images[0]?.alt || product.name} />
        ) : (
          <div className={`art grain ${product.art}`}>
            <span className="art__tag">{product.tag}</span>
          </div>
        )}
        {badge && <span className="badge">{badge}</span>}
      </div>
      <div className="product__row">
        <h3 className="product__name">
          {product.collection ? (
            <span className="product__collection">{product.collection}</span>
          ) : null}
          {product.name}
        </h3>
        <span className="product__price">
          {product.variants.length > 1 ? priceLabel(product) : formatPrice(product.price)}
        </span>
      </div>
    </Link>
  );
}
