import { giverView, participantView } from "@/core";
import type { LinkKind } from "@/db/schema";
import type { Loaded } from "@/lib/exchange";
import { reveal, stuck } from "./actions/giver";
import { saveAnswers } from "./actions/answers";
import { GiverPanel } from "./giver-panel";
import { ParticipantPanel } from "./participant-panel";
import { RevealGate } from "./reveal-gate";
import { Notice, Title } from "./ui";

/**
 * A person's own page, from their participant link or (for the organizer's own row) the organizer link:
 * the questionnaire before the draw; after it, "Your draw is ready" until they tap, then their giver page.
 * Renders only the core's views of this one person.
 */
export function SelfPage(props: {
  loaded: Loaded;
  participantId: string;
  credential: { kind: LinkKind; token: string };
  banner?: React.ReactNode;
}) {
  const { loaded, participantId, credential } = props;
  const view = participantView(loaded.exchange, participantId);
  if (!view) return null;
  if (!view.drawn) {
    return (
      <ParticipantPanel view={view} settings={loaded.settings} save={saveAnswers.bind(null, credential)} banner={props.banner} />
    );
  }
  if (!loaded.exchange.revealOpened[participantId]) {
    return (
      <div className="space-y-7">
        {props.banner}
        <RevealGate exchangeName={loaded.settings.name} action={reveal.bind(null, credential)} />
      </div>
    );
  }
  const giving = giverView(loaded.exchange, participantId);
  if (!giving) {
    return (
      <div className="space-y-7">
        <Title kicker={loaded.settings.name}>Names have been drawn</Title>
        <Notice tone="warn">You aren&apos;t in this draw. Ask the organizer if you think you should be.</Notice>
      </div>
    );
  }
  return (
    <GiverPanel
      view={giving}
      settings={loaded.settings}
      stuck={giving.oneWish === null ? stuck.bind(null, credential) : null}
      banner={props.banner}
    />
  );
}
