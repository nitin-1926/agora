const VARIABLE = /\{\{\s*([\w][\w .-]{0,60}?)\s*\}\}/g;

/** Names inside `{{…}}`, in order of first appearance. */
export function extractVariables(text: string): string[] {
  return [...new Set([...text.matchAll(VARIABLE)].map((m) => m[1]))];
}

/** Fills `{{name}}` from `values`; names without a value are left as written. */
export function fillVariables(text: string, values: Record<string, string>): string {
  return text.replace(VARIABLE, (whole, name: string) =>
    Object.hasOwn(values, name) && values[name].trim() ? values[name] : whole
  );
}

/** Cuts text into runs, marking which ones are `{{variables}}`. */
export function splitVariables(text: string): { text: string; variable: boolean }[] {
  const parts: { text: string; variable: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(VARIABLE)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), variable: false });
    parts.push({ text: match[0], variable: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), variable: false });
  return parts;
}
