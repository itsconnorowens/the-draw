import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY, withContact } from "../../../content/privacy";
import { Card, SectionHeading, Shell, Title } from "../ui";

export const metadata: Metadata = { title: PRIVACY.title };

/** What The Draw keeps, who sees it, who handles it, and how to have it deleted. Linked from the footer. */
export default function Privacy() {
  return (
    <Shell>
      <div className="flex flex-col gap-[22px]">
        <Link
          href="/"
          className="-mt-4 inline-flex min-h-11 items-center self-start text-sm font-bold underline decoration-2 underline-offset-4"
        >
          {PRIVACY.home}
        </Link>
        <Title kicker={PRIVACY.updated}>{PRIVACY.title}</Title>
        <p className="text-[17px] leading-normal">{PRIVACY.intro}</p>
        {PRIVACY.sections.map((section) => (
          <Card key={section.heading} className="flex flex-col gap-3">
            <SectionHeading size="md">{section.heading}</SectionHeading>
            <ul className="flex flex-col gap-2.5">
              {section.items.map((item) => (
                <li key={item} className="flex gap-2.5 text-[15px] leading-normal">
                  <span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rounded-full bg-ink" />
                  <span>{withContact(item)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
        <p className="text-[15px] leading-normal">{withContact(PRIVACY.questions)}</p>
      </div>
    </Shell>
  );
}
