import { giverView, participantView } from "../core";
import type { Exchange, ParticipantId } from "../core/contract";

/**
 * A page's one bold field colour: "marigold" for the group side, "cobalt" for the private draw. In the
 * holiday edition (globals.css, revert in January) the names stay but the colours are pine and cranberry.
 */
export type FieldColor = "marigold" | "cobalt";

/** Each field colour as the browser bar's `theme-color`, so the bar matches the page under it. */
export const THEME_COLOR: Record<FieldColor, string> = { marigold: "#1f6b4f", cobalt: "#b23a48" };

/**
 * The field a person's own page sits on (`self-page.tsx`): marigold before the draw, cobalt for the sealed
 * reveal and the giver page, and marigold again for someone the draw left out. The page's `generateViewport`
 * uses it too, so the browser bar always matches.
 */
export function selfPageField(exchange: Exchange, participantId: ParticipantId): FieldColor {
  const view = participantView(exchange, participantId);
  if (!view || !view.drawn) return "marigold";
  if (!exchange.revealOpened[participantId]) return "cobalt";
  return giverView(exchange, participantId) ? "cobalt" : "marigold";
}
