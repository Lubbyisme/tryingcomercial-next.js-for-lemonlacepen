"use client";

import { useState, type FormEvent } from "react";

/** 订阅表单：当前为前端演示状态，接入邮件服务时替换 onSubmit 即可 */
export default function NotesForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;
    setDone(true);
    setEmail("");
  };

  if (done) {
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
      <button type="submit" className="btn btn--solid">
        Join
      </button>
    </form>
  );
}
