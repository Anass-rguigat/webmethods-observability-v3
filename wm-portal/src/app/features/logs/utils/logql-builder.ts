/** Build LogQL stream selector for wm-observability logs. */
export function buildLogQl(filters: {
  sources: string[];
  levels: string[];
}): string {
  const sel: string[] = ['app="wm-observability"'];
  const allSources = ['wm-is', 'wm-um', 'wm-tc'];
  const src = filters.sources.filter((s) => allSources.includes(s));
  if (src.length > 0 && src.length < allSources.length) {
    sel.push(`source=~"${src.join('|')}"`);
  }
  const allLevels = ['INFO', 'WARN', 'ERROR'];
  const lv = filters.levels.filter((l) => allLevels.includes(l));
  if (lv.length > 0 && lv.length < allLevels.length) {
    sel.push(`level=~"${lv.join('|')}"`);
  }
  return `{${sel.join(',')}}`;
}
