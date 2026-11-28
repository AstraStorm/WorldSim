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
