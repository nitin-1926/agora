import { splitVariables } from "@shared/variables";

/** Text with its `{{variables}}` picked out, as inscriptions were painted in red. */
export function WithVariables({ text }: { text: string }) {
  return (
    <>
      {splitVariables(text).map((part, i) => (part.variable ? <mark key={i} className="variable">{part.text}</mark> : part.text))}
    </>
  );
}
