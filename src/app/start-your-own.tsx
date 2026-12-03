import { START_YOUR_OWN } from "../../content/growth";
import { Card, secondaryButtonClass } from "./ui";

/*
 * The "Start your own exchange" placements on pages. Each takes the link from `startYourOwnUrl` and renders
 * nothing when it is null (the launch switch is off). The button is secondary, with no offset shadow: the
 * shadow belongs to each screen's one primary action.
 */

// A touch more leading than the section headings: these wrap to two lines at phone width.
const headingClass = "font-display text-[20px] font-bold leading-[1.2]";
const bodyClass = "text-[15px] leading-normal text-muted";

/** The card at the end of the "all set" screen, below Edit. */
export function StartYourOwnCard({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <Card className="flex flex-col gap-2.5">
      <h2 className={headingClass}>{START_YOUR_OWN.allSet.heading}</h2>
      <p className={bodyClass}>{START_YOUR_OWN.allSet.body}</p>
      <a href={url} className={`${secondaryButtonClass} mt-1.5`}>
        {START_YOUR_OWN.button}
      </a>
    </Card>
  );
}

/** The last section of the giver page's white sheet, under a dashed line. */
export function StartYourOwnSection({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <section className="flex flex-col gap-2.5 border-t-2 border-dashed border-dash pt-[30px]">
      <h2 className={headingClass}>{START_YOUR_OWN.giver.heading}</h2>
      <p className={bodyClass}>{START_YOUR_OWN.giver.body}</p>
      <a href={url} className={`${secondaryButtonClass} mt-1.5`}>
        {START_YOUR_OWN.button}
      </a>
    </section>
  );
}
