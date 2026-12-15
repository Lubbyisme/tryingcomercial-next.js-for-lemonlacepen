"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import CartButton from "@/components/cart/CartButton";

const NAV = [
  { href: "/shop", label: "Shop" },
  { href: "/shop/mystery-box", label: "Mystery Box" },
  { href: "/brand", label: "The House" },
  { href: "/#notes", label: "Studio Notes" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="site-header" data-scrolled={scrolled}>
        <div className="container site-header__inner">
          <Link href="/" className="wordmark" aria-label="Lemonlacepen — home">
            Lemon<em>lace</em>pen
          </Link>

          <nav className="site-nav" aria-label="Primary">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                data-active={
                  item.href === "/shop"
                    ? pathname.startsWith("/shop") || pathname === "/shop"
                    : pathname === item.href
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="site-header__meta">
            <span className="site-header__locale">EN · EUR</span>
            <Link href="/#notes" className="btn btn--sm">
              First access
            </Link>
            <CartButton />
            <button
              type="button"
              className="burger"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className="mobile-menu" data-open={open} aria-hidden={!open}>
        <div className="mobile-menu__head">
          <span className="wordmark">
            Lemon<em>lace</em>pen
          </span>
          <button
            type="button"
            className="mobile-menu__close"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            ×
          </button>
        </div>
        <nav className="mobile-menu__links" aria-label="Mobile">
          <Link href="/">Home</Link>
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link href="/lookbook">Visual World</Link>
        </nav>
        <div className="mobile-menu__foot">EN · EUR — First collection in preparation</div>
      </div>
    </>
  );
}
