/**
 * 商品目录
 *
 * 上架商品只需在 PRODUCTS 数组里加一段（文件末尾有可直接复制的模板），
 * 地址、分类页、详情页、页脚都会自动生成，不需要改任何页面代码。
 *
 * 可用分类（category 字段）：journals · inserts · decor · accessories · mystery-box
 *
 * 可用视觉（art 字段，全部由 CSS 生成，无需图片）：
 *   art--pleat    缎面褶皱（粉色，适合封面）
 *   art--eyelet   打孔蕾丝（奶白，适合蕾丝类）
 *   art--ribbon   缎带与柠檬色（柔和粉，适合配件）
 *   art--paper    米色内页纸（带横线与页边线）
 *   art--grid     网格内页纸
 *   art--stickers 贴纸散布
 *   art--pouch    绗缝布面（适合笔袋）
 *   art--box      深紫礼盒（适合盲盒）
 *   art--lemon    柠檬与开心果马卡龙色
 *   art--dusk     暮色渐变（深色，适合夜间系列）
 */

export type ProductStatus = "preorder" | "upcoming";

export type SpecItem = { label: string; value: string };

export type Category = {
  slug: string;
  name: string;
  /** 一句话定位，出现在分类页标题下方 */
  tagline: string;
  description: string;
  art: string;
  spec?: SpecItem[];
};

export type Product = {
  slug: string;
  category: string;
  name: string;
  /** 美元 */
  price: number;
  art: string;
  /** 图片左下角的小标签，通常是材质 */
  tag: string;
  summary: string;
  detail: string[];
  specs: { label: string; value: string }[];
  status: ProductStatus;
  featured?: boolean;
  /**
   * 可选：任何支付链接 —— PayPal Buy Now、Airwallex 支付页、Stripe Payment Link 都可以。
   * 填了它，详情页主按钮会从 "Join Studio Notes" 变成 "Buy now — €48"。
   * 留空表示这件商品目前还不能直接购买。
   */
  checkoutUrl?: string;
};

type MysteryDisclosureInput = {
  category: string;
  tag?: string | null;
  specs?: SpecItem[] | null;
};

type MysteryFacts = {
  pieceCount: number | null;
  format: string;
  contents: string;
  compositionCount: number | null;
  compositionsEquallyLikely: boolean;
};

const MYSTERY_WITHDRAWAL_NOTE =
  "Boxes are not a gambling product. Your 14-day right of withdrawal applies to unopened boxes; opened boxes are excluded, as permitted under EU consumer law.";

function specValueByLabel(
  specs: SpecItem[] | null | undefined,
  label: string
) {
  const target = label.toLowerCase();
  return (
    specs
      ?.find((item) => item.label.trim().toLowerCase() === target)
      ?.value.trim() ?? ""
  );
}

function leadingInteger(value: string) {
  const match = value.match(/\d+/);
  return match ? Number.parseInt(match[0], 10) : null;
}

function splitContents(value: string) {
  return value
    .split(/\s*(?:·|•|\||;)\s*/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function countContentsPieces(contents: string) {
  const segments = splitContents(contents);
  if (segments.length === 0) return null;

  let total = 0;
  let foundQuantity = false;

  for (const segment of segments) {
    const match = segment.match(/^(\d+)\s+/);
    if (match) {
      foundQuantity = true;
      total += Number.parseInt(match[1], 10);
    }
  }

  if (foundQuantity && total > 0) return total;
  return segments.length;
}

function countTaggedPieces(tag?: string | null) {
  const match = tag?.match(/(\d+)\s*(?:pieces?|items?)\b/i);
  return match ? Number.parseInt(match[1], 10) : null;
}

function formatContentsList(contents: string) {
  const items = splitContents(contents);

  if (items.length === 0) return "";
  if (items.length === 1) return items[0];

  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function ensureSentencePeriod(value: string) {
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

function getMysteryFacts(product: MysteryDisclosureInput): MysteryFacts | null {
  if (product.category !== "mystery-box") return null;

  const specs = product.specs ?? [];
  const contents = specValueByLabel(specs, "Contents");
  const compositions = specValueByLabel(specs, "Boxes");

  return {
    pieceCount:
      countContentsPieces(contents) ?? countTaggedPieces(product.tag),
    format: specValueByLabel(specs, "Format"),
    contents,
    compositionCount: leadingInteger(compositions),
    compositionsEquallyLikely: /equally likely/i.test(compositions),
  };
}

export function getMysteryDisclosure(
  product: MysteryDisclosureInput
): string | null {
  if (product.category !== "mystery-box") return null;

  const facts = getMysteryFacts(product);
  if (!facts) return null;

  const contentsList = formatContentsList(facts.contents);
  const formatPrefix = facts.format ? `${facts.format} ` : "";

  let opening: string;
  if (contentsList) {
    opening = `Each ${formatPrefix}box is sealed before dispatch and contains${
      facts.pieceCount ? ` ${facts.pieceCount} pieces` : ""
    }: ${contentsList}.`;
  } else if (facts.pieceCount) {
    opening = `Each ${formatPrefix}box is sealed before dispatch and contains ${facts.pieceCount} pieces.`;
  } else {
    opening = `Each ${formatPrefix}box is sealed before dispatch; its contents are listed in the specifications.`;
  }

  let compositionNote: string;
  if (facts.compositionCount && facts.compositionsEquallyLikely) {
    compositionNote = `The ${facts.compositionCount} compositions are equally likely — no piece is weighted, and there is no cash alternative.`;
  } else {
    const boxesSpec = specValueByLabel(product.specs, "Boxes");
    compositionNote = boxesSpec
      ? `${ensureSentencePeriod(boxesSpec)} No piece is weighted, and there is no cash alternative.`
      : "No piece is weighted, and there is no cash alternative.";
  }

  return [
    opening,
    "Box compositions vary; buying more than one box may result in duplicates.",
    compositionNote,
    MYSTERY_WITHDRAWAL_NOTE,
  ].join(" ");
}

export function getMysteryCategorySpec(
  products: (MysteryDisclosureInput & { name: string })[]
): SpecItem[] {
  const boxes = products
    .map((product) => ({ product, facts: getMysteryFacts(product) }))
    .filter(
      (
        entry
      ): entry is {
        product: MysteryDisclosureInput & { name: string };
        facts: MysteryFacts;
      } => entry.facts !== null
    );

  if (boxes.length === 0) return [];

  const contents = boxes
    .map(({ product, facts }) => {
      const name = product.name
        .replace(/^The\s+/i, "")
        .replace(/\s+Box$/i, "");
      const details = [
        facts.format,
        facts.pieceCount ? `${facts.pieceCount} pieces` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      return details ? `${name}: ${details}` : name;
    })
    .join(" · ");

  const spec: SpecItem[] = [{ label: "Contents", value: contents }];

  const compositionCounts = new Set(
    boxes
      .map(({ facts }) => facts.compositionCount)
      .filter((count): count is number => count !== null)
  );
  const equallyLikely = boxes.every(
    ({ facts }) => facts.compositionsEquallyLikely
  );

  if (compositionCounts.size === 1) {
    const [count] = [...compositionCounts];
    spec.push({
      label: "Boxes",
      value: `${count} compositions${boxes.length > 1 ? " per size" : ""}${
        equallyLikely ? ", equally likely" : ""
      }`,
    });
  } else if (equallyLikely) {
    spec.push({
      label: "Boxes",
      value: "Equally likely within each box size",
    });
  }

  return spec;
}

export const CATEGORIES: Category[] = [
  {
    slug: "journals",
    name: "Journals",
    tagline: "Covers cut like garments",
    description:
      "A5 and A6 covers in washed linen and cotton eyelet, bound so the trim can be repaired rather than replaced. Every cover is lined with the same cloth as its shell, so it keeps its shape when the notebook inside gets thick.",
    art: "art--pleat",
    spec: [
      { label: "Sizes", value: "A5 · A6 · slim A5" },
      { label: "Paper", value: "Cream 100 gsm, acid-free" },
      { label: "Trim", value: "Stitched, not fused" },
    ],
  },
  {
    slug: "inserts",
    name: "Inserts & Refills",
    tagline: "The pages, sold separately",
    description:
      "Grid, dot and weekly layouts, punched for a standard six-ring or slim A5. Sold in sets of three so a book can be rebuilt rather than replaced — and so two layouts can live in the same cover.",
    art: "art--grid",
    spec: [
      { label: "Format", value: "A5 · A6 · slim A5" },
      { label: "Punching", value: "6-ring · 20-hole slim" },
      { label: "Sheets", value: "48 per set" },
    ],
  },
  {
    slug: "decor",
    name: "Decor & Stickers",
    tagline: "For the parts of the page nobody photographs twice",
    description:
      "Lace tape, ribbon stickers and piqué sheets. Small, repeatable, and made to be used up — the point is that a spread gets finished, not that the sheet stays pretty in a drawer.",
    art: "art--stickers",
    spec: [
      { label: "Format", value: "Rolls · sheets · die-cuts" },
      { label: "Adhesive", value: "Repositionable, acid-free" },
      { label: "Finish", value: "Matte" },
    ],
  },
  {
    slug: "accessories",
    name: "Accessories",
    tagline: "For the objects that travel",
    description:
      "Pen pouches, ribbon markers and the hardware that keeps a cover closed. Cut from the same cloth as the journals, so the set looks assembled rather than collected.",
    art: "art--pouch",
    spec: [
      { label: "Fits", value: "Pens up to 15 cm" },
      { label: "Hardware", value: "Brass, nickel-free" },
      { label: "Care", value: "Hand wash cold" },
    ],
  },
  {
    slug: "mystery-box",
    name: "Mystery Box",
    tagline: "Sealed boxes, chosen by size",
    description:
      "Sealed boxes assembled from atelier overruns, colour trials and one-off samples. Piece counts and formats vary by box size; the exact contents and withdrawal terms are listed on each product page.",
    art: "art--box",
    spec: [{ label: "Value", value: "Always above the box price" }],
  },
];

export const PRODUCTS: Product[] = [
  {
    slug: "peony-cover",
    category: "journals",
    name: "Peony Cover",
    price: 48,
    art: "art--pleat",
    tag: "Pleated satin · A5",
    summary:
      "A pleated satin cover in three tones of peony, lined with washed cotton so it holds its shape around a thick A5.",
    detail: [
      "The pleats are pressed before the cover is lined, which is the only way they survive being carried in a bag. The lining is cut from the same washed cotton as the shell, so the cover softens rather than creases.",
      "A single pearl button closes it. The ribbon is long enough to mark a page twice, because a marker that falls out is not a marker.",
    ],
    specs: [
      { label: "Size", value: "A5 — 148 × 210 mm" },
      { label: "Fits", value: "Notebooks up to 20 mm thick" },
      { label: "Outer", value: "Pleated satin, peony" },
      { label: "Lining", value: "Washed cotton" },
      { label: "Closure", value: "Pearl button · silk ribbon" },
      { label: "Care", value: "Spot clean, press on reverse" },
    ],
    status: "preorder",
    featured: true,
  },
  {
    slug: "eyelet-no-1",
    category: "journals",
    name: "Eyelet No. 1",
    price: 36,
    art: "art--eyelet",
    tag: "Cotton eyelet · A6",
    summary:
      "The first prototype, kept as it was: broderie anglaise over cream board, stitched by hand at the hem.",
    detail: [
      "This is the object the house was built from — a length of eyelet left over from a dress, pinned to a plain notebook. We kept the proportions and the hand-stitched hem.",
      "Because the lace is cotton and unlined at the edge, it softens with handling. That is intended; the second year looks better than the first.",
    ],
    specs: [
      { label: "Size", value: "A6 — 105 × 148 mm" },
      { label: "Fits", value: "Notebooks up to 15 mm thick" },
      { label: "Outer", value: "Cotton broderie anglaise" },
      { label: "Board", value: "Recycled, 1.8 mm" },
      { label: "Closure", value: "Elastic, cream" },
      { label: "Care", value: "Hand wash cold, no tumble dry" },
    ],
    status: "preorder",
    featured: true,
  },
  {
    slug: "plum-night",
    category: "journals",
    name: "Plum Night",
    price: 52,
    art: "art--dusk",
    tag: "Deep plum · A5",
    summary:
      "A heavier cover for the last twenty minutes of the day: deep plum cloth, brass hardware, ink that reads black until you hold it to a lamp.",
    detail: [
      "Built for low light. The cloth is a denser weave than the day covers, the hardware is brass rather than nickel, and the ribbon is matte so it does not catch a lamp.",
      "It is the one we argued about the longest, which is usually a good sign.",
    ],
    specs: [
      { label: "Size", value: "A5 — 148 × 210 mm" },
      { label: "Fits", value: "Notebooks up to 22 mm thick" },
      { label: "Outer", value: "Dense cotton weave, plum" },
      { label: "Hardware", value: "Brass, nickel-free" },
      { label: "Closure", value: "Brass clasp · matte ribbon" },
      { label: "Care", value: "Spot clean only" },
    ],
    status: "upcoming",
  },
  {
    slug: "cream-grid-refill",
    category: "inserts",
    name: "Cream Grid Refill",
    price: 9,
    art: "art--grid",
    tag: "5 mm grid · 48 sheets",
    summary:
      "Forty-eight sheets of cream 100 gsm with a 5 mm grid, punched for a six-ring A5. Takes a wet nib without feathering.",
    detail: [
      "Tested with fountain pens, gel pens and pencil. The grid is printed in a warm grey so it disappears behind handwriting at a normal reading distance.",
      "Punched for a standard six-ring mechanism; the sheets are also scored for a slim 20-hole binding.",
    ],
    specs: [
      { label: "Format", value: "A5 — 148 × 210 mm" },
      { label: "Sheets", value: "48, grid 5 mm" },
      { label: "Paper", value: "Cream 100 gsm, acid-free" },
      { label: "Punching", value: "6-ring, scored for slim" },
    ],
    status: "preorder",
  },
  {
    slug: "weekly-undated",
    category: "inserts",
    name: "Weekly Undated",
    price: 12,
    art: "art--paper",
    tag: "Weekly · 40 sheets",
    summary:
      "An undated weekly layout with a wide left margin — the margins are designed first and the grids second.",
    detail: [
      "Each spread gives you one week and a full column for the things that do not belong to a day. Undated, so a skipped fortnight does not leave a gap in the book.",
      "Printed on the same cream stock as the grid refill, so the two can live in one cover without a change in tone.",
    ],
    specs: [
      { label: "Format", value: "A5 — 148 × 210 mm" },
      { label: "Sheets", value: "40, weekly spreads" },
      { label: "Paper", value: "Cream 100 gsm, acid-free" },
      { label: "Punching", value: "6-ring" },
    ],
    status: "preorder",
  },
  {
    slug: "dot-and-margin",
    category: "inserts",
    name: "Dot & Margin",
    price: 9,
    art: "art--eyelet",
    tag: "Dot grid · 48 sheets",
    summary:
      "A 4 mm dot grid with a single rose margin line, for people who draw their own layout every week.",
    detail: [
      "The dot grid is faint enough to vanish under a photograph of the finished spread. The margin line is printed in rose, one shade deeper than the dots.",
      "Same punching and paper as the rest of the insert range.",
    ],
    specs: [
      { label: "Format", value: "A5 — 148 × 210 mm" },
      { label: "Sheets", value: "48, dot 4 mm" },
      { label: "Paper", value: "Cream 100 gsm, acid-free" },
      { label: "Punching", value: "6-ring" },
    ],
    status: "preorder",
  },
  {
    slug: "ribbon-stickers",
    category: "decor",
    name: "Ribbon Stickers",
    price: 7,
    art: "art--stickers",
    tag: "Die-cut · 3 sheets",
    summary:
      "Three sheets of die-cut ribbon bows and piqué dots, repositionable and acid-free, in peony and cream.",
    detail: [
      "Cut to the width of a standard insert margin, so a bow can hold a note without covering the grid underneath.",
      "Repositionable adhesive: they can be moved once the page is written, which is the only way decoration survives a bad week.",
    ],
    specs: [
      { label: "Sheets", value: "3, die-cut" },
      { label: "Adhesive", value: "Repositionable, acid-free" },
      { label: "Finish", value: "Matte" },
      { label: "Colours", value: "Peony · cream · pistachio" },
    ],
    status: "preorder",
    featured: true,
  },
  {
    slug: "lace-tape",
    category: "decor",
    name: "Lace Tape",
    price: 11,
    art: "art--eyelet",
    tag: "Cotton lace · 3 m",
    summary:
      "Three metres of scalloped cotton lace tape on a paper backing — the house motif, sold as something to use up.",
    detail: [
      "The same scallop that runs along the edge of the site. It is woven rather than printed, so it has an actual shadow at the edge of the page.",
      "Tears by hand; no dispenser needed.",
    ],
    specs: [
      { label: "Length", value: "3 m × 18 mm" },
      { label: "Material", value: "Cotton lace, paper backing" },
      { label: "Adhesive", value: "Repositionable, acid-free" },
      { label: "Colour", value: "Natural · rose" },
    ],
    status: "preorder",
  },
  {
    slug: "pique-sheet",
    category: "decor",
    name: "Piqué Sheet",
    price: 8,
    art: "art--paper",
    tag: "Embossed · 2 sheets",
    summary:
      "Two A5 sheets of embossed piqué dots, for covers, dividers and the inside of a gift.",
    detail: [
      "Embossed rather than printed, so the surface catches light the way fabric does. Cuts cleanly with scissors and holds a fold.",
      "Sold flat, in a board envelope — no plastic sleeve.",
    ],
    specs: [
      { label: "Size", value: "A5, 2 sheets" },
      { label: "Finish", value: "Embossed piqué" },
      { label: "Paper", value: "140 gsm, acid-free" },
    ],
    status: "preorder",
  },
  {
    slug: "ribbon-marker",
    category: "accessories",
    name: "Ribbon Marker",
    price: 6,
    art: "art--ribbon",
    tag: "Satin · 2 pieces",
    summary:
      "Two double-faced satin markers with a brass eyelet, long enough to mark a page twice.",
    detail: [
      "The eyelet is what keeps it in the book; the ribbon alone always pulls through. Brass, nickel-free, and small enough not to dent a page.",
      "Sold in pairs so a second book does not go without.",
    ],
    specs: [
      { label: "Length", value: "2 × 28 cm" },
      { label: "Material", value: "Double-faced satin" },
      { label: "Hardware", value: "Brass, nickel-free" },
      { label: "Colours", value: "Peony · plum" },
    ],
    status: "preorder",
  },
  {
    slug: "eyelet-pen-pouch",
    category: "accessories",
    name: "Eyelet Pen Pouch",
    price: 29,
    art: "art--pouch",
    tag: "Quilted cotton",
    summary:
      "A quilted cotton pouch cut from the same cloth as the journals, with an eyelet hem and a brass zip.",
    detail: [
      "Holds four pens or one pen and a small pair of scissors. Quilted so the contents do not print through the cloth after a month in a bag.",
      "The eyelet hem is stitched and bound, not fused — the same construction as the covers, and repairable for the same reason.",
    ],
    specs: [
      { label: "Size", value: "190 × 80 mm" },
      { label: "Fits", value: "Pens up to 15 cm" },
      { label: "Outer", value: "Quilted cotton, cream" },
      { label: "Hardware", value: "Brass zip, nickel-free" },
      { label: "Care", value: "Hand wash cold" },
    ],
    status: "preorder",
  },
  {
    slug: "the-small-box",
    category: "mystery-box",
    name: "The Small Box",
    price: 35,
    art: "art--box",
    tag: "4 pieces · sealed",
    summary:
      "A sealed A6 box: one cover, one insert set, one decor set, one accessory. Assembled from overruns and colour trials.",
    detail: [
      "The cheapest way into the house. Contents are always four pieces and always worth more than the box — what varies is the colourway, not the category.",
      "Boxes are packed by hand in small batches; the composition you receive is not chosen at checkout.",
    ],
    specs: [
      { label: "Contents", value: "1 cover · 1 insert set · 1 decor set · 1 accessory" },
      { label: "Format", value: "A6" },
      { label: "Boxes", value: "4 compositions, equally likely" },
      { label: "Dispatch", value: "Sealed, no returns once opened" },
    ],
    status: "preorder",
    featured: true,
  },
  {
    slug: "the-atelier-box",
    category: "mystery-box",
    name: "The Atelier Box",
    price: 68,
    art: "art--box",
    tag: "6 pieces · sealed",
    summary:
      "The larger box: two covers, two insert sets, one decor set, one accessory — including one piece that never went into production.",
    detail: [
      "Built around the samples that did not make the collection: a colour that read wrong in daylight, a trim that was cut too wide, a prototype we kept.",
      "Every box contains at least one piece that is not available anywhere else on this site.",
    ],
    specs: [
      { label: "Contents", value: "2 covers · 2 insert sets · 1 decor set · 1 accessory" },
      { label: "Format", value: "A5" },
      { label: "Boxes", value: "4 compositions, equally likely" },
      { label: "Dispatch", value: "Sealed, no returns once opened" },
    ],
    status: "upcoming",
  },
];

export const categoryBySlug = (slug: string) =>
  CATEGORIES.find((category) => category.slug === slug);

export const productsByCategory = (slug: string) =>
  PRODUCTS.filter((product) => product.category === slug);

export const productBySlug = (category: string, slug: string) =>
  PRODUCTS.find((product) => product.category === category && product.slug === slug);

export const formatPrice = (price: number) =>
  `$${Number.isInteger(price) ? price : price.toFixed(2)}`;

export const STATUS_LABEL: Record<ProductStatus, string> = {
  preorder: "Pre-order",
  upcoming: "Coming soon",
};

/* ===========================================================================
   新增商品模板 —— 复制下面整段，粘贴到 PRODUCTS 数组里任意位置，改值即可
   ===========================================================================

  {
    slug: "lace-a5-cover",            // 网址结尾，只用英文小写与连字符
    category: "journals",             // 必须是上面五个分类之一
    name: "Lace A5 Cover",            // 商品名，英文
    price: 45,                        // 欧元整数，含税
    art: "art--eyelet",               // 见文件顶部可选视觉
    tag: "Cotton eyelet · A5",        // 图片左下角小标签
    summary: "一句话卖点，出现在列表页与分享卡片",
    detail: [
      "第一段：材质与结构上的具体说法。",
      "第二段：使用场景或为什么这样做。",
    ],
    specs: [
      { label: "Size", value: "A5 — 148 × 210 mm" },
      { label: "Paper", value: "Cream 100 gsm" },
    ],
    status: "preorder",               // preorder（可预订）| upcoming（还没做好）
    featured: true,                   // 可选：是否进入首页精选
    checkoutUrl: "",                  // 可选：PayPal / Airwallex / Stripe 支付链接
  },

  注意事项：
  1. slug 在同一个分类内不能重复。
  2. price 只写数字，不要写 € 符号。
  3. 保存后执行 npm run build 才会生效（开发模式下自动刷新）。
  4. 删掉一段即下架，但旧链接会变成 404 —— 想保留页面请改 status 为 upcoming。
   =========================================================================== */

