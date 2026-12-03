import type { MetadataRoute } from "next";
import { isPublicLaunch } from "../lib/launch";
import { siteUrl } from "../lib/site";

/** Public pages only, and none before the public launch. The questionnaire page joins later. */
export default function sitemap(): MetadataRoute.Sitemap {
  return isPublicLaunch() ? [{ url: siteUrl("/"), changeFrequency: "monthly", priority: 1 }] : [];
}
