// Browser-safe series membership and knob translation, shared by the rules and arcade.
export const seriesOf = (content, game) => content.games?.series?.[game] ?? null;
// `only`: the fields a level of the rows must carry to be one of the series (守家's `realm: branch`: its ladder, not its story or
// 游戏厅 levels, which share the row).
const fits = (spec, level) => !spec?.only || Object.entries(spec.only).every(([k, v]) => level?.[k] === v);
export const seriesLevels = (content, game) => {
  const spec = seriesOf(content, game);
  if (Array.isArray(spec?.levels)) return spec.levels.map(level => ({ level, row: null }));
  return (content.games?.games ?? []).filter(row => row.id === game && !row.replaced && !row.cut && Array.isArray(row.levels) && (!spec?.rows || spec.rows.includes(row.task))).flatMap(row => row.levels.filter(level => fits(spec, level)).map(level => ({ level, row })));
};
export const knobDeal = (content, game, level) => Object.fromEntries((seriesOf(content, game)?.knob ?? []).filter(k => level?.[k] != null).map(k => [k, level[k]]));
