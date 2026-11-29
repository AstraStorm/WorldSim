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
  const KILL = 22, BLAST = 32;
  for (let k = 0; k < 6; k++) snd('boom', x, y, 3 - k * .3);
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
  nukes = nukes.filter(N => (now - N.t0) / 1000 < 75);
}
// El símbolo de la radiactividad: círculo amarillo con las tres aspas negras
function trefoil(x, y, r){
  vctx.fillStyle = '#f0d020'; vctx.beginPath(); vctx.arc(x, y, r, 0, Math.PI * 2); vctx.fill();
  vctx.fillStyle = '#18181a';
  for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 3; vctx.beginPath(); vctx.moveTo(x, y); vctx.arc(x, y, r * .85, a - .5, a + .5); vctx.closePath(); vctx.fill(); }
  vctx.fillStyle = '#f0d020'; vctx.beginPath(); vctx.arc(x, y, r * .28, 0, Math.PI * 2); vctx.fill(); vctx.fillStyle = '#18181a'; vctx.beginPath(); vctx.arc(x, y, r * .18, 0, Math.PI * 2); vctx.fill();
}
// La nube: bola de fuego blanca → naranja; la onda expansiva por el suelo; el tallo que sube; el sombrero que se ensancha,
// gira sobre sí mismo (el anillo de humo) y se oscurece; el anillo de condensación; y al final el viento se la lleva
function drawMushroom(N, t){
  const x = N.x, y = N.y, S = 1.25; // (tamaño en píxeles de mundo: el hongo llega a unos 230 de alto)
  // Onda expansiva y polvo por el suelo
  if (t < 4) { const k = easeOut(t / 3), R = 160 * S * k; vctx.strokeStyle = `rgba(255,255,240,${.7 * (1 - t / 4)})`; vctx.lineWidth = 3; vctx.beginPath(); vctx.ellipse(x, y, R, R * .62, 0, 0, Math.PI * 2); vctx.stroke();
    vctx.strokeStyle = `rgba(200,170,130,${.5 * (1 - t / 4)})`; vctx.lineWidth = 6; vctx.beginPath(); vctx.ellipse(x, y, R * .85, R * .52, 0, 0, Math.PI * 2); vctx.stroke(); }
  if (t > .5 && t < 40) { const k = easeOut((t - .5) / 12), R = (40 + 70 * k) * S, a = .45 * Math.min(1, (40 - t) / 15);
    const g = vctx.createRadialGradient(x, y, R * .2, x, y, R); g.addColorStop(0, `rgba(150,120,95,${a})`); g.addColorStop(1, 'rgba(150,120,95,0)'); vctx.fillStyle = g; vctx.beginPath(); vctx.ellipse(x, y, R, R * .45, 0, 0, Math.PI * 2); vctx.fill(); }
  const fade = t < 30 ? 1 : Math.max(0, 1 - (t - 30) / 45), drift = t > 14 ? (t - 14) * 1.6 : 0; if (fade <= 0) return;
  const rise = easeOut(t / 9), H = 210 * S * rise, capR = (16 + 52 * easeOut(t / 11)) * S, cx = x + drift, capY = y - 18 - H, hot = Math.max(0, 1 - t / 7);
  const col = (k, a) => { const r = Math.round(255 * hot + (120 + k * 40) * (1 - hot)), g = Math.round((200 - 90 * (1 - hot)) * hot + (100 + k * 30) * (1 - hot)), b = Math.round(120 * hot * (1 - k) + (85 + k * 25) * (1 - hot)); return `rgba(${r},${g},${b},${a * fade})`; };
  // El tallo: más ancho abajo, con la columna de fuego dentro al principio
  if (t > .4) { const top = capY + capR * .5, wB = (14 + 10 * rise) * S, wT = (7 + 6 * rise) * S;
    vctx.fillStyle = col(.2, .85); vctx.beginPath(); vctx.moveTo(x - wB, y); vctx.quadraticCurveTo(x - wT * 1.4, (y + top) / 2, cx - wT, top); vctx.lineTo(cx + wT, top); vctx.quadraticCurveTo(x + wT * 1.4, (y + top) / 2, x + wB, y); vctx.closePath(); vctx.fill();
    if (hot > 0) { vctx.fillStyle = `rgba(255,190,80,${.8 * hot * fade})`; vctx.fillRect(cx - wT * .4, top, wT * .8, y - top); }
    for (let k = 0; k < 7; k++) { const py = y - (y - top) * (k / 7) - ((t * 25 + k * 13) % ((y - top) / 7 + 1)), w = wT + (wB - wT) * (1 - k / 7); vctx.fillStyle = col(.35, .35); vctx.beginPath(); vctx.arc(x + (cx - x) * (1 - (py - top) / Math.max(1, y - top)) + Math.sin(k + t) * 2, py, w * .7, 0, Math.PI * 2); vctx.fill(); }
  }
  // El anillo de condensación (de 3 a 10 s), a media altura del tallo
  if (t > 3 && t < 12) { const a = Math.sin((t - 3) / 9 * Math.PI) * .55 * fade, ry = y - H * .45, rr = capR * 1.25; vctx.strokeStyle = `rgba(245,248,255,${a})`; vctx.lineWidth = 3 * S; vctx.beginPath(); vctx.ellipse(x + drift * .5, ry, rr, rr * .25, 0, 0, Math.PI * 2); vctx.stroke(); }
  // El sombrero: bocanadas que giran en torno a un anillo (el humo da la vuelta por fuera y vuelve a subir por dentro)
  const puffs = 16, roll = t * .9;
  for (let k = 0; k < puffs; k++) {
    const a = k / puffs * Math.PI * 2 + roll * .15, ring = Math.sin(a + roll), px = cx + Math.cos(a) * capR * .78, py = capY + Math.sin(a) * capR * .26 + ring * capR * .12, pr = capR * (.36 + .1 * h2(k, N.seed | 0, 821));
    const shade = .5 + .5 * Math.sin(a); vctx.fillStyle = col(shade, .9); vctx.beginPath(); vctx.arc(px, py, pr, 0, Math.PI * 2); vctx.fill();
  }
  const g = vctx.createRadialGradient(cx, capY - capR * .2, capR * .1, cx, capY, capR * 1.05);
  g.addColorStop(0, hot > .2 ? `rgba(255,255,220,${.95 * fade})` : col(.9, .95)); g.addColorStop(.6, col(.55, .9)); g.addColorStop(1, col(.2, 0));
  vctx.fillStyle = g; vctx.beginPath(); vctx.ellipse(cx, capY - capR * .1, capR * 1.05, capR * .62, 0, 0, Math.PI * 2); vctx.fill();
  if (hot > 0) { vctx.fillStyle = `rgba(255,140,40,${.55 * hot * fade})`; vctx.beginPath(); vctx.ellipse(cx, capY + capR * .25, capR * .8, capR * .22, 0, 0, Math.PI * 2); vctx.fill(); } // el resplandor de debajo
  // La bola de fuego del principio (antes de subir)
  if (t < 2.5) { const k = easeOut(t / .6), R = (8 + 30 * k) * S, a = 1 - t / 2.5, fb = vctx.createRadialGradient(x, y - R * .6, 0, x, y - R * .6, R);
    fb.addColorStop(0, `rgba(255,255,255,${a})`); fb.addColorStop(.5, `rgba(255,230,140,${a})`); fb.addColorStop(1, `rgba(255,120,30,${a * .3})`); vctx.fillStyle = fb; vctx.beginPath(); vctx.arc(x, y - R * .6, R, 0, Math.PI * 2); vctx.fill(); }
}
// El destello que ciega toda la pantalla (en tiempo real: también se ve con el juego en pausa)
function drawNukeFlash(){
  if (nukeFlash <= 0) return;
  const k = (performance.now() - nukeFlashT) / 1000; nukeFlash = k < .15 ? 1 : Math.max(0, 1 - (k - .15) / 1.6);
  if (nukeFlash <= 0) return;
  const m = vctx.getTransform(); vctx.setTransform(1, 0, 0, 1, 0, 0);
  vctx.fillStyle = `rgba(255,252,235,${nukeFlash * .95})`; vctx.fillRect(0, 0, view.width, view.height);
  vctx.setTransform(m);
}
{ const base = drawMeteors; drawMeteors = function(t){ base.apply(this, arguments); drawNukes(); }; }
// Misil con cabeza nuclear: banda amarilla y negra
{ const base = drawMissiles; drawMissiles = function(now){ base.apply(this, arguments); for (const m of missiles) if (m.nuke && m.phase === 'vuela') trefoil(m.x, m.y - 8, 3); }; }
