import Link from "next/link";

type Props = {
  name: string;
  price: string;
  checkoutUrl?: string;
};

/** 移动端吸底购买条：只在 ≤760px 显示，桌面端完全隐藏 */
export default function StickyBuyBar({ name, price, checkoutUrl }: Props) {
  return (
    <>
      <div className="sticky-buy-spacer" aria-hidden="true" />
      <div className="sticky-buy">
        <div>
          <span className="sticky-buy__name">{name}</span>
          <span className="sticky-buy__price">{price}</span>
        </div>
        {checkoutUrl ? (
          <a
            href={checkoutUrl}
            className="btn btn--solid btn--sm"
            rel="noopener noreferrer"
          >
            Buy now
          </a>
        ) : (
          <Link href="/#notes" className="btn btn--solid btn--sm">
            First access
          </Link>
        )}
      </div>
    </>
  );
}
