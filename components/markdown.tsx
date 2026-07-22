import { splitVariables } from "@shared/variables";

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