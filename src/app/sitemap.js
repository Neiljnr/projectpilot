import { pages } from "../lib/public-pages";
import { siteUrl } from "../lib/site";
import { guides } from "../lib/guides";

export default function sitemap() {
  return ["", ...Object.keys(guides), ...Object.keys(pages)].map((path) => ({ url: siteUrl + "/" + path }));
}
