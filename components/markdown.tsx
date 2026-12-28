import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { splitVariables } from "@shared/variables";
import { cn } from "@/lib/utils";

type HastNode = { type: string; value?: string; tagName?: string; properties?: object; children?: HastNode[] };

/** Wraps `{{variables}}` in a mark wherever they appear in text or code. */
function markVariables() {
  const visit = (node: HastNode) => {
    node.children = node.children?.flatMap((child) => {
      if (child.type !== "text" || !child.value) {
        visit(child);
        return [child];
      }
      return splitVariables(child.value).map((part): HastNode =>
        part.variable
          ? { type: "element", tagName: "mark", properties: { className: ["variable"] }, children: [{ type: "text", value: part.text }] }
          : { type: "text", value: part.text }
      );
    });
  };
  return visit;
}

/** Markdown written by users. Raw HTML shows as text; images are left out because they could track readers. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "prose prose-sm max-w-none break-words text-foreground dark:prose-invert prose-headings:font-semibold prose-headings:text-foreground prose-a:text-primary prose-code:before:content-none prose-code:after:content-none prose-pre:whitespace-pre-wrap prose-pre:bg-muted prose-pre:text-foreground",
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[markVariables]}
        disallowedElements={["img"]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
