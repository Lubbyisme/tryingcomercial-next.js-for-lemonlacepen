/**
 * 本地 TaxJar /v2/taxes fixture server（零依赖）。
 *
 * 用法：
 *   node scripts/taxjar-mock-server.mjs            # 默认端口 4100
 *   TAXJAR_TAXES_URL=http://127.0.0.1:4100/v2/taxes \
 *   TAXJAR_API_KEY=test ... npm run dev
 *
 * 仅用于没有真实 TaxJar token 时验证 /api/checkout/quote 的请求映射、
 * 金额勾稽与响应结构；税率固定为 8.75%，不能替代 sandbox 端到端验证（TR-8.1）。
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_TAXJAR_PORT || 4100);
const RATE = 0.0875;

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || req.url !== "/v2/taxes") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not Found" }));
    return;
  }

  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Bad Request", detail: "invalid JSON" }));
      return;
    }

    const amount = round2(body.amount ?? 0);
    const shipping = round2(body.shipping ?? 0);
    const tax = round2(amount * RATE);
    const state = String(body.to_state || "CA").toUpperCase();
    const city = String(body.to_city || "LOS ANGELES").toUpperCase();

    const payload = {
      tax: {
        order_total_amount: round2(amount + shipping),
        shipping,
        taxable_amount: amount,
        amount_to_collect: tax,
        rate: RATE,
        has_nexus: true,
        freight_taxable: false,
        tax_source: "destination",
        jurisdictions: {
          country: "US",
          state,
          county: `${city} COUNTY`,
          city,
        },
      },
    };

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(payload));
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[taxjar-mock] listening on http://127.0.0.1:${PORT}/v2/taxes (rate ${RATE})`);
});
