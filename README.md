# Lemonlacepen — 品牌官网与商品后台操作手册

面向品牌运营的日常说明。商品、SKU、库存、图片、营销系列、美国合规字段都可以在 `/admin` 填写，不需要改代码。

技术栈：Next.js 15（App Router）+ TypeScript + 纯 CSS；生产运行在 Cloudflare Workers，数据库为 Cloudflare D1，商品图片使用 Cloudflare R2，美国销售税使用 TaxJar。

---

## 1. 本地预览

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # 发布前检查构建
npm run start -- --port 3300 --hostname 0.0.0.0
```

手机和电脑连同一 Wi-Fi 时，可用 `http://<电脑局域网IP>:3300` 打开。局域网 IP 可能随网络变化，用 `Get-NetIPAddress -AddressFamily IPv4` 重新查看。

本地没有 Cloudflare D1/R2 绑定时：

- 商品前台会回退读取 `lib/catalog.ts`，方便看样式；
- `/admin` 商品和库存接口会提示 `storage_not_configured`，不能真正保存；
- 要验证后台和数据库，请使用 Cloudflare 预览环境，或用 Wrangler 本地 D1。

---

## 2. 后台在哪里

打开 `/admin`，输入 `ADMIN_PASSWORD`。登录后有四个标签：

| 标签 | 能做什么 |
| --- | --- |
| **Products** | 搜索、筛选、新增、编辑、上架/草稿/预售/归档商品；查看价格区间和可售库存 |
| **Inventory** | 快速修改每个 SKU 的在库数量和低库存阈值；查看 15 分钟未付款订单占用 |
| **Orders** | 查看最近订单、金额、币种和状态 |
| **Returns** | 登记退货；可再售/换包装的商品自动回库，报废只记录 |

商品编辑页包含：基础信息、价格与 SKU 库存、图片、详情与规格、物流/材质/美国合规字段、SEO 与外部支付链接。

> **库存规则**：新建 SKU 时必须明确填写库存。填 `0` 是合法的“售罄”，不会被当作无限库存；输入框留空则不能创建新 SKU。列表中的状态切换只改上下架状态，不会把库存改成 0。

---

## 3. 上架一件商品（推荐流程）

1. 进入 `/admin?tab=products`，点击 **+ New product**。
2. 在 **Basic information** 填写：
   - 商品名称（英文）；
   - URL slug（留空会根据名称生成）；
   - 固定分类；
   - 营销系列，例如 `First Collection`、`Valentine`（可选择旧值或输入新值）；
   - 状态和是否首页精选。
3. 在 **Price & SKU inventory**：
   - 填写基础美元价格；
   - 无规格商品直接填写默认 SKU、在库数量、低库存预警值；
   - 有尺寸/颜色时，先添加规格维度（最多 2 个，例如 `Size`、`Color`），填入逗号分隔的值，点击 **生成/更新 SKU 组合**；
   - 为每个 SKU 填写价格覆盖（可留空使用基础价）、库存、预警值和可选外部购买链接。
4. 在 **Product images** 上传 JPG/PNG/WebP（单张 ≤ 5MB，最多 8 张），填写每张图的英文 Alt text；第一张为主图，可调整顺序。也可以临时粘贴图片 URL。
5. 在 **Product story & specifications** 填写摘要、详情段落（空行分段）和规格键值对。
6. 在 **Shipping, materials & US compliance** 填写产地、材质、处理时效、重量尺寸、适龄范围、警示、是否最终销售和税务分类；正式上架前勾选真实性确认。
7. 可在 **SEO & external checkout** 填写 SEO 信息或 PayPal/Airwallex/Stripe 单品链接。
8. 点击 **存草稿** 或 **保存商品**。保存成功后可点 **查看前台**。

### 五个固定分类

| 分类 slug | 前台名称 |
| --- | --- |
| `journals` | Journals |
| `inserts` | Inserts & Refills |
| `decor` | Decor & Stickers |
| `accessories` | Accessories |
| `mystery-box` | Mystery Box |

分类页的品牌介绍仍在 `lib/catalog.ts` 的 `CATEGORIES` 中维护；后台暂时不能新增第六个分类。营销系列是自由文本，会显示在商品卡和详情页，并可在商品列表筛选。

### 修改 URL / SKU

- 修改分类或 slug 后，旧地址会通过 `path_history_json` 自动 301 到新地址。
- **已有 SKU 编码创建后不能修改**，因为它关联库存、未付款占用、订单和退货。若规格变了，应新增 SKU 并停用旧 SKU；旧订单仍可追溯。

---

## 4. 图片存储（Cloudflare R2）

后台图片不会存进 D1，而是上传到 R2。

首次配置：

1. Cloudflare Dashboard → **R2 Object Storage** → 创建 bucket，名称建议为 `lemonlacepen-media`。
2. 编辑 `wrangler.jsonc`，加入：

```jsonc
"r2_buckets": [
  {
    "binding": "MEDIA",
    "bucket_name": "lemonlacepen-media"
  }
]
```

3. 部署后，在商品编辑页直接上传。读取地址形如 `/api/media/products/2026/12/xxxx.webp`，并带长期缓存头。
4. 若 `MEDIA` 绑定缺失，后台会明确提示 `storage_not_configured`；此时仍可先粘贴外部图片 URL 或使用 CSS 占位视觉。

移除商品中的图片只会解除该商品与图片的关联，不会立即删除 R2 对象，避免误删历史订单仍可能引用的素材。

---

## 5. 价格、运费、库存

- 全站币种为 **USD**。
- 免邮门槛和固定运费在 `lib/shop.ts`：

```ts
export const FREE_SHIPPING_THRESHOLD = 85;
export const SHIPPING_FLAT = 7.9;
```

- 可售库存 = 在库数量 − `stock_reservations` 中 15 分钟内有效的订单预留。
- 创建订单时通过条件 `INSERT ... SELECT` 原子占用库存；并发订单不能基于同一份旧库存同时超卖。支付创建失败会释放预留，超时未支付的预留会在库存查询时自动排除，不需要定时任务。
- PayPal 捕获成功后按订单中的 SKU 条件扣减实际库存（`on_hand >= qty`，不会把负数钳成 0）并把预留标记为 `consumed`；订单状态会先原子抢占为 `processing`，重复 capture 不会重复扣减。若支付完成但库存不足，已扣减的其他 SKU 会补偿回库，订单进入 `fulfillment_error` 等待补货、退款或人工对账。
- Inventory 标签页可做盘点和阈值修改；商品编辑页只有手动修改某个 SKU 的库存框时才会更新该数量，避免用打开页面时的旧快照覆盖成交扣减。

---

## 6. 销售税（TaxJar）

美国订单通过 TaxJar SmartCalcs 按收货州、邮编、商品税分类、数量、价格和运费实时算税。需要在部署环境配置：

```text
TAXJAR_API_KEY=...
TAXJAR_ENV=sandbox
TAXJAR_FROM_COUNTRY=US
TAXJAR_FROM_STATE=...
TAXJAR_FROM_ZIP=...
TAXJAR_FROM_CITY=...
TAXJAR_FROM_STREET=...
```

规则：

- 美国地址缺少州/ZIP 或地址无法识别时，结账页会提示补全。
- 未配置 TaxJar Key、发货地不完整或 TaxJar 调用失败时，美国订单会失败关闭，不会按 `$0 tax` 创建 PayPal 订单。
- 非美国地址首版不算美国销售税；结账页会提示可能产生进口关税、进口 VAT 或清关费，并保留 EU/UK 14 天撤回权说明。
- TaxJar Key 只在服务端使用，不能写入 `NEXT_PUBLIC_*` 变量或提交到 Git。
- 各州 economic nexus 门槛和登记义务会变化，TaxJar 能帮助计算，但不替代税务师意见。

报价接口：`POST /api/checkout/quote`；最终 `POST /api/checkout` 会再次解析 SKU、重算金额和税，前端传来的价格不采信。

---

## 7. 收款与外部购买链接

### 站内购物车 + PayPal

配置环境变量：

```text
PAYPAL_CLIENT_ID=...
PAYPAL_SECRET=...
PAYPAL_ENV=sandbox
NEXT_PUBLIC_SITE_URL=https://你的正式域名
```

流程：选择规格 → Add to bag → Checkout 填地址 → 获取运费和销售税 → 跳转 PayPal → `/checkout/success` 捕获并扣库存。PayPal Orders v2 的 `breakdown` 包含 `item_total`、`shipping` 和 `tax_total`。

### 单品外部链接

每个商品或每个 SKU 都可填写 PayPal Buy Now、Airwallex、Stripe Payment Link 等链接。若 SKU 有链接，优先使用 SKU 链接；商品级链接作为兜底。

> 中国大陆主体开通 Stripe 通常受限；常见组合是 PayPal Business + Airwallex/PingPong。支付合规与结算资料以支付服务商审核为准。

---

## 8. 数据迁移与旧商品

新数据表：

- `products`：商品资料、图片 JSON、详情/规格 JSON、合规字段、SEO、路径历史；
- `product_variants`：SKU、规格选项、价格覆盖、外部链接、规格图、启用状态；
- `app_settings`：一次性种子标记；
- 另保留并扩展 `inventory`、`orders`、`returns`、`rate_limit`。

首次请求商品目录或打开后台时，`lib/product-repository.ts` 会幂等建表，并给旧 `orders` 表补 `state`、`tax_amount`、`tax_rate`、`tax_jurisdiction`、`tax_reference`、`paypal_order_id`、`paid_at` 等列。

同时会把 `lib/catalog.ts` 的 13 个旧商品一次性种子为：

- 状态：`active`（前台可见）；
- 营销系列：`First Collection`；
- 默认 SKU：`category/slug`，与旧库存、旧订单和旧购物车兼容；
- 新库存：`0`（显示售罄）；
- 如果 `inventory` 表已经有该 SKU 的 `on_hand` 或阈值，使用 `INSERT OR IGNORE` 保留原值，不会覆盖。

种子完成后 `app_settings.catalog_seed_v1 = done`。即使之后清空商品，也不会反复恢复旧目录。

也可以在 Cloudflare D1 Console 执行 `migrations/0001_product_catalog.sql`。该 SQL 面向新库；已有旧表的生产库由应用运行时补列更稳妥。

---

## 9. 部署到 Cloudflare Workers

项目已配置 OpenNext + `wrangler.jsonc`，D1 绑定名为 `DB`，数据库名为 `lemonlacepen-subscribers`。

### 首次/日常发布

1. 代码推送到 GitHub `main`，Cloudflare Workers Git 集成自动构建；或本地在 WSL/macOS 执行 `npm run deploy`。
2. Cloudflare 构建命令通常为 `npx opennextjs-cloudflare build`，部署命令为 `npx opennextjs-cloudflare deploy`；若项目此前已部署成功，不要随意更改现有构建设置。
3. 在 Worker → **Settings → Variables and Secrets** 配置：
   - `ADMIN_PASSWORD`
   - 可选：`ADMIN_SESSION_SECRET`、`ADMIN_SESSION_TTL_SECONDS`（默认 7 天）
   - `PAYPAL_CLIENT_ID`
   - `PAYPAL_SECRET`
   - `PAYPAL_ENV`
   - `NEXT_PUBLIC_SITE_URL`
   - `TAXJAR_API_KEY`、`TAXJAR_ENV`、`TAXJAR_FROM_*`
4. 按第 4 节创建 R2 bucket 并添加 `MEDIA` 绑定后重新部署。
5. 部署后访问 `/admin`，登录并确认顶部 D1/R2/TaxJar/PayPal/站点 URL 状态。
6. 打开任一旧商品和 `/sitemap.xml`，确认首次迁移完成；再测试新增商品、库存和前台展示。

### 域名

- 在 Cloudflare Workers → **Domains & Routes** 绑定自定义域名。
- 若 DNS 托管在 Cloudflare，按提示使用对应记录；如遇到证书问题，可先将相关记录设为 **DNS only**。
- `NEXT_PUBLIC_SITE_URL` 必须与最终 HTTPS 域名一致。

### 本机未登录 Wrangler 时

```powershell
npx wrangler login
npx wrangler whoami
```

若浏览器授权或 `C:\Users\...\AppData\Roaming\xdg.config` 权限报错，可在 Cloudflare Dashboard 创建 API Token（Workers/D1/R2 编辑权限），然后：

```powershell
$env:CLOUDFLARE_API_TOKEN="你的Token"
$env:CLOUDFLARE_ACCOUNT_ID="你的Account ID"
npx wrangler deploy
```

不要把 Token 写进项目文件。

---

## 10. 美国合规上线清单

商品级字段应逐项确认：

- [ ] Country of origin（产地）与实物/包装原产地标记一致（19 U.S.C. §1304）；
- [ ] Materials / composition（材质成分）真实；
- [ ] Handling time（处理时效）和预售日期可兑现；如延迟，按 FTC Mail/Internet/Telephone Order Rule 通知并提供等待/取消退款选择；
- [ ] 小零件、磁铁、尖锐部件等警示完整；若按 12 岁以下儿童产品销售，需要儿童产品证书、追踪标签和第三方检测等额外合规；
- [ ] 最终销售/拆封不退规则在商品页和结账前清楚提示；
- [ ] 划线价有真实成交价或厂商标价依据；
- [ ] 商品图片拥有使用权，Alt text 准确；
- [ ] TaxJar 发货地地址真实，销售税在结账中正确显示；
- [ ] `/legal` 中公司法定名称、客服邮箱、退货地址/RMA 邮箱、公司邮政地址、适用法律/管辖地已替换占位；
- [ ] 国际订单关税和清关费说明保持准确；
- [ ] CCPA/CPRA、CAN-SPAM 退订与邮政地址要求由专业人士复核；
- [ ] PayPal 沙箱端到端走通后再切 live。

`/legal` 同时保留 EU/UK 14 天撤回权说明；该权利只适用于符合条件的 EEA/UK 消费者，盲盒拆封、定制品等例外需结合当地强制法解释。

---

## 11. 常见问题

**商品保存后前台没立刻变化？**  
商品详情是动态渲染，边缘缓存可能保留约 60 秒；强制刷新或等待一分钟。草稿和归档不会出现在列表、sitemap 或商品页。

**图片上传提示 `storage_not_configured`？**  
说明 `MEDIA` R2 绑定或 bucket 尚未配置。先按第 4 节处理并重新部署；临时方案是粘贴外部图片 URL。

**美国结账提示 TaxJar 未配置？**  
美国订单不能在未算税时支付。配置 `TAXJAR_API_KEY` 和 `TAXJAR_FROM_STATE/ZIP` 后重试。非美国订单不受此限制。

**旧购物车还能结账吗？**  
可以。没有 SKU 的旧本地购物车会自动映射为 `category/slug` 默认变体并合并相同 SKU。

**改 slug 后旧链接怎么办？**  
系统保存旧分类/slug 到路径历史并永久重定向。不要复用旧 slug 创建另一件完全不同的商品，以免历史路径指向新商品。

**库存填错怎么办？**  
进入 **Inventory** 标签直接盘点保存；商品编辑页也可修改。`0` 会显示售罄，但不会删除商品或历史订单。

**订单和退货数据在哪？**  
D1 的 `orders` 与 `returns` 表；后台 Orders/Returns 标签展示最近记录。PayPal 后台仍保留支付与退款明细。

---

## 12. 不建议随手改的地方

- `app/globals.css` 中的 `.art--*`、蕾丝 SVG（`--lace-url`）和设计变量；
- `app/api/checkout/*`、`lib/tax.ts`、`lib/checkout-totals.ts`：金额、税、库存和支付逻辑；
- `lib/product-repository.ts` 的 SKU 兼容与种子逻辑；
- `components/cart/*` 的 SKU 行标识；
- 五个固定分类的 slug；改动会影响分类 URL 和旧商品默认 SKU。

---

## 已知限制 / 后续建议

- 后台为单一 `ADMIN_PASSWORD`，登录 Cookie 是带过期时间的 HMAC 会话，D1 `admin_sessions` 支持退出登录吊销；但没有多员工角色和细粒度操作审计。
- 营销系列是标签，暂未提供独立系列落地页。
- 币种仅 USD；波兰语、PLN、BLIK/Przelewy24、InPost Paczkomat 和 EU VAT/IOSS 是下一阶段本地化任务。
- 邮件订阅、订单邮件通知和物流单号填写尚未接入。
- 法律页面是美国优先的通用模板，不构成律师或税务师意见；正式投放前建议专业复核。
