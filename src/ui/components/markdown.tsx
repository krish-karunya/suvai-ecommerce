import ReactMarkdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/ui/lib/cn";

/**
 * Text written in Settings (FR-020): headings, paragraphs, lists, bold, links and tables.
 * HTML in the text is never run or shown as HTML, and images are left out (DEC-74).
 */
const COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="mt-6 font-display text-h2">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-6 font-display text-h2">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-4 font-display text-h3">{children}</h3>,
  p: ({ children }) => <p className="mt-3 leading-7">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1.5 pl-5 leading-7">{children}</ol>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  a: ({ href, children }) => {
    const external = href?.startsWith("http") ?? false;
    return (
      <a
        href={href}
        className="font-bold text-brand-700 underline-offset-2 hover:underline"
        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto rounded-md inset-ring inset-ring-line-200">
      <table className="w-full text-left">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="bg-cream-050 px-4 py-2.5 text-caption font-bold tracking-wide text-ink-600 uppercase">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border-t border-line-200 px-4 py-2.5">{children}</td>,
};

/** Safe links only, plus phone links so a number in a policy can be tapped. */
function urlTransform(url: string): string {
  return /^tel:\+?[\d-]+$/.test(url) ? url : defaultUrlTransform(url);
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("[&>*:first-child]:mt-0", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={COMPONENTS}
        disallowedElements={["img"]}
        skipHtml
        urlTransform={urlTransform}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
