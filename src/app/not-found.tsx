import Link from "next/link";
import { Shell, Title } from "./ui";

export default function NotFound() {
  return (
    <Shell>
      <div className="flex flex-col gap-[22px]">
        <Title>This link doesn&apos;t work</Title>
        <p className="text-[17px] leading-normal">
          If it came from an email, check that the whole link made it into your browser. If you joined an
          exchange, the newest email from The Draw has a link that works.
        </p>
        <Link href="/start" className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4">
          Start your own exchange
        </Link>
      </div>
    </Shell>
  );
}
