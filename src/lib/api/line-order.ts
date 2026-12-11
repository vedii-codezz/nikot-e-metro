// Order a Line's Stations by walking its Connections from a terminus (a Station with one neighbour). Pure.
// `rank` (the source order, e.g. station_lines.seq) only picks which end to start from and orders separate runs; it is never trusted as the order itself.
export function orderAlongLine(stationIds: string[], links: [string, string][], rank: Map<string, number> = new Map()): string[] {
  const inList = new Set(stationIds);
  const next = new Map<string, Set<string>>(stationIds.map((id) => [id, new Set()]));
  for (const [a, b] of links) {
    if (a !== b && inList.has(a) && inList.has(b)) {
      next.get(a)!.add(b);
      next.get(b)!.add(a);
    }
  }
  const byRank = (a: string, b: string) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity) || (a < b ? -1 : a > b ? 1 : 0);
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (start: string) => {
    const stack = [start];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      stack.push(...[...next.get(id)!].filter((n) => !seen.has(n)).sort(byRank).reverse()); // lowest rank is visited first
    }
  };
  const all = [...inList].sort(byRank);
  // Runs that start at a terminus first (lowest rank first), then whatever is left (loops, or Stations whose neighbours were all taken).
  for (const id of all) if (!seen.has(id) && next.get(id)!.size === 1) walk(id);
  for (const id of all) if (!seen.has(id)) walk(id);
  return out;
}
