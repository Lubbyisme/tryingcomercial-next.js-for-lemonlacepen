/** 运费与免运门槛：改这里会同时影响购物袋与结账页 */
export const CURRENCY = "USD";

/** 满额免运费（美元） */
export const FREE_SHIPPING_THRESHOLD = 85;

/** 未达门槛时的固定运费（美元） */
export const SHIPPING_FLAT = 7.9;

/** 结账页可选的国家，美国排在第一 */
export const SHIPPING_COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
  { code: "IE", name: "Ireland" },
  { code: "PL", name: "Poland" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "AT", name: "Austria" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
  { code: "SE", name: "Sweden" },
  { code: "DK", name: "Denmark" },
  { code: "CZ", name: "Czechia" },
  { code: "SK", name: "Slovakia" },
  { code: "PT", name: "Portugal" },
  { code: "FI", name: "Finland" },
];
