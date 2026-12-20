"use client";

import { useSyncExternalStore } from "react";
import { shareResult } from "../../../lib/analytics";
import { SHARE } from "../../../../content/share";
import { track } from "../../analytics";
import { CopyBox } from "../../copy-box";
import { Card, SectionHeading, buttonClass } from "../../ui";

const noSubscription = () => () => {};

/**
 * The organizer's main action before the draw: send the join link to the group. A phone gets a Share
 * button that opens its share sheet with a ready-made message; the join link's Copy box sits under it,
 * and is all there is where the browser has no share sheet (most computers). The server renders the
 * Copy box alone, and the button appears once the browser says it can share.
 *
 * Funnel (src/lib/analytics.ts): `share_clicked` with `method` native or copy, plus how it ended; a copy
 * still sends `join_link_copied` too, so the existing count carries on.
 */
export function ShareCard({ joinUrl, exchangeName, drawDate }: { joinUrl: string; exchangeName: string; drawDate: string }) {
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );
  const message = SHARE.message(exchangeName, drawDate);

  async function share() {
    let error: unknown;
    try {
      await navigator.share({ title: exchangeName, text: message, url: joinUrl });
    } catch (e) {
      error = e ?? new Error("share failed");
    }
    track("share_clicked", { method: "native", result: shareResult(error) });
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionHeading size="md">{SHARE.heading}</SectionHeading>
      <p className="text-[17px] leading-normal">{SHARE.body}</p>
      {canShare ? (
        <button type="button" onClick={share} className={`${buttonClass} mt-1`}>
          {SHARE.button}
        </button>
      ) : null}
      <CopyBox
        label={canShare ? SHARE.copyLabel : "The join link"}
        value={joinUrl}
        event="join_link_copied"
        onCopied={() => track("share_clicked", { method: "copy", result: "copied" })}
      />
    </Card>
  );
}
