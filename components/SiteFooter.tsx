import Link from "next/link";

const SHOP = [
  { href: "/shop", label: "All pieces" },
  { href: "/shop/journals", label: "Journals" },
  { href: "/shop/inserts", label: "Inserts & refills" },
  { href: "/shop/decor", label: "Decor & stickers" },
  { href: "/shop/accessories", label: "Accessories" },
  { href: "/shop/mystery-box", label: "Mystery box" },
];

const HOUSE = [
  { href: "/brand", label: "Our story" },
  { href: "/lookbook", label: "Visual world" },
  { href: "/brand#materials", label: "Materials" },
  { href: "/#notes", label: "Studio notes" },
];

const CARE = [
  { href: "/legal#shipping", label: "Shipping & returns" },
  { href: "/legal#care", label: "Care guide" },
  { href: "/legal#faq", label: "FAQ" },
];

const LEGAL = [
  { href: "/legal#imprint", label: "Imprint" },
  { href: "/legal#privacy", label: "Privacy" },
  { href: "/legal#terms", label: "Terms" },
  { href: "/legal#cookies", label: "Cookies" },
];

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__lace" aria-hidden="true" />

      <div className="container">
        <div className="site-footer__main">
          <div>
            <p className="site-footer__brand">
              Lemon<em>lace</em>pen
            </p>
            <p className="site-footer__tag">
              Fabric-trimmed stationery and small daily objects, made in small
              batches for the writing ritual.
            </p>
            <a
              href="mailto:info@lemonlacepen.com"
              className="site-footer__contact"
            >
              info@lemonlacepen.com
            </a>
          </div>

          <div>
            <h4>Shop</h4>
            <ul>
              {SHOP.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>The house</h4>
            <ul>
              {HOUSE.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Client care</h4>
            <ul>
              {CARE.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Legal</h4>
            <ul>
              {LEGAL.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="site-footer__bottom">
          <span>© 2026 Lemonlacepen</span>
          <span>Prices in USD · Tax or import duties may apply based on destination</span>
          <span>Designed in our studio</span>
        </div>
      </div>
    </footer>
  );
}
