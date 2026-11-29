// World Sim · La era nuclear: uranio, minas de uranio, la bomba atómica, la nube en forma de hongo y la radiación
// ================= Nuclear =================
// · Uranio: unos pocos yacimientos en colinas y montañas de todo el mapa. Nadie los ve hasta que alguna nación descubre
//   «la radiactividad»; entonces brillan verdosos y las naciones que la conocen abren una mina de uranio en el más cercano
// · «La fisión nuclear» (radiactividad + misiles): con uranio suficiente, un silo puede cargar un misil con cabeza
//   nuclear. Solo en una guerra desesperada (o como respuesta a otra bomba): es lo último que se usa
// · Modo dios, «Desatar» → ☢ Bomba nuclear: cae del cielo donde hagas clic
// · La explosión: un destello que ciega toda la pantalla, la bola de fuego, la onda expansiva que barre el suelo, el
//   cráter, todo arrasado y ardiendo alrededor, y la nube en forma de hongo que sube, se ensancha, gira y se la lleva el
//   viento. Queda una zona radiactiva que tarda muchos días en limpiarse: quien vive o pasa por ella enferma y muere,
//   los campos se pierden y el ganado cae. El mundo entero se escandaliza con quien la lanza
(() => {
  const add = (after, d) => { if (DISCOVERIES.some(x => x.k === d.k)) return; const i = DISCOVERIES.findIndex(x => x.k === after); DISCOVERIES.splice(i < 0 ? DISCOVERIES.length : i + 1, 0, { ...d, req:d.req.filter(k => DISCOVERIES.some(x => x.k === k)) }); };
  add('electricidad', { k:'radiactividad', txt:'la radiactividad', cost:190, eff:'encuentran el uranio y lo sacan de minas de uranio', req:['electricidad'] });
  add('misiles', { k:'fision_nuclear', txt:'la fisión nuclear', cost:300, eff:'la bomba atómica: misiles con cabeza nuclear', req:['radiactividad', 'misiles'] });
})();
OBJ['umine:mina'] = ['Mina de uranio', 'house', 0]; SPRITE_ALIAS['umine:mina'] = 'mine:mina'; BLD.add('umine'); BUILD_DIMS.umine = [4, 5];
Object.assign(BLD_DESC, { umine:'Mina de uranio: de aquí sale el combustible de la bomba atómica' }); Object.assign(BLD_TYPE, { umine:'Industria' });
Object.assign(CAUSE_TXT, { 'bomba nuclear':'la bomba atómica', 'radiación':'la radiación' });
if (typeof CAUSE_DOM !== 'undefined') Object.assign(CAUSE_DOM, { 'bomba nuclear':['la guerra', 'el fuego'], 'radiación':['el inframundo', 'los muertos'] });
const NUKE_U = 8, UMINE_COST = { iron:20, stone:30, money:40 }; // uranio por bomba; lo que cuesta abrir una mina de uranio
const nukeKnown = () => liveTowns().some(g => knowsSci(g, 'radiactividad'));
// ---- Yacimientos de uranio (se reparten una vez por mundo) ----
function uraniumDeposits(){
  if (world.uranium) return world.uranium;
  const out = [], n = Math.max(4, Math.min(14, Math.round(W * H / 45000)));
  for (let k = 0; k < 4000 && out.length < n; k++) {
    const x = 6 + Math.floor(h2(k, 7, 701) * (W - 12)), y = 10 + Math.floor(h2(k, 9, 702) * (H - 16)), i = y * W + x, b = world.biome[i];
    if (b !== B.HILLS && b !== B.ROCK && b !== B.DRY && b !== B.DESERT) continue;
    if (out.some(d => Math.hypot(d.i % W - x, ((d.i / W) | 0) - y) < 60)) continue;
    out.push({ i, nat:null });
  }
  return world.uranium = out;
}
// ---- Minas y uranio: cada 3 s de juego ----
let nukeT = 0;
SYSTEMS.push(dt => {
  if (!world || (nukeT -= dt) > 0) return; nukeT = 3;
  if (!nukeKnown()) return;
  const D = uraniumDeposits();
  for (const g of liveTowns()) {
    if (nationOf(g) !== g || !knowsSci(g, 'radiactividad')) continue;
    if (!g.uFoundMsg) { g.uFoundMsg = true; notify(`Los sabios de ${g.name} descubren la radiactividad: hay rocas que brillan con una luz que no se ve, y en ellas, uranio`, { x:g.fx * T, y:g.fy * T }); }
    // Abrir una mina en el yacimiento libre más cercano a alguno de sus pueblos
    const mine = D.find(d => d.nat === g.id && d.mine != null && world.objs[d.mine]);
    if (!mine && !(g.uMineFail > yearT) && natGet(g, 'iron') >= UMINE_COST.iron && natGet(g, 'stone') >= UMINE_COST.stone && (!ecOf(g) || natGet(g, 'money') >= UMINE_COST.money)) {
      const towns = natTownsOf(g); let best = null, bd = 160;
      for (const d of D) { if (d.nat != null && d.nat !== g.id && d.mine != null && world.objs[d.mine]) continue; for (const t of towns) { const dd = Math.hypot(d.i % W - t.fx, ((d.i / W) | 0) - t.fy); if (dd < bd) { bd = dd; best = d; } } }
      const p = best && ringFind(best.i % W, (best.i / W) | 0, 10, (x, y) => !isBuilding(world.objs[y * W + x]) && clearableRocks(x - 4, y - 5, x + 4, y + 1) && !buildingClash(x, y, 'mina') && !plotIn(x - 4, y - 5, x + 4, y + 1)); // (entre las rocas del yacimiento: se quitan)
      if (!p) g.uMineFail = yearT + DAY_LEN;
      else { clearRocks(p[0] - 4, p[1] - 5, p[0] + 4, p[1] + 1); const i = p[1] * W + p[0]; world.objs[i] = { key:'umine:mina', v:0, ox:0, oy:0, vid:g.id }; best.nat = g.id; best.mine = i;
        natTake(g, 'iron', UMINE_COST.iron); natTake(g, 'stone', UMINE_COST.stone); if (ecOf(g)) natTake(g, 'money', UMINE_COST.money);
        composeRegion(p[0] - 10, p[1] - 16, p[0] + 10, p[1] + 12); addEffect(p[0] * T + 2, p[1] * T + 3, 'poof');
        notify(`${g.name} abre una mina de uranio: el mineral más peligroso del mundo`, { x:p[0] * T, y:p[1] * T }); }
    }
    if (mine) g.uranium = Math.min(40, (g.uranium || 0) + 3 / DAY_LEN * 2.2); // (unos 2 de uranio al día)
  }
});
// ---- La bomba en los silos: solo en una guerra desesperada, o para responder a otra bomba ----
{ const base = missileImpact; missileImpact = function(m){ if (!m.nuke) return base.apply(this, arguments);
  const g = villageById(m.g), o = villageById(m.to); m.hit = nukeAt(m.x, m.y, { by:g, to:o, how:'misil' }); }; }
function nukeArm(g, L, tgt){ // (silos: misiles.js, al cargar el misil)
  const n = nationOf(g), o = tgt; if (!o || !knowsSci(n, 'fision_nuclear') || (n.uranium || 0) < NUKE_U) return;
  const hitBack = Object.keys(world.nukeUsed || {}).some(k => k.endsWith('>' + n.id)), st = warStakes(n, o);
  if (hitBack || (st >= 1.3 && Math.random() < (tyranny(n) ? .45 : .2))) { L.nuke = true; n.uranium -= NUKE_U; (world.nukeUsed ||= {})[n.id + '>' + nationOf(o).id] = yearT; }
}
// ---- La explosión ----
let nukes = [], nukeFlash = 0, nukeFlashT = 0, nukeBombs = [];
function nukeAt(x, y, o = {}){
  const cx = Math.floor(x / T), cy = Math.floor(y / T), by = o.by ? nationOf(o.by) : null;
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return { dead:0, ruined:0 };
  const KILL = 30, BLAST = 46; // (casillas: en el núcleo no queda nada; hasta la onda, todo dañado y ardiendo)
  for (let k = 0; k < 8; k++) setTimeout(() => snd('boom', x, y, 3.4 - k * .3), k * 140); // (el estruendo, que retumba)
  nukeFlash = 1; nukeFlashT = performance.now(); shake = Math.max(shake || 0, 16);
  nukes.push({ x, y, t0:performance.now(), seed:Math.random() * 1000, wx:0 });
  if (nukes.length > 4) nukes.shift();
  let ruined = 0, dead = 0;
  // Edificios: en el núcleo no queda nada en pie; más lejos, medio derruidos y ardiendo (sin un aviso por cada casa)
  const N0 = notify; notify = () => {};
  try { for (let yy = Math.max(0, cy - BLAST); yy <= Math.min(H - 1, cy + BLAST); yy++) for (let xx = Math.max(0, cx - BLAST); xx <= Math.min(W - 1, cx + BLAST); xx++) {
    const i = yy * W + xx, ob = world.objs[i], d = Math.hypot(xx - cx, yy - cy); if (d > BLAST) continue;
    if (d < KILL * .9 && !WATER[world.biome[i]] && world.biome[i] !== B.LAVA) { burnt.set(i, 0); burntDirty = true; } // la tierra, calcinada
    if (!isBuilding(ob)) { if (ob && OBJ[ob.key] && OBJ[ob.key][1] === 'tree' && d < KILL) { fallObj(i, true); world.objs[i] = null; } continue; }
    damageBuilding(i, d < KILL * .8 ? 3 : d < KILL ? 1.2 : .6); ruined++; if (world.objs[i] && Math.random() < .75) fires.set(i, { t:0, life:14, tree:true, bld:true });
  } } finally { notify = N0; }
  composeRegion(cx - BLAST - 8, cy - BLAST - 12, cx + BLAST + 8, cy + BLAST + 12);
  for (const v of villagers) { if (v.dead) continue; const d = Math.hypot(v.x - x, v.y - y) / T;
    if (d < KILL) { killVillager(v, 'bomba nuclear'); dead++; } else if (d < BLAST * 1.4) { v.rad = (v.rad || 0) + .55 * (1 - (d - KILL) / (BLAST * 1.4 - KILL)); v.hp = Math.min(v.hp ?? 1, .5); v.hurtAt = performance.now(); } }
  for (const a of animals) if (!a.dead && Math.hypot(a.x - x, a.y - y) / T < KILL * 1.1) killAnimal(a, 'bomba');
  // El cráter, los árboles por el suelo y la tierra removida, como un meteorito (desastres.js), sin su aviso
  { const N1 = notify; notify = () => {}; try { impact({ x, y, size:3.2, R:6, blastR:BLAST }); } finally { notify = N1; } }
  for (const [i, f] of farmMap) if (Math.hypot(i % W - cx, ((i / W) | 0) - cy) < BLAST * 1.3) { f.st = 'muerta'; f.why = 'radiación'; }
  (world.rad ||= []).push({ x:cx, y:cy, r:BLAST * 1.5, t:yearT, by:by ? by.id : null });
  world.volcWinter = Math.min(6, (world.volcWinter || 0) + 1.2); // el humo y el polvo en el cielo enfrían el mundo una temporada
  world.nukes = (world.nukes || 0) + 1;
  const tgt = o.to ? nationOf(o.to) : liveTowns().filter(g => Math.hypot(g.fx - cx, g.fy - cy) < BLAST * 2).map(nationOf)[0];
  for (const g of liveTowns()) if (Math.hypot(g.fx - cx, g.fy - cy) < BLAST * 2) { g.anger = Math.min(100, (g.anger || 0) + 40); misfortune(g, 'bomba nuclear'); }
  if (by) { worldOutrage(by); worldOutrage(by); worldOutrage(by);
    const C = typeof council === 'function' && council(); if (C) { C.sanctions[by.id] = { until:yearT + DAY_LEN * 12, why:'lanzar una bomba atómica' }; councilLog(`El ${COUNCIL_NAME} condena a ${by.name} por lanzar una bomba atómica y lo sanciona`); } }
  const where = tgt ? `sobre ${o.to ? o.to.name : tgt.name}` : 'en tierra de nadie';
  notify(o.how === 'misil' && by ? `☢ ¡${by.name} lanza una BOMBA ATÓMICA ${where}! ${dead} muertos al instante y ${ruined} edificios arrasados; la zona queda contaminada por la radiación`
    : `☢ ¡Los dioses dejan caer una BOMBA ATÓMICA ${where}! ${dead} muertos al instante y ${ruined} edificios arrasados; la zona queda contaminada por la radiación`, { x, y });
  if (world.nukes === 1) notify('El mundo entero contiene la respiración: ha estallado la primera bomba atómica de la historia', { x, y });
  return { dead, ruined, t:performance.now() };
}
// ---- La radiación: se va limpiando en unos 12 días; quien está dentro enferma y, con mucha, muere ----
const RAD_DAYS = 12;
const radLvl = Z => Math.exp(-(yearT - Z.t) / (DAY_LEN * RAD_DAYS / 3));
function radAt(px, py){ let s = 0; for (const Z of world.rad || []) { const d = Math.hypot(px / T - Z.x, py / T - Z.y); if (d < Z.r) s += radLvl(Z) * (1 - d / Z.r); } return s; }
let radT = 0;
SYSTEMS.push(dt => {
  if (!world) return; radT += dt; if (radT < 1) return; const el = radT; radT = 0;
  if (world.rad && world.rad.length) world.rad = world.rad.filter(Z => radLvl(Z) > .04);
  const Zs = world.rad || [];
  for (const v of villagers) {
    if (v.dead || v.away) continue;
    const r = Zs.length ? radAt(v.x, v.y) : 0;
    if (r > .02) { v.rad = (v.rad || 0) + r * el * .012; if (Math.random() < el * .02) floats.push({ x:v.x, y:v.y - 12, txt:'☢', col:'#c8ff60', life:0 }); }
    else if (v.rad > 0) v.rad = Math.max(0, v.rad - el * .0015);
    if (v.rad > .25) { v.hp = Math.min(v.hp ?? 1, 1.15 - v.rad); if (v.rad > 1 || (v.rad > .6 && Math.random() < el * .004)) killVillager(v, 'radiación'); }
  }
  for (const a of animals) { if (a.dead || !Zs.length) continue; const r = radAt(a.x, a.y); if (r > .3 && Math.random() < el * r * .01) killAnimal(a, 'radiación'); }
  if (Zs.length) for (const [i, f] of farmMap) if (f.st !== 'muerta' && radAt((i % W) * T, ((i / W) | 0) * T) > .25) { f.st = 'muerta'; f.why = 'radiación'; }
});
// ---- Modo dios: ☢ Bomba nuclear (cae del cielo donde hagas clic) ----
addEventListener('DOMContentLoaded', () => {
  SPAWN_TOOLS.add('nuclear');
  const base = godClick; godClick = function(sx, sy){
    if (params.tool !== 'nuclear') return base.apply(this, arguments);
    const x = (sx - offX) / zoom, y = (sy - offY) / zoom; if (x < 0 || y < 0 || x >= PW || y >= PH) return;
    nukeBombs.push({ x, y, t0:performance.now() }); hud.textContent = '☢ La bomba cae...';
  };
});
SYSTEMS.push(() => { const now = performance.now(); for (const b of nukeBombs) if (now - b.t0 > 1400 && !b.done) { b.done = true; nukeAt(b.x, b.y, { how:'dios' }); } nukeBombs = nukeBombs.filter(b => !b.done); });
// ---- Dibujo ----
const easeOut = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
function drawNukes(){
  const now = performance.now(), [x0, y0, x1, y1] = visibleRect();
  // Yacimientos de uranio, cuando alguien sabe verlos: rocas con un brillo verdoso que late
  if (nukeKnown()) for (const d of uraniumDeposits()) {
    const x = (d.i % W) * T + 2, y = ((d.i / W) | 0) * T + 2; if (x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) continue;
    if (d.mine != null && world.objs[d.mine]) { const mx = (d.mine % W) * T + 2, my = ((d.mine / W) | 0) * T - 26; trefoil(mx, my, 5); continue; }
    const p = .5 + .5 * Math.sin(now / 500 + d.i), gl = vctx.createRadialGradient(x, y, 0, x, y, 14); gl.addColorStop(0, `rgba(170,255,90,${.35 + .25 * p})`); gl.addColorStop(1, 'rgba(170,255,90,0)');
    vctx.fillStyle = gl; vctx.fillRect(x - 14, y - 14, 28, 28);
    for (let k = 0; k < 5; k++) { vctx.fillStyle = k % 2 ? '#5a6a4a' : '#8acc50'; vctx.fillRect(x - 5 + ((k * 7) % 10), y - 2 + ((k * 3) % 5), 3, 2); }
  }
  // Zonas radiactivas: un velo amarillo verdoso que late y el símbolo en el centro
  for (const Z of world.rad || []) {
    const x = Z.x * T + 2, y = Z.y * T + 2, R = Z.r * T, L = radLvl(Z); if (x + R < x0 || x - R > x1 || y + R < y0 || y - R > y1) continue;
    const p = .85 + .15 * Math.sin(now / 700 + Z.x), gr = vctx.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(190,255,60,${.42 * L * p})`); gr.addColorStop(.7, `rgba(150,220,40,${.22 * L * p})`); gr.addColorStop(1, 'rgba(150,220,40,0)');
    vctx.fillStyle = gr; vctx.beginPath(); vctx.arc(x, y, R, 0, Math.PI * 2); vctx.fill();
    vctx.save(); vctx.setLineDash([6, 5]); vctx.lineDashOffset = -now / 120; vctx.strokeStyle = `rgba(240,210,30,${.75 * Math.min(1, L * 2)})`; vctx.lineWidth = 1.5; vctx.beginPath(); vctx.arc(x, y, R * .8, 0, Math.PI * 2); vctx.stroke(); vctx.restore(); // (el borde de la zona prohibida)
    if (L > .15) trefoil(x, y - 6, 9 * Math.min(1, L * 1.5));
    for (let k = 0; k < 10 * L; k++) { const a = h2(k, Z.x, 811) * Math.PI * 2 + now / 4000, rr = h2(k, Z.y, 812) * R * .9, tw = (now / 300 + k) % 3 < 1; if (!tw) continue; vctx.fillStyle = 'rgba(210,255,120,.8)'; vctx.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .7, 1.5, 1.5); }
  }
  // Bombas cayendo (modo dios)
  for (const b of nukeBombs) { const k = Math.min(1, (now - b.t0) / 1400), by = b.y - 260 * (1 - k * k); vctx.fillStyle = '#2a2c30'; vctx.beginPath(); vctx.ellipse(b.x, by, 3, 6, 0, 0, Math.PI * 2); vctx.fill(); vctx.fillStyle = '#e8c040'; vctx.fillRect(b.x - 3, by - 1, 6, 2); vctx.fillStyle = '#2a2c30'; vctx.fillRect(b.x - 4, by - 9, 8, 2); }
  // La nube en forma de hongo
  for (const N of nukes) drawMushroom(N, (now - N.t0) / 1000);
  nukes = nukes.filter(N => (now - N.t0) / 1000 < MUSH_LIFE);
}
// El símbolo de la radiactividad: círculo amarillo con las tres aspas negras
function trefoil(x, y, r){
  vctx.fillStyle = '#f0d020'; vctx.beginPath(); vctx.arc(x, y, r, 0, Math.PI * 2); vctx.fill();
  vctx.fillStyle = '#18181a';
  for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 3; vctx.beginPath(); vctx.moveTo(x, y); vctx.arc(x, y, r * .85, a - .5, a + .5); vctx.closePath(); vctx.fill(); }
  vctx.fillStyle = '#f0d020'; vctx.beginPath(); vctx.arc(x, y, r * .28, 0, Math.PI * 2); vctx.fill(); vctx.fillStyle = '#18181a'; vctx.beginPath(); vctx.arc(x, y, r * .18, 0, Math.PI * 2); vctx.fill();
}
// La nube, hecha de bocanadas de humo con volumen (luz arriba, sombra abajo) que salen del suelo, suben por el tallo y, al
// llegar arriba, se enroscan en el anillo del sombrero (el humo baja por fuera y vuelve a subir por dentro). Cada bocanada
// nace incandescente y se enfría de blanco a amarillo, naranja, rojo oscuro y gris; al final el viento la deshace.
// Antes: el destello, la bola de fuego, la cúpula de condensación que se hincha y se desvanece y el anillo de polvo
// que barre el suelo hasta muy lejos
const MUSH_PAL = [[255, 252, 230], [255, 236, 150], [255, 196, 90], [244, 140, 52], [200, 86, 38], [140, 66, 40], [112, 76, 58], [104, 90, 80], [128, 118, 108], [150, 144, 136]];
const puffSprites = MUSH_PAL.map(([r, g, b]) => {
  const c = document.createElement('canvas'), S = 64; c.width = c.height = S; const x = c.getContext('2d');
  let gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.62, `rgba(${r},${g},${b},.92)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'source-atop'; // el volumen: luz desde arriba a la izquierda, sombra abajo
  gr = x.createRadialGradient(S * .36, S * .3, 0, S * .36, S * .3, S * .42); gr.addColorStop(0, 'rgba(255,255,255,.38)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S);
  gr = x.createRadialGradient(S * .62, S * .78, 0, S * .62, S * .78, S * .5); gr.addColorStop(0, 'rgba(20,10,5,.42)'); gr.addColorStop(1, 'rgba(20,10,5,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S);
  return c;
});
const MUSH_LIFE = 22, CAP_FADE = [9, 7]; // segundos que dura la nube; el sombrero empieza a deshacerse a los 9 s y en 7 más no queda nada
function mushInit(N){
  N.parts = []; N.dust = []; N.last = N.t0;
  const R = Math.random;
  for (let k = 0; k < 300; k++) N.parts.push({ born:k < 50 ? R() * .8 : Math.pow(R(), 1.6) * 9, x:(R() - .5) * 22, y:0, vy:0, th:R() * Math.PI * 2, ph:R() * Math.PI * 2, rr:.25 + R() * .55, sz:.7 + R() * .6, heat:1, st:0, jit:R() });
  for (let k = 0; k < 260; k++) { const a = R() * Math.PI * 2; N.dust.push({ a, sp:.35 + R() * .65, sz:.7 + R() * .9, born:R() * .8 }); }
}
function drawMushroom(N, t){
  if (!N.parts) mushInit(N);
  const now = performance.now(), dt = Math.min(.1, (now - N.last) / 1000); N.last = now;
  const x = N.x, y = N.y, SC = 1.6, Hmax = 185 * SC, wind = t > 8 ? (t - 8) * 2.6 : 0;
  const rise = easeOut(t / 8), capY = y - 24 - Hmax * rise, Rc = (16 + 50 * easeOut(t / 10)) * SC, cx = x + wind;
  const fadeAll = t < MUSH_LIFE - 8 ? 1 : Math.max(0, (MUSH_LIFE - t) / 8), capFade = t < CAP_FADE[0] ? 1 : Math.max(0, 1 - (t - CAP_FADE[0]) / CAP_FADE[1]);
  // La cúpula de condensación: una burbuja blanca que se hincha en un segundo y se desvanece
  if (t < 2.2) { const k = easeOut(t / 1.2), R = 210 * SC * k, a = .5 * Math.max(0, 1 - t / 2.2), g = vctx.createRadialGradient(x, y, R * .55, x, y, R);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.85, `rgba(245,248,255,${a})`); g.addColorStop(1, 'rgba(245,248,255,0)'); vctx.fillStyle = g; vctx.beginPath(); vctx.ellipse(x, y, R, R * .7, 0, 0, Math.PI * 2); vctx.fill(); }
  // La onda de choque: un anillo brillante que corre por el suelo, y detrás el polvo
  if (t < 5) { const k = easeOut(t / 3.6), R = 330 * SC * k, a = Math.max(0, 1 - t / 5);
    vctx.strokeStyle = `rgba(255,250,230,${.85 * a})`; vctx.lineWidth = 4; vctx.beginPath(); vctx.ellipse(x, y, R, R * .6, 0, 0, Math.PI * 2); vctx.stroke();
    vctx.strokeStyle = `rgba(190,150,110,${.55 * a})`; vctx.lineWidth = 14; vctx.beginPath(); vctx.ellipse(x, y, R * .93, R * .56, 0, 0, Math.PI * 2); vctx.stroke(); }
  // El polvo que levanta la onda: bocanadas pardas que salen hacia fuera a ras de suelo y se posan
  for (const d of N.dust) { const tt = t - d.born; if (tt < 0 || tt > 16) continue; const k = easeOut(tt / 4.5), r = 300 * SC * d.sp * k, a = .55 * Math.min(1, tt * 3) * Math.max(0, 1 - tt / 16) * fadeAll;
    if (a < .02) continue; const px = x + Math.cos(d.a) * r + wind * .4, py = y + Math.sin(d.a) * r * .55 - 4, s = (26 + 26 * k) * SC * d.sz;
    vctx.globalAlpha = a * .55; vctx.drawImage(puffSprites[tt < .8 ? 7 : 9], px - s / 2, py - s * .3, s, s * .45); } // (una oleada baja de polvo claro)
  // Las bocanadas del hongo
  const list = [];
  for (const p of N.parts) {
    const age = t - p.born; if (age < 0) continue;
    if (p.h0 == null) p.h0 = p.heat = p.born > 3 ? .6 : 1; // (lo que sale más tarde, ya menos caliente)
    p.heat = Math.max(0, p.heat - dt / (p.st ? 3.5 + p.jit * 2.5 : 1.8 + p.jit * 1.4));
    if (p.st === 0) { // subiendo por el tallo: rápido al principio, frenando al llegar arriba
      const target = capY - y + Rc * .25; p.vy += (-170 * SC - p.vy) * Math.min(1, dt * 2); p.y = Math.max(target, p.y + p.vy * dt);
      p.x *= 1 - dt * .35; // (se juntan en la columna)
      if (p.y <= target + 2) p.st = 1;
      const w = (10 + 8 * (1 - Math.min(1, -p.y / Hmax))) * SC; list.push({ px:x + p.x + Math.sin(age * 3 + p.jit * 9) * 3 + wind * Math.min(1, -p.y / Hmax), py:y + p.y, z:-.5, s:(34 + 16 * p.sz) * SC * (.75 + .5 * Math.min(1, age)) * (1 - .35 * Math.min(1, -p.y / Hmax)), p, w });
    } else { // en el sombrero: girando en el anillo
      p.ph += dt * (1.6 - .9 * rise); p.th += dt * .12;
      const ring = Rc + Math.cos(p.ph) * Rc * .48 * p.rr, px = cx + Math.cos(p.th) * ring, depth = Math.sin(p.th);
      const py = capY + depth * ring * .28 - Math.sin(p.ph) * Rc * .42 * p.rr - (1 - p.rr) * Rc * .25;
      list.push({ px, py, z:depth, s:(34 + 26 * p.sz) * SC * (.9 + .5 * easeOut(t / 14)), p });
    }
  }
  list.sort((a, b) => a.z - b.z || b.py - a.py); // primero lo de atrás y lo de abajo
  for (const L of list) {
    const p = L.p, heat = p.heat * Math.max(0, 1 - t / 14) + (t < 1.5 ? 1 - t / 1.5 : 0), top = L.z < 0 ? .2 : 0; // (lo de arriba y lo de atrás, un poco más claro)
    let ci = heat > .85 ? 0 : heat > .65 ? 1 : heat > .45 ? 2 : heat > .3 ? 3 : heat > .18 ? 4 : heat > .08 ? 5 : t < 16 ? 6 : 7;
    if (ci >= 6 && (L.py < capY - Rc * .2 || top)) ci += 1; // las crestas, más claras (les da el sol)
    const a = Math.min(1, (t - p.born) * 4) * (p.st ? Math.min(fadeAll, capFade) : fadeAll) * (ci >= 7 ? .9 : 1); if (a < .02) continue; // (el sombrero se deshace antes que el tallo)
    const s = L.s * (1 + Math.max(0, t - (p.st ? CAP_FADE[0] : 12)) * .07); // al final se hinchan y se deshacen
    vctx.globalAlpha = a; vctx.drawImage(puffSprites[Math.min(9, ci)], L.px - s / 2, L.py - s / 2, s, s);
  }
  vctx.globalAlpha = 1;
  // El resplandor bajo el sombrero y la columna de fuego, mientras está caliente
  const hot = Math.max(0, 1 - t / 8);
  if (hot > 0) {
    vctx.globalCompositeOperation = 'lighter';
    let g = vctx.createRadialGradient(cx, capY + Rc * .3, 0, cx, capY + Rc * .3, Rc * 1.3); g.addColorStop(0, `rgba(255,150,50,${.55 * hot})`); g.addColorStop(1, 'rgba(255,90,20,0)');
    vctx.fillStyle = g; vctx.beginPath(); vctx.ellipse(cx, capY + Rc * .3, Rc * 1.3, Rc * .6, 0, 0, Math.PI * 2); vctx.fill();
    g = vctx.createLinearGradient(0, y, 0, capY); g.addColorStop(0, `rgba(255,200,90,${.6 * hot})`); g.addColorStop(1, `rgba(255,120,40,${.25 * hot})`);
    vctx.fillStyle = g; vctx.fillRect(x - 7 * SC + wind * .5, capY + Rc * .3, 14 * SC, y - capY - Rc * .3);
    vctx.globalCompositeOperation = 'source-over';
  }
  // La bola de fuego del principio, a ras de suelo, que se levanta y se convierte en el sombrero
  if (t < 3) { const k = easeOut(t / .5), R = (14 + 60 * k) * SC * (1 - t / 6), a = Math.max(0, 1 - t / 3), by = y - R * .7 - (y - capY) * Math.min(1, t / 3) * .5;
    const fb = vctx.createRadialGradient(x, by, 0, x, by, R); fb.addColorStop(0, `rgba(255,255,255,${a})`); fb.addColorStop(.45, `rgba(255,240,170,${a})`); fb.addColorStop(.8, `rgba(255,140,40,${a * .8})`); fb.addColorStop(1, 'rgba(255,80,20,0)');
    vctx.fillStyle = fb; vctx.beginPath(); vctx.arc(x, by, R, 0, Math.PI * 2); vctx.fill(); }
}
// El destello que ciega la pantalla y, después, el cielo teñido de naranja unos segundos (en tiempo real)
function drawNukeFlash(){
  if (!nukeFlashT) return;
  const k = (performance.now() - nukeFlashT) / 1000; if (k > 7) return;
  const m = vctx.getTransform(); vctx.setTransform(1, 0, 0, 1, 0, 0);
  const white = k < .2 ? 1 : Math.max(0, 1 - (k - .2) / 1.8), orange = k < .4 ? 0 : Math.max(0, .32 * (1 - (k - .4) / 6.6));
  if (orange > 0) { vctx.fillStyle = `rgba(255,120,40,${orange})`; vctx.fillRect(0, 0, view.width, view.height); }
  if (white > 0) { vctx.fillStyle = `rgba(255,252,235,${white * .97})`; vctx.fillRect(0, 0, view.width, view.height); }
  vctx.setTransform(m);
  if (k < 4) shake = Math.max(shake || 0, 14 * (1 - k / 4)); // (la tierra tiembla un buen rato)
}
{ const base = drawMeteors; drawMeteors = function(t){ base.apply(this, arguments); drawNukes(); }; }
// Misil con cabeza nuclear: banda amarilla y negra
{ const base = drawMissiles; drawMissiles = function(now){ base.apply(this, arguments); for (const m of missiles) if (m.nuke && m.phase === 'vuela') trefoil(m.x, m.y - 8, 3); }; }
