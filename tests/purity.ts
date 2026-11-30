/**
 * The purity rules for `src/core/` (CLAUDE.md rule 4). Kept apart from the test so the test can
 * prove the checker rejects impure source.
 */
const RULES: [RegExp, string][] = [
  [/from\s+["'](react|react-dom)(\/[^"']*)?["']/, "a react import"],
  [/from\s+["']next(\/[^"']*)?["']/, "a next import"],
  [/from\s+["']node:[^"']+["']/, "a node built-in import"],
  [
    /from\s+["'](fs|path|crypto|os|child_process|http|https|net|url|util|stream)["']/,
    "a node built-in import",
  ],
  [/from\s+["'](drizzle-orm[^"']*|@neondatabase\/[^"']+|pg|postgres|resend)["']/, "a database or email import"],
  [/\brequire\s*\(/, "a require call"],
  [/\bimport\s*\(/, "a dynamic import"],
  [/\b(window|document|localStorage|sessionStorage|navigator)\b/, "a browser global"],
  [/\bfetch\s*\(/, "a network call"],
  [/\bMath\.random\b/, "Math.random (use the seed)"],
  [/\bDate\.now\b|\bnew\s+Date\s*\(\s*\)/, "the current time (take now as an argument)"],
  [/\bprocess\./, "process access"],
];

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/** Labels for every rule the source breaks; empty when it is pure. */
export function findImpurities(source: string): string[] {
  const code = stripComments(source);
  const found = new Set<string>();
  for (const [pattern, label] of RULES) if (pattern.test(code)) found.add(label);
  return [...found];
}
