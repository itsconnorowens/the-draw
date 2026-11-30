const key = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Names that two or more people joined under (trimmed, case ignored), as first written, in join order. */
export function duplicateNames(names: readonly string[]): string[] {
  const seen = new Map<string, { first: string; count: number }>();
  for (const name of names) {
    const k = key(name);
    const entry = seen.get(k);
    if (entry) entry.count += 1;
    else seen.set(k, { first: name.trim(), count: 1 });
  }
  return [...seen.values()].filter((e) => e.count > 1).map((e) => e.first);
}
