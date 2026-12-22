import { siteUrl } from "../lib/site";
import { guides } from "../lib/guides";

export default function sitemap() {
  return ["", ...Object.keys(guides)].map((path) => ({ url: siteUrl + "/" + path }));
}
