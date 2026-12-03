import type { MetadataRoute } from "next";
import { isSearchIndexing } from "../lib/launch";
import { siteUrl } from "../lib/site";

/** Public pages only, and none until indexing is switched on. The questionnaire page joins later. */
export default function sitemap(): MetadataRoute.Sitemap {
  return isSearchIndexing() ? [{ url: siteUrl("/"), changeFrequency: "monthly", priority: 1 }] : [];
}
