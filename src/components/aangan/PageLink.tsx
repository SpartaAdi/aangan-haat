import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * R2b · a link that may be a door (/host/go/page/…, which chooses a page first). A door is a plain page load: inside the
 * app a second tap would find the first answer in the phone's memory, and a door that leads to the screen she is already
 * on would change the page in use without changing the screen: a message could go to the wrong page's parents.
 */
export function PageLink({ href, children, ...rest }: { href: string } & Omit<ComponentProps<typeof Link>, "href" | "prefetch">) {
  return href.startsWith("/host/go/") ? (
    <a href={href} {...rest}>{children}</a>
  ) : (
    <Link href={href} prefetch={false} {...rest}>{children}</Link>
  );
}
