"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "llp-cookie-choice";

/** 极简合规提示：仅必要 Cookie 默认开启，分析类需明示同意 */
export default function CookieNote() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(KEY)) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const choose = (value: "essential" | "all") => {
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      /* 隐私模式下忽略写入失败 */
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside className="cookie" role="region" aria-label="Cookie notice">
      <p>
        We use essential cookies to keep the site working. Analytics stay off
        until you say yes. Details in our{" "}
        <Link href="/legal#cookies" style={{ textDecoration: "underline" }}>
          cookie notice
        </Link>
        .
      </p>
      <div className="cookie__actions">
        <button
          type="button"
          className="cookie__btn"
          onClick={() => choose("essential")}
        >
          Essential only
        </button>
        <button
          type="button"
          className="cookie__btn cookie__btn--primary"
          onClick={() => choose("all")}
        >
          Accept all
        </button>
      </div>
    </aside>
  );
}
