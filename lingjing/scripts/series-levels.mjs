// Browser-safe series membership and knob translation, shared by the rules and arcade.
export const seriesOf = (content, game) => content.games?.series?.[game] ?? null;
export const seriesLevels = (content, game) => {
  const spec = seriesOf(content, game);
  if (Array.isArray(spec?.levels)) return spec.levels.map(level => ({ level, row: null }));
  return (content.games?.games ?? []).filter(row => row.id === game && !row.replaced && !row.cut && Array.isArray(row.levels) && (!spec?.rows || spec.rows.includes(row.task))).flatMap(row => row.levels.map(level => ({ level, row })));
};
export const knobDeal = (content, game, level) => Object.fromEntries((seriesOf(content, game)?.knob ?? []).filter(k => level?.[k] != null).map(k => [k, level[k]]));
