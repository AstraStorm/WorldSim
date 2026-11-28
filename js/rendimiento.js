// World Sim · Rendimiento con mundos enormes (miles de vecinos y decenas de pueblos)
// Se carga el último: sus envoltorios quedan por fuera de los de los demás módulos.
// ---- Solares que no existen: buscar sitio para un edificio que no cabe recorría cientos de solares (20-60 ms) y se
// repetía cada pocos segundos por cada pueblo y cada tipo de edificio. Si no hay sitio, no se busca otra vez en un rato
const PLAN_FAIL_T = 30, planFail = new WeakMap();
{ const base = planSite; planSite = function(g, kind){
  const F = g && planFail.get(g); if (F && F[kind] > yearT && F[kind] - yearT <= PLAN_FAIL_T) return null;
  const r = base.apply(this, arguments);
  if (!r && g) { const m = F || {}; m[kind] = yearT + PLAN_FAIL_T; planFail.set(g, m); }
  else if (r && F && F[kind]) delete F[kind];
  return r;
}; }
// ---- Casas fuera de la cuadrícula: un fallo de edgeSite (radio con decimales) colocaba alguna casa en una casilla «con
// decimales»; al acabarla el juego se paraba un segundo y medio. Si una partida guardada tiene alguna, se quita (sus
// vecinos se buscan otra) ----
let offGridT = 0;
SYSTEMS.push(dt => {
  if (!world || (offGridT -= dt) > 0) return; offGridT = 20;
  for (const g of villages) for (const key of ['houses', 'stores', 'towers']) {
    const L = g[key]; if (!Array.isArray(L) || L.every(i => Number.isInteger(i))) continue;
    for (const i of L.filter(i => !Number.isInteger(i))) {
      delete world.objs[i]; if (g.deeds) delete g.deeds[i];
      for (const u of villagers) if (u.home === i) u.home = null;
      const x = Math.floor(i % W), y = Math.floor(i / W); composeRegion(x - 8, y - 12, x + 8, y + 12);
    }
    g[key] = L.filter(i => Number.isInteger(i));
  }
});
