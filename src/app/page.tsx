import { CreateForm } from "./create-form";
import { Shell, Title } from "./ui";

const COMMON_ZONES = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "Europe/London"];

function zoneOptions(): string[] {
  return [...COMMON_ZONES, ...Intl.supportedValuesOf("timeZone").filter((z) => !COMMON_ZONES.includes(z))];
}

export default function Home() {
  return (
    <Shell>
      <Title>Start a gift exchange</Title>
      <p className="mt-3 text-[17px] leading-relaxed text-muted">
        Everyone answers a few quick questions, so whoever draws them gets some good clues instead of a
        wishlist. Nobody sees who drew whom, not even you.
      </p>
      <CreateForm zones={zoneOptions()} />
    </Shell>
  );
}
