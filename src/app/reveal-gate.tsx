"use client";

import { useActionState, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GIVER_COPY, REVEAL_COPY } from "../../content/clues";
import { track } from "./analytics";
import { NAME_CARD, REVEAL_TIMING, nameCardTop, stageTwoDelay } from "./reveal-timing";
import { Drawing, buttonClass } from "./ui";

export type RevealAction = () => Promise<{ error: string } | null>;

/**
 * Where the opening is. `sealed`: before the tap. `waiting`: tapped with reduced motion, nothing moves
 * until the name arrives. `s1` to `s3`: the RevealMotion stages. `fade`: the reduced-motion crossfade.
 * `open`: the plain giver page.
 */
type Phase = "sealed" | "waiting" | "s1" | "s2" | "s3" | "fade" | "open";

const FADE = "opacity 220ms ease, transform 220ms ease, box-shadow 120ms ease";
const ENVELOPE = "transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 300ms ease";
const CARD_RISE = "reveal-card-rise 620ms cubic-bezier(0.18, 0.9, 0.25, 1.12) both";
const CARD_LEAVE = "reveal-card-leave 420ms ease-in both, reveal-out 320ms ease both";

/**
 * "Your draw is ready" with the button whose tap counts as opened (Connor's choice, 2026-11-30), and the
 * opening that plays on that first tap (the RevealMotion mock, 2026-12-01). Render it in a cobalt, flush
 * `Shell`, in both states, so it stays mounted while the tap's refresh swaps in the giver page:
 *
 * - sealed: `action` set and no `opened`. Nothing about the recipient is on the page.
 * - opened: `opened` set and the giver page as children. On a later visit it renders just the children.
 *
 * The tap runs the action unchanged. Stage 1 plays at once; stage 2 needs the name, so it starts at
 * 420ms or when the action's refresh brings the name, whichever is later. If the action fails, the card
 * goes back to sealed and shows the error. Under reduced motion there is one 200ms crossfade.
 */
export function RevealGate(props: {
  exchangeName: string;
  action?: RevealAction;
  banner?: ReactNode;
  opened?: { recipientName: string } | null;
  children?: ReactNode;
}) {
  const { exchangeName, action, banner, children } = props;
  const name = props.opened?.recipientName ?? null;
  const [phase, setPhase] = useState<Phase>("sealed");
  const [tapped, setTapped] = useState(false);
  const [gateHeight, setGateHeight] = useState<number | null>(null);
  const gateRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardNameRef = useRef<HTMLParagraphElement>(null);
  const tapAt = useRef<number | null>(null);
  const reduced = useRef(false);
  const timers = useRef<number[]>([]);

  const [state, run, pending] = useActionState(async () => {
    if (!action) return null;
    let result: { error: string } | null;
    try {
      result = await action();
    } catch {
      result = { error: "We couldn't reach the server. Try again in a moment." };
    }
    if (!result?.error) track("reveal_opened");
    if (result?.error) {
      // The open didn't happen: back to the sealed card, with the error under it.
      tapAt.current = null;
      setPhase("sealed");
    }
    return result;
  }, null);

  function onTap() {
    tapAt.current = performance.now();
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTapped(true);
    setPhase(reduced.current ? "waiting" : "s1");
  }

  // The name arrived with the tap's refresh: play the rest. Timers live until unmount, not until the next
  // render, so a later refresh can't strand the opening halfway.
  useEffect(() => {
    if (name === null || tapAt.current === null || timers.current.length > 0) return;
    const height = gateRef.current?.offsetHeight ?? null;
    const at = (ms: number, step: () => void) => timers.current.push(window.setTimeout(step, ms));
    if (reduced.current) {
      at(0, () => {
        setGateHeight(height);
        setPhase("fade");
      });
      at(REVEAL_TIMING.fade + 20, () => setPhase("open"));
      return;
    }
    const s2 = stageTwoDelay(tapAt.current, performance.now());
    at(s2, () => {
      setGateHeight(height);
      setPhase("s2");
    });
    at(s2 + REVEAL_TIMING.hold, () => setPhase("s3"));
    at(s2 + REVEAL_TIMING.hold + REVEAL_TIMING.open, () => setPhase("open"));
  }, [name]);

  useEffect(() => {
    const pendingTimers = timers.current;
    return () => pendingTimers.forEach((t) => window.clearTimeout(t));
  }, []);

  // Opened without a tap on this page (a later visit): straight to the giver page.
  const stage: Phase = name !== null && phase === "sealed" ? "open" : phase;
  const moving = stage === "s1" || stage === "s2" || stage === "s3";
  // From stage 2 the giver page is on the page, under the sealed card, which floats over it until it ends.
  const overlay = stage === "s2" || stage === "s3" || stage === "fade";
  const announce = name !== null && tapped && (stage === "s3" || stage === "fade" || stage === "open");
  const cardUp = name !== null && (stage === "s2" || stage === "s3");

  // Fit the name on the card before it is painted: the largest size from 56px down at which no word is
  // wider than the card, and the card placed so a wrapped name's extra line doesn't hide behind the envelope.
  useLayoutEffect(() => {
    const card = cardRef.current;
    const text = cardNameRef.current;
    if (!cardUp || !card || !text || card.dataset.fitted) return;
    let size: number = NAME_CARD.size;
    text.style.fontSize = `${size}px`;
    while (size > NAME_CARD.minSize && text.scrollWidth > text.clientWidth) {
      size -= NAME_CARD.step;
      text.style.fontSize = `${size}px`;
    }
    // A word too long even at the smallest size breaks where it must.
    if (text.scrollWidth > text.clientWidth) text.style.overflowWrap = "anywhere";
    card.style.top = `${nameCardTop(text.offsetHeight)}px`;
    card.dataset.fitted = "true";
  }, [cardUp]);

  const copy: CSSProperties = moving ? { opacity: 0, transition: FADE } : { transition: FADE };
  const envelope: CSSProperties = {
    transform:
      stage === "s1" || stage === "s2" ? "translateY(90px) scale(1.04)" : stage === "s3" ? "translateY(220px) scale(0.96)" : "rotate(-5deg)",
    opacity: stage === "s3" ? 0 : 1,
    transition: ENVELOPE,
  };

  return (
    <div className="relative flex flex-1 flex-col" data-reveal-stage={moving || stage === "fade" ? stage : undefined}>
      {name !== null && (overlay || stage === "open") ? children : null}
      {stage === "open" ? null : (
        <div
          ref={gateRef}
          inert={overlay}
          className="flex flex-1 flex-col gap-5 pb-12"
          style={
            overlay
              ? {
                  position: "absolute",
                  inset: "0 0 auto 0",
                  height: gateHeight ?? undefined,
                  zIndex: 1,
                  pointerEvents: "none",
                  opacity: stage === "fade" ? 0 : 1,
                  transition: `opacity ${REVEAL_TIMING.fade}ms ease`,
                }
              : undefined
          }
        >
          {banner ? <div style={copy}>{banner}</div> : null}
          <div className="flex flex-1 flex-col justify-center gap-[22px]">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-cobalt-soft" style={copy}>
              {exchangeName}
            </p>
            <div className="relative mb-3 mt-2 w-[262px] self-center">
              {cardUp ? (
                // Behind the envelope, whose white fill hides it until it rises. Decorative: the name is
                // announced below and is the giver page's heading.
                <div
                  ref={cardRef}
                  aria-hidden="true"
                  className="surface absolute left-[11px] top-[130px] z-0 flex w-[240px] flex-col items-center gap-1 rounded-2xl border-2 border-ink bg-card px-5 pb-5 pt-4 text-ink"
                  style={{ animation: stage === "s2" ? CARD_RISE : CARD_LEAVE }}
                >
                  <p className="text-sm text-muted">{REVEAL_COPY.cardLabel}</p>
                  <p ref={cardNameRef} className="max-w-full text-center font-display text-[56px] font-bold leading-[1.05]">
                    {name}
                  </p>
                </div>
              ) : null}
              <div className="relative z-[1]" style={envelope}>
                <Drawing name="envelope" className="w-full" />
              </div>
            </div>
            <div
              className="flex flex-col gap-[22px]"
              style={moving ? { ...copy, transform: "translateY(8px)" } : copy}
            >
              <h1 className="font-display text-[40px] font-bold leading-[1.04] tracking-[-0.015em]">{REVEAL_COPY.heading}</h1>
              <p className="text-[17px] leading-normal text-cobalt-pale">{REVEAL_COPY.body}</p>
            </div>
          </div>
          <form action={run} onSubmit={onTap} className="flex flex-col gap-3">
            {state?.error ? (
              <p role="alert" className="text-sm font-bold">
                {state.error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={pending}
              className={`${buttonClass} h-[58px]`}
              style={
                moving
                  ? {
                      opacity: 0,
                      transform: "translate(3px, 3px)",
                      boxShadow: "2px 2px 0 var(--tone-shadow)",
                      pointerEvents: "none",
                      transition: FADE,
                    }
                  : undefined
              }
            >
              {pending ? "One moment…" : REVEAL_COPY.button}
            </button>
          </form>
        </div>
      )}
      <p role="status" className="sr-only">
        {announce && name !== null ? GIVER_COPY.heading(name) : ""}
      </p>
    </div>
  );
}
