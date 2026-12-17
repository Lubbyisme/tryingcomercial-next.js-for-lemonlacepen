import { cookies } from "next/headers";

/** 后台登录令牌：由 ADMIN_PASSWORD 派生，不保存明文密码 */
export const ADMIN_COOKIE = "lmp_admin";

export async function adminToken(password: string) {
  const data = new TextEncoder().encode(`${password}:lemonlacepen-admin`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function isAdmin() {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;

  const store = await cookies();
  const value = store.get(ADMIN_COOKIE)?.value;
  if (!value) return false;

  return value === (await adminToken(expected));
}
