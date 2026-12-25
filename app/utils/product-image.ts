const copies = import.meta.glob<string>("~/assets/images/products/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1).replace(/\.\w+$/, "");
const urls = new Map(Object.entries(copies).map(([path, url]) => [fileName(path), url]));

/** 上游商品照的 WebP 副本，檔案約小 87%；沒有副本時沿用上游網址。 */
export const productImage = (url: string) => urls.get(fileName(url)) ?? url;
