/** 运费与免运门槛：改这里会同时影响购物袋与结账页 */
export const CURRENCY = "EUR";

/** 满额免运费（欧元） */
export const FREE_SHIPPING_THRESHOLD = 120;

/** 未达门槛时的固定运费（欧元） */
export const SHIPPING_FLAT = 9;

/** 结账页可选的国家，波兰排在第一 */
export const SHIPPING_COUNTRIES = [
  { code: "PL", name: "Poland" },
  { code: "DE", name: "Germany" },
  { code: "CZ", name: "Czechia" },
  { code: "SK", name: "Slovakia" },
  { code: "LT", name: "Lithuania" },
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "FR", name: "France" },
  { code: "AT", name: "Austria" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
  { code: "SE", name: "Sweden" },
  { code: "DK", name: "Denmark" },
  { code: "IE", name: "Ireland" },
  { code: "PT", name: "Portugal" },
  { code: "FI", name: "Finland" },
];
