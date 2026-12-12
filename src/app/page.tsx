import type { Metadata } from "next";
import Link from "next/link";
import { isSearchIndexing } from "@/lib/launch";
import { vibePhrases } from "@/lib/vibe";
import { GIVER_COPY, READING_THE_CLUES, promptText } from "../../content/clues";
import { LANDING } from "../../content/landing";
import { WHY_CLUES } from "../../content/pitch";
import { NOT_SURE, TAPS } from "../../content/prompts";
import { StartLink } from "./start-link";
import { Drawing, Quote, Wordmark, buttonClass } from "./ui";

export const metadata: Metadata = {
  title: { absolute: LANDING.meta.title },
  description: LANDING.meta.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: LANDING.meta.title,
    description: LANDING.meta.description,
    url: "/",
    siteName: "The Draw",
    type: "website",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: LANDING.meta.title, description: LANDING.meta.description },
  // The one page search engines may index, and only once indexing is switched on (src/lib/launch.ts).
  robots: isSearchIndexing() ? { index: true, follow: true } : { index: false, follow: false },
};

/** The page's width, and its side padding: phone first, the desktop mock from `lg` up. */
const WIDE = "mx-auto w-full max-w-6xl px-[22px] lg:px-16";
const H2 = "font-display text-[28px] font-bold leading-[1.1] lg:text-[44px] lg:leading-[1.08]";
const BOX = "rounded-2xl border-2 border-ink lg:rounded-[20px]";

/**
 * The home page: the landing page for someone who has never heard of The Draw (the growth plan,
 * 2026-12-03; the LandingPhone and LandingDesktop mocks). It leads with what a giver sees, because that
 * page is the product's best argument. Every "Start a gift exchange" goes to the create form at `/start`.
 * Static: the only per-visit part is the `?ref=` the buttons carry, read in the browser.
 */
export default function Home() {
  return (
    <div className="field-marigold flex min-h-dvh flex-col overflow-x-clip bg-marigold text-card">
      <header className={`${WIDE} flex items-center justify-between pt-5 lg:pt-7`}>
        <Wordmark className="text-xl lg:text-2xl" />
        <StartLink className="surface hidden min-h-11 items-center rounded-xl border-2 border-ink bg-card px-[18px] font-bold text-ink lg:inline-flex">
          {LANDING.cta}
        </StartLink>
      </header>

      <main className="flex flex-1 flex-col">
        {/* The desktop top padding keeps the sample page's gift tag clear of the header's button. */}
        <section className={`${WIDE} grid gap-10 pb-14 pt-7 lg:grid-cols-[11fr_10fr] lg:items-center lg:gap-[72px] lg:pb-[104px] lg:pt-20`}>
          <div className="flex flex-col gap-6 lg:gap-8">
            <div className="flex flex-col gap-3 lg:gap-4">
              <p className="text-xs font-bold uppercase tracking-[0.12em] lg:text-[13px]">{LANDING.kicker}</p>
              {/* Sized and capped (9.7em) to break as "Secret Santa, / with gifts / worth keeping." from 320px up. */}
              <h1 className="max-w-[9.7em] font-display text-[clamp(28px,9vw,34px)] font-bold leading-[1.1] tracking-[-0.02em] lg:text-[44px] xl:text-[52px]">
                {LANDING.headline}
                {/* A sprig hangs off the headline's last word, so it follows the text at any width. Desktop only. */}
                <span aria-hidden className="relative hidden w-0 lg:inline-block">
                  <Drawing name="sprig" className="absolute bottom-[0.06em] left-[0.22em] w-[0.62em] max-w-none rotate-[16deg]" />
                </span>
              </h1>
            </div>
            <p className="text-[17px] leading-normal lg:max-w-[500px] lg:text-xl">{WHY_CLUES.home}</p>
            <div className="flex flex-col gap-4 lg:items-start">
              <StartLink className={`${buttonClass} lg:w-[300px]`}>{LANDING.cta}</StartLink>
              <p className="text-balance text-center text-sm leading-normal lg:max-w-[360px] lg:text-left lg:text-[15px]">
                {LANDING.ctaHow}
              </p>
            </div>
          </div>
          <SampleGiverPage />
        </section>

        <div className="surface flex-1 rounded-t-[28px] bg-card text-ink lg:rounded-t-[40px]">
          <div className={`${WIDE} flex flex-col gap-11 pb-12 pt-8 lg:gap-24 lg:pb-[88px] lg:pt-20`}>
            <HowItWorks />
            <Clues />
            <div className="grid gap-11 lg:grid-cols-[6fr_5fr] lg:gap-14">
              <Organizer />
              <Crowd />
            </div>
            <Questions />
          </div>
        </div>

        <section className={`${WIDE} flex flex-col gap-4 pb-11 pt-10 lg:items-center lg:gap-6 lg:pb-20 lg:pt-[72px] lg:text-center`}>
          {/* The present hangs off the heading's end, so it never covers a word at any width. */}
          <div className="relative">
            <h2 className="max-w-[250px] font-display text-[32px] font-bold leading-[1.06] lg:max-w-none lg:text-[52px] lg:leading-[1.05]">
              {LANDING.closing.heading}
            </h2>
            <Drawing
              name="present"
              className="absolute -right-6 -top-[22px] w-[120px] rotate-[14deg] lg:-right-[112px] lg:-top-[46px] lg:w-[120px]"
            />
          </div>
          <StartLink className={`${buttonClass} lg:w-[320px]`}>{LANDING.cta}</StartLink>
        </section>
      </main>

      <footer className="bg-ink text-[#f2efe9]">
        <div className={`${WIDE} flex items-center justify-between py-[22px] text-sm lg:py-[26px] lg:text-[15px]`}>
          <p className="font-display text-[17px] font-bold lg:text-[19px]">The Draw</p>
          <Link href="/privacy" className="inline-flex min-h-11 items-center underline decoration-1 underline-offset-4">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}

/**
 * A giver page for a sample person, tilted like a card on the table. Its words and tints are the live
 * giver page's (giver-panel.tsx), so it can't promise anything the real page doesn't show.
 */
function SampleGiverPage() {
  const { sample } = LANDING;
  return (
    <div className="relative px-1.5 pt-4 lg:px-0 lg:pl-[30px] lg:pr-10 lg:pt-5">
      <Drawing name="tag" className="absolute -right-3.5 -top-6 z-10 w-[108px] rotate-[10deg] lg:-right-2 lg:-top-14 lg:w-[124px]" />
      <figure className="surface tint-cranberry -rotate-2 overflow-hidden rounded-[20px] border-2 border-ink bg-card text-ink lg:max-w-[460px] lg:-rotate-[2.5deg] lg:rounded-3xl">
        <figcaption className="field-cobalt flex flex-col gap-1 bg-cobalt px-4 pb-3.5 pt-4 text-card lg:gap-1.5 lg:px-[22px] lg:pb-[18px] lg:pt-[22px]">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-cobalt-soft lg:text-xs">{sample.label}</span>
          {/* Capped so it always breaks in two, clear of the gift tag over the card's right corner. */}
          <span className="max-w-[10em] text-balance font-display text-[21px] font-bold leading-[1.15] lg:text-2xl lg:leading-[1.15] xl:text-[26px]">
            {GIVER_COPY.heading(sample.name)}
          </span>
        </figcaption>
        <div className="flex flex-col gap-3 px-4 pb-[18px] pt-3.5 lg:gap-3.5 lg:px-[22px] lg:pb-6 lg:pt-[18px]">
          <ul className="flex flex-wrap gap-1.5 lg:gap-2" aria-label={GIVER_COPY.vibeLabel}>
            {vibePhrases(sample.taps).map((phrase) => (
              <li key={phrase} className="rounded-full border-2 border-ink bg-tint-quiet px-[11px] py-[5px] text-[13px] font-medium lg:px-[13px] lg:py-1.5 lg:text-[15px]">
                {phrase}
              </li>
            ))}
          </ul>
          {sample.answers.map((answer, i) => (
            <div
              key={answer.promptId}
              className={`flex-col gap-1 rounded-[14px] border-2 border-ink px-3 py-3 lg:rounded-2xl lg:px-4 lg:py-3.5 ${i > 0 ? "hidden lg:flex" : "flex"}`}
            >
              <p className="text-xs text-muted lg:text-[13px]">{promptText(answer.promptId)}</p>
              <p className="text-base leading-[1.4] lg:text-lg">{answer.text}</p>
            </div>
          ))}
          <div className="flex flex-col gap-0.5 rounded-[14px] border-2 border-ink bg-tint px-3 py-2.5 lg:rounded-2xl lg:px-4 lg:py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] lg:text-xs">{GIVER_COPY.pleaseNoLabel}</p>
            <p className="text-[15px] lg:text-[17px]">{sample.pleaseNo}</p>
          </div>
        </div>
      </figure>
    </div>
  );
}

function HowItWorks() {
  const { how } = LANDING;
  const saturday = TAPS.find((tap) => tap.id === "saturday");
  const pictures = [
    // 1. The join link, as it sits in the group chat's share box.
    <div key="share" aria-hidden="true" className="flex items-center gap-2 rounded-xl bg-tint-quiet py-2 pl-3 pr-2 lg:mt-auto lg:py-2.5 lg:pl-3.5 lg:pr-2.5">
      <span className="grow truncate text-[13px] text-muted lg:text-sm">{how.shareSample}</span>
      <span className="rounded-[10px] border-2 border-ink bg-card px-3 py-1.5 text-[13px] font-bold lg:text-sm">{how.copyLabel}</span>
    </div>,
    // 2. One of the deck's quick taps, answered.
    saturday ? (
      <div key="tap" aria-hidden="true" className="flex flex-col gap-1.5 rounded-xl bg-tint-quiet px-3 py-2.5 lg:mt-auto lg:gap-2 lg:px-3.5 lg:py-3">
        <p className="text-[13px] text-muted lg:text-sm">{saturday.stem}</p>
        <div className="flex flex-wrap gap-1.5">
          {[saturday.a, saturday.b, NOT_SURE].map((label, i) => (
            <span
              key={label}
              className={`rounded-full border-2 border-ink px-3 py-1.5 text-[13px] lg:text-sm ${i === 0 ? "bg-ink font-bold text-card" : "bg-card font-medium"}`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    ) : null,
    // 3. The envelope the clues arrive in.
    <Drawing key="envelope" name="envelope" className="absolute right-2.5 -top-3.5 w-[84px] -rotate-6 lg:right-3.5 lg:-top-[22px] lg:w-24" />,
  ];

  return (
    <section className="flex flex-col gap-3.5 lg:gap-7">
      <h2 className={H2}>{how.heading}</h2>
      <ol className="grid gap-3.5 lg:grid-cols-3 lg:gap-6">
        {how.steps.map((step, i) => (
          <li key={step.title} className={`${BOX} relative flex flex-col gap-3 p-4 lg:gap-3.5 lg:p-[22px]`}>
            <h3 className={`text-[17px] font-bold lg:text-xl ${i === 2 ? "max-w-[210px] lg:max-w-[200px]" : ""}`}>{step.title}</h3>
            <p className="text-[15px] leading-normal text-muted lg:text-base">{step.body}</p>
            {pictures[i]}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Clues() {
  return (
    <section className="grid gap-3.5 lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-14">
      <div className="flex flex-col gap-3.5 lg:gap-5">
        <h2 className={H2}>{LANDING.clues.heading}</h2>
        <p className="text-base leading-normal lg:text-lg lg:leading-[1.55]">{LANDING.clues.intro}</p>
        <div className="hidden lg:block">
          <WhyBox />
        </div>
      </div>
      <ol className="flex flex-col gap-3.5 lg:gap-4">
        {READING_THE_CLUES.examples.slice(0, 2).map((ex, i) => (
          <li key={ex.promptId} className={`${BOX} flex-col gap-2.5 p-4 lg:p-5 ${i > 0 ? "hidden lg:flex" : "flex"}`}>
            <h3 className="text-base font-bold lg:text-lg">{ex.move}</h3>
            <Quote question={promptText(ex.promptId)} answer={ex.answer} />
            <p className="text-[15px] leading-normal lg:text-base">{ex.reading}</p>
            <p className="text-[15px] leading-normal text-muted lg:text-base">{ex.ideas}</p>
          </li>
        ))}
      </ol>
      <div className="lg:hidden">
        <WhyBox />
      </div>
    </section>
  );
}

function WhyBox() {
  return (
    <div className={`${BOX} flex flex-col gap-2 bg-tint p-4 lg:p-5`}>
      <p className="text-xs font-bold uppercase tracking-[0.12em]">{WHY_CLUES.heading}</p>
      <p className="text-base leading-normal lg:text-lg">{WHY_CLUES.landing.join(" ")}</p>
    </div>
  );
}

function Organizer() {
  return (
    <section className="flex flex-col gap-3.5 lg:gap-5">
      <h2 className={H2}>{LANDING.organizer.heading}</h2>
      <ul className={`${BOX} flex flex-col px-4 py-1 lg:px-[22px] lg:py-1.5`}>
        {LANDING.organizer.rows.map((row, i) => (
          <li key={row.title} className={`flex flex-col gap-[3px] py-[13px] lg:gap-1 lg:py-4 ${i > 0 ? "border-t-2 border-dashed border-dash" : ""}`}>
            <h3 className="text-base font-bold lg:text-lg">{row.title}</h3>
            <p className="text-[15px] leading-[1.45] text-muted lg:text-base">{row.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Crowd() {
  return (
    <section className="flex flex-col gap-3 lg:gap-4 lg:pt-1.5">
      <h2 className={H2}>{LANDING.crowd.heading}</h2>
      <ul className="flex flex-wrap gap-2 lg:gap-2.5">
        {LANDING.crowd.groups.map((group) => (
          <li key={group} className="rounded-full border-2 border-ink bg-card px-[13px] py-[7px] text-[15px] font-medium lg:px-4 lg:py-2 lg:text-[17px]">
            {group}
          </li>
        ))}
      </ul>
      <p className="text-[15px] leading-normal text-muted lg:text-[17px]">{LANDING.crowd.body}</p>
    </section>
  );
}

function Questions() {
  return (
    <section className="flex flex-col gap-1 lg:gap-3">
      <h2 className={`${H2} mb-2`}>{LANDING.faq.heading}</h2>
      <dl className="grid lg:grid-cols-2 lg:gap-x-14">
        {LANDING.faq.items.map((item) => (
          <div key={item.q} className="flex flex-col gap-1 border-t-2 border-dashed border-dash py-3.5 lg:gap-1.5 lg:py-[18px]">
            <dt className="text-base font-bold lg:text-lg">{item.q}</dt>
            <dd className="text-[15px] leading-normal text-muted lg:text-base">{item.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
