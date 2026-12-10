import type { Metadata } from "next";
import { CreateForm } from "../create-form";
import { Drawing, Shell, Title } from "../ui";

const COMMON_ZONES = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "Europe/London"];

function zoneOptions(): string[] {
  return [...COMMON_ZONES, ...Intl.supportedValuesOf("timeZone").filter((z) => !COMMON_ZONES.includes(z))];
}

export const metadata: Metadata = { title: "Start a gift exchange" };

/**
 * The create form, behind every "Start a gift exchange" button on the landing page (the growth plan,
 * 2026-12-03). It was the home page until the landing page took that place. The pitch card is gone
 * (Connor, 2026-12-10): whoever reaches this page has decided, and the home page already made the case.
 * A `?ref=` on the URL rides along in the form, so the new exchange records where it came from.
 */
export default function Start() {
  return (
    <Shell>
      <div className="flex flex-col gap-[22px]">
        <Title art={<Drawing name="tag" className="absolute -right-[30px] -top-[18px] w-[132px] rotate-[9deg]" />}>
          Start a gift exchange
        </Title>
        <p className="text-[17px] leading-normal">
          Everyone answers a few quick questions, so whoever draws them has more to go on than a name.
          Nobody sees who drew whom, not even you.
        </p>
        <CreateForm zones={zoneOptions()} />
      </div>
    </Shell>
  );
}
