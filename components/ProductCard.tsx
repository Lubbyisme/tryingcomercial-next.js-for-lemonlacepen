import Link from "next/link";
import { formatPrice, STATUS_LABEL, type Product } from "@/lib/catalog";

/** 商品卡：列表页与详情页的“更多”区块共用 */
export default function ProductCard({ product }: { product: Product }) {
  return (
    <Link href={`/shop/${product.category}/${product.slug}`} className="product">
      <div className="product__art">
        <div className={`art grain ${product.art}`}>
          <span className="art__tag">{product.tag}</span>
        </div>
        <span className="badge">{STATUS_LABEL[product.status]}</span>
      </div>
      <div className="product__row">
        <h3 className="product__name">{product.name}</h3>
        <span className="product__price">{formatPrice(product.price)}</span>
      </div>
    </Link>
  );
}
