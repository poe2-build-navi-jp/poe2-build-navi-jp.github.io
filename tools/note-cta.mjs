// Shared helpers for the paid-note funnels (data/note-catalog.json is the price source).
// Every outbound note link carries UTM parameters so note-side views can be split by
// placement, and data-cta-* attributes so assets/analytics-events.js can send a GA4
// note_cta_click event (page type x destination x position) for the same click.
export const NOTE_BASE = "https://note.com/fresh_okapi3816";
export const noteKey = (href) => String(href).match(/\/n\/(n[0-9a-f]+)/)?.[1] ?? "follow";
export const utmHref = (href, position) => {
  const url = new URL(href);
  url.searchParams.set("utm_source", "poe2-build-navi");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", "note_cta");
  url.searchParams.set("utm_content", `${position}_${noteKey(href)}`);
  return url.toString();
};
export const ctaAttrs = (href, position) =>
  `data-cta-destination="${noteKey(href)}" data-cta-position="${position}"`;
export const yen = (value) => `¥${Number(value).toLocaleString("ja-JP")}`;
// "¥980" normally, "12月25日までセール¥500（通常¥980）" while a sale is recorded.
export const priceLabel = (product, lang = "ja") => {
  if (!product.salePrice) return yen(product.price);
  const [, month, day] = product.saleUntil.split("-").map(Number);
  return lang === "en"
    ? `${yen(product.salePrice)} on sale until ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][month - 1]} ${day} (regular ${yen(product.price)})`
    : `${month}月${day}日までセール${yen(product.salePrice)}（通常${yen(product.price)}）`;
};
export const productHref = (product) => `${NOTE_BASE}/n/${product.key}`;
// A build's own paid guide, or the beginner guide for builds without one.
export const buildProduct = (catalog, buildId) =>
  catalog.builds[buildId]
    ? { product: catalog.builds[buildId], own: true }
    : { product: catalog.products.beginner, own: false };
