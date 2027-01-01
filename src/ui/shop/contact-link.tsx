import type { ReactNode } from "react";

interface ContactLinkProps {
  href: string | null;
  className?: string;
  children: ReactNode;
}

/** A call or WhatsApp link (FR-019). Without a number yet it keeps its place but is not a link. */
export function ContactLink({ href, className, children }: ContactLinkProps) {
  if (href === null) {
    return <span className={className}>{children}</span>;
  }
  const external = href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <a href={href} className={className} {...external}>
      {children}
    </a>
  );
}
