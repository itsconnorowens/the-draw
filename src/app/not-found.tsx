import Link from "next/link";
import { Shell, Title } from "./ui";

export default function NotFound() {
  return (
    <Shell>
      <Title>This link doesn&apos;t work</Title>
      <p className="mt-3 text-[17px] leading-relaxed text-muted">
        If it came from an email, check that the whole link made it into your browser. If you joined an
        exchange, the newest email from The Draw has a link that works.
      </p>
      <Link href="/" className="mt-6 inline-block font-semibold underline underline-offset-4">
        Start your own exchange
      </Link>
    </Shell>
  );
}
