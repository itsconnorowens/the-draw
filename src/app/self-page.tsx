import { giverView, participantView } from "@/core";
import type { LinkKind } from "@/db/schema";
import type { Loaded } from "@/lib/exchange";
import { startYourOwnUrl } from "@/lib/start-your-own";
import { reveal, stuck } from "./actions/giver";
import { saveAnswers } from "./actions/answers";
import { GiverPanel } from "./giver-panel";
import { ParticipantPanel } from "./participant-panel";
import { RevealGate } from "./reveal-gate";
import { Notice, Shell, Title } from "./ui";

/**
 * A person's own page, from their participant link or (for the organizer's own row) the organizer link:
 * the questionnaire before the draw, on marigold; after it, the sealed "Your draw is ready" until they
 * tap, then their giver page, both on cobalt. Renders only the core's views of this one person.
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
      <Shell>
        <ParticipantPanel
          view={view}
          settings={loaded.settings}
          save={saveAnswers.bind(null, credential)}
          startYourOwnUrl={startYourOwnUrl("allset")}
          banner={props.banner}
        />
      </Shell>
    );
  }
  if (!loaded.exchange.revealOpened[participantId]) {
    return (
      <Shell field="cobalt" flush>
        <RevealGate exchangeName={loaded.settings.name} action={reveal.bind(null, credential)} banner={props.banner} />
      </Shell>
    );
  }
  const giving = giverView(loaded.exchange, participantId);
  if (!giving) {
    return (
      <Shell>
        <div className="flex flex-col gap-7">
          <Title kicker={loaded.settings.name}>Names have been drawn</Title>
          <Notice tone="warn">You aren&apos;t in this draw. Ask the organizer if you think you should be.</Notice>
        </div>
      </Shell>
    );
  }
  // The same RevealGate as the sealed branch, so the one on the page survives the tap's refresh and plays
  // the opening over this giver page; on later visits it just renders the page.
  return (
    <Shell field="cobalt" flush>
      <RevealGate exchangeName={loaded.settings.name} opened={{ recipientName: giving.recipientName }} banner={props.banner}>
        <GiverPanel
          view={giving}
          settings={loaded.settings}
          stuck={giving.oneWish === null ? stuck.bind(null, credential) : null}
          startYourOwnUrl={startYourOwnUrl("giver")}
          banner={props.banner}
        />
      </RevealGate>
    </Shell>
  );
}
