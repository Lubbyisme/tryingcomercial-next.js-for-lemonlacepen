# Lemonlacepen — 品牌官网操作手册

面向品牌运营的日常操作说明。不需要懂编程，按本文件改内容即可；涉及结构的改动再找开发。

技术栈：Next.js 15（App Router）+ TypeScript + 纯 CSS（无 UI 框架、无位图素材，视觉全部由 CSS 生成）。

---

## 1. 本地预览

```bash
npm install      # 首次
npm run dev      # 开发模式，改文件自动刷新 → http://localhost:3000
npm run build    # 生产构建（改完要发布前先跑通）
npm run start    # 生产预览，默认 http://localhost:3000
```

手机预览：电脑上执行 `npm run start -- --hostname 0.0.0.0`，手机连同一 Wi-Fi 访问 `http://<电脑局域网IP>:3000`。

---

## 2. 你只需要认识这几个文件

| 我想改… | 打开这个文件 |
| --- | --- |
| 商品、价格、规格、上下架 | `lib/catalog.ts` |
| 运费、免邮门槛、结账可选国家 | `lib/shop.ts` |
| 节日活动、顶部公告条 | `lib/campaign.ts` |
| 全站配色 | `app/globals.css` 顶部 `:root` 变量 |
| 首页各区块文案 | `app/page.tsx` |
| 品牌故事页 | `app/brand/page.tsx` |
| 视觉世界页 | `app/lookbook/page.tsx` |
| 法务、退换货、Care guide | `app/legal/page.tsx` |
| 页头导航 / 页脚链接 | `components/SiteHeader.tsx`、`components/SiteFooter.tsx` |

---

## 3. 上架商品（最常用）

打开 `lib/catalog.ts`，在 `PRODUCTS` 数组里加一段。文件末尾有可直接复制的模板。

```ts
{
  slug: "lace-a5-cover",            // 网址结尾，英文小写 + 连字符，同分类内不能重复
  category: "journals",             // 必须是五个分类之一
  name: "Lace A5 Cover",            // 商品名（建议英文，波兰语版另建）
  price: 45,                        // 欧元整数，含 VAT，只写数字
  art: "art--eyelet",               // 占位视觉，见下方清单
  tag: "Cotton eyelet · A5",        // 图片左下角小标签
  summary: "一句话卖点，出现在列表页与分享卡",
  detail: ["第一段：材质与结构", "第二段：使用场景"],
  specs: [{ label: "Size", value: "A5 — 148 × 210 mm" }],
  status: "preorder",               // preorder（可预订）| upcoming（未上市）
  featured: true,                   // 可选：进首页精选
  checkoutUrl: "",                  // 可选：单个商品的支付链接
}
```

**五个固定分类**（`category` 只能填这些）：

| 分类 slug | 前台名称 |
| --- | --- |
| `journals` | Journals（手账本） |
| `inserts` | Inserts & Refills（内页） |
| `decor` | Decor & Stickers（装饰） |
| `accessories` | Accessories（配件） |
| `mystery-box` | Mystery Box（盲盒） |

要新增分类需要改代码，联系开发。

**可用视觉 `art`**（全部由 CSS 生成，替换真图前先用它们）：

`art--pleat` 缎面褶皱 · `art--eyelet` 打孔蕾丝 · `art--ribbon` 缎带柠檬 · `art--paper` 米色内页 · `art--grid` 网格内页 · `art--stickers` 贴纸散布 · `art--pouch` 绗缝布面 · `art--box` 深紫礼盒 · `art--lemon` 马卡龙色 · `art--dusk` 暮色渐变

**下架**：把 `status` 改成 `"upcoming"`（保留页面），或直接删掉整段（网址会变 404）。

---

## 4. 价格、运费

- 价格只写数字，单位固定欧元；页面会自动加 `€`
- 免邮门槛与固定运费在 `lib/shop.ts`：

```ts
export const FREE_SHIPPING_THRESHOLD = 120;  // 满 120 欧免邮
export const SHIPPING_FLAT = 9;              // 否则收 9 欧
```

改成波兰站时，这里换成 `199` / `15` 之类即可（币种切换需另做）。

---

## 5. 收款

### 方案 A：单个商品的支付链接（最快）

1. 在 PayPal 后台建一个 Buy Now 按钮（或 Airwallex / Stripe 的支付链接）
2. 把链接填进该商品的 `checkoutUrl`
3. 商品页按钮自动变成 `Buy now — €48`，手机吸底条同步

一次只能买一件，适合先跑通链路。

### 方案 B：购物车 + PayPal 结账（已内置，需配置）

购物袋、结账页、订单创建与回调都已写好，只需填环境变量。在项目根目录新建 `.env.local`：

```
PAYPAL_CLIENT_ID=你的Client ID
PAYPAL_SECRET=你的Secret
PAYPAL_ENV=sandbox        # 上线后改成 live
NEXT_PUBLIC_SITE_URL=https://lemonlacepen.com
```

下单流程：商品页加购 → 购物袋抽屉 → Checkout 填地址 → 跳 PayPal 付款 → 回跳到 `/checkout/success` 自动确认。
**价格由服务器按 `catalog.ts` 重新计算**，前端改价不会生效。
未配置环境变量时，结账页会明确提示"支付未接通"，不会假装成功。

> 波兰市场注意：PayPal 在波兰不是首选，BLIK + Przelewy24 才是主流。接之前先确认收单方支持 PLN 与非欧盟主体。

---

## 6. 节日营销

只改 `lib/campaign.ts`：

```ts
export const CAMPAIGN: Campaign = {
  enabled: true,                                   // 总开关
  announcement: "Walentynki — darmowa dostawa od 199 zł",
  href: "/shop/decor",                             // 公告条点击去哪
  theme: "valentine",                              // 主题
};
```

| theme | 效果 | 适用 |
| --- | --- | --- |
| `none` | 默认粉调 | 日常 |
| `valentine` | 粉调加深、公告条转酒红 | 2 月情人节、3 月 8 日妇女节 |
| `spring` | 米金调 | 3–5 月上新、开学季 |
| `blackfriday` | 降饱和 | 11 月底黑五 |
| `holiday` | 酒红调 | 12 月圣诞、12 月 6 日 Mikołajki |

活动结束后把 `enabled` 改回 `false`，公告条立刻消失。

**合规提醒**：做划线价促销时，欧盟 Omnibus 指令要求同时展示该商品过去 30 天的最低成交价。没有这个信息就只写现价，别写"原价"。

---

## 7. 部署上线（Cloudflare Workers）

项目已接好 OpenNext 适配器，配置文件：`open-next.config.ts`、`wrangler.jsonc`。
**构建交给 Cloudflare 的 Linux 环境完成**，本地 Windows 不需要跑（OpenNext 在 Windows 上会崩溃，属已知问题）。

1. 代码推到 GitHub（本仓库）
2. 打开 dash.cloudflare.com → 左侧 **Workers & Pages** → **Create** → **Workers** → **Connect to Git**
3. 授权 GitHub，选择本仓库
4. 填写构建配置：
   - Build command：`npx opennextjs-cloudflare build`
   - Deploy command：`npx opennextjs-cloudflare deploy`
   - Node 版本：20 或以上
5. 保存并部署，拿到 `lemonlacepen.<你的子域>.workers.dev` 地址
6. 环境变量：Worker → Settings → Variables and Secrets，逐条添加第 5 节的四个变量
7. 绑定域名：Worker → Settings → Domains & Routes → Add custom domain
8. 以后每次 `git push`，自动重新构建发布

**域名 DNS 注意**：域名若托管在 Cloudflare，绑自定义域名时把提示的记录设为 **DNS only**（关掉橙色云朵），否则证书签发会一直卡住。

Cloudflare 免费额度允许商业用途，这点优于 Vercel 的 Hobby 条款。

本地预览仍用 `npm run dev`。若想本地验证 Worker 运行时，需要 WSL 或 macOS/Linux 环境。

---

## 8. 上线前检查清单

- [ ] `/legal` 里的公司名、地址、VAT 号、退货地址换成真实信息
- [ ] 域名邮箱（如 hello@lemonlacepen.com）开通并替换页面里的占位邮箱
- [ ] 支付通道测试：用 sandbox 走通一单，再切 `PAYPAL_ENV=live`
- [ ] 商品视觉替换为真实拍摄图（当前是 CSS 占位）
- [ ] VAT / OSS 申报方式确认
- [ ] 德国市场：LUCID 包装注册
- [ ] GPSR 欧盟负责人
- [ ] 折扣文案符合 Omnibus（过去 30 天最低价）

---

## 9. 常见问题

**改完没生效？**
开发模式下会自动刷新；生产环境需要 push 到 GitHub，等 Cloudflare 自动构建（约 1–2 分钟）。

**构建卡在字体下载报 ECONNRESET？**
构建时会从 Google Fonts 拉取 Cormorant / Jost。Cloudflare 的构建环境网络正常，本地频繁失败可改为自托管字体。

**本地 `npm run deploy` 报错或崩溃？**
OpenNext 在 Windows 上不稳定（`0xC0000409`）。请用 Cloudflare 的 Git 构建，或改用 WSL。

**商品链接 404？**
`slug` 改了但旧链接还在被引用；或商品被删。想保留链接就把 `status` 改成 `upcoming` 而不是删除。

**购物袋里的东西换设备就没了？**
购物袋存在浏览器本地（localStorage），不跨设备同步。需要账户体系才能解决。

**盲盒的合规说明写在哪？**
`lib/catalog.ts` 里的 `MYSTERY_DISCLOSURE`，展示在分类页与商品详情页。

---

## 10. 不建议随手改的地方

- `app/globals.css` 里的 `.art--*`、蕾丝 SVG（`--lace-url`）：改错会导致整站视觉错位
- `app/api/*`：支付相关逻辑，价格校验在这里
- `components/cart/*`：购物袋状态机
- 分类 slug：一改所有商品网址全变

---

## 已知限制

- 无会员/登录，无订单后台（订单只存在支付平台与你邮箱）
- 无库存管理，卖出不会自动减库存
- 仅英文 + 欧元；波兰语与 PLN 待做
- 邮件订阅表单目前是前端演示，未接邮件服务商

以上四条是接下来最该补的功能，按优先级：波兰语/PLN → 订阅接入 → 订单通知 → 库存。
