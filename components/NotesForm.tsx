"use client";

import { useState, type FormEvent } from "react";

/** 订阅表单：邮箱写入 Cloudflare D1，用来验证需求 */
export default function NotesForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!value) return;

    setState("sending");
    setMessage("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          source: window.location.pathname,
        }),
      });

      if (response.ok) {
        setState("done");
        setEmail("");
        return;
      }

      if (response.status === 503) {
        setMessage(
          "The list opens shortly. Write to info@lemonlacepen.com and we will add you by hand."
        );
      } else {
        setMessage("Please check the address and try again.");
      }
      setState("error");
    } catch {
      setMessage("Network error. Please try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p className="notes__done" role="status">
        You are on the list. The first note arrives before the first stitch.
      </p>
    );
  }

  return (
    <form className="notes__form" onSubmit={onSubmit}>
      <label
        htmlFor="notes-email"
        className="eyebrow eyebrow--plain"
        style={{ display: "none" }}
      >
        Email address
      </label>
      <input
        id="notes-email"
        className="field"
        type="email"
        name="email"
        required
        placeholder="your@email.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <button type="submit" className="btn btn--solid" disabled={state === "sending"}>
        {state === "sending" ? "Joining…" : "Join"}
      </button>
      {message && (
        <p className="notes__message" role="alert">
          {message}
        </p>
      )}
    </form>
  );
}
