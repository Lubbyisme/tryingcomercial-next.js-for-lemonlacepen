/**
 * 营销开关（节日 / 大促期间只改这一个文件）
 *
 * 用法：把 enabled 改成 true，写好 announcement，选一个 theme，保存即可。
 * 改完执行 `npm run build` 与 `npm run start` 生效。
 */

export type ThemeName = "none" | "valentine" | "spring" | "blackfriday" | "holiday";

export type Campaign = {
  /** 总开关：false 时公告条不显示、主题不生效 */
  enabled: boolean;
  /** 公告条文字，建议 6–12 个词，例如 "Valentine's edit — free shipping over €80" */
  announcement: string;
  /** 公告条点击跳转地址，内部路径如 /shop/journals，或外部链接 */
  href: string;
  /** 主题预设，会轻微调整全站粉色基调 */
  theme: ThemeName;
};

export const CAMPAIGN: Campaign = {
  enabled: false,
  announcement: "",
  href: "/shop",
  theme: "none",
};

/* ---------------------------------------------------------------------------
   四个现成的主题预设（改 theme 字段即可切换）
   valentine     情人节：粉调加深，玫瑰红更艳
   spring        春季：米金调，适合 3–5 月的上新
   blackfriday   黑五：降饱和，粉调转灰，避免甜腻
   holiday       圣诞：酒红调，配深紫页脚更稳
   --------------------------------------------------------------------------- */

/** 参考写法：情人节活动
 * export const CAMPAIGN: Campaign = {
 *   enabled: true,
 *   announcement: "Valentine's edit — free shipping over €80",
 *   href: "/shop/decor",
 *   theme: "valentine",
 * };
 */
