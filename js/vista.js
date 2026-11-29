// World Sim · Cámara, zoom y dibujo de cada fotograma
// ================= Vista =================
const stage = document.getElementById('stage'), view = document.getElementById('view');
let vctx = view.getContext('2d'); // se cambia un momento para pintar capas en caché
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let zoom = 1, offX = 0, offY = 0, cw = 0, ch = 0, needFit = true, mouse = null;

// El mapa siempre llena la vista: zoom mínimo "cubrir" y la cámara no puede salirse de los bordes
const minZoom = () => Math.max(cw / PW, ch / PH);
function clampView(){
  zoom = clamp(zoom, minZoom(), 16);
  offX = clamp(offX, cw - PW * zoom, 0);
  offY = clamp(offY, ch - PH * zoom, 0);
}
function fit(){
  zoom = minZoom();
  offX = (cw - PW * zoom) / 2; offY = (ch - PH * zoom) / 2;
}
function zoomAt(sx, sy, nz){
  nz = clamp(nz, minZoom(), 16);
  offX = sx - (sx - offX) * (nz / zoom); offY = sy - (sy - offY) * (nz / zoom);
  zoom = nz;
}
function centerOn(px, py, z){ if (!isFinite(px) || !isFinite(py) || !isFinite(z)) return; zoom = z; offX = cw / 2 - px * zoom; offY = ch / 2 - py * zoom; }

function drawAir(t){} // (lo amplían los módulos de lo que vuela)
let liveQ = []; // lo que se pinta en vivo en el suelo (aspas, balancines, silos...): por altura, intercalado con la gente
const topLayer = { cv:document.createElement('canvas'), x:null, k:'', t:-1 }; topLayer.x = topLayer.cv.getContext('2d');
// Pinta un lienzo del tamaño de la pantalla tal cual, sin la transformación de la cámara
function pixBlit(cv){ const m = vctx.getTransform(); vctx.setTransform(1, 0, 0, 1, 0, 0); vctx.drawImage(cv, 0, 0); vctx.setTransform(m); }
// Capas de píxeles: de lejos, los miles de puntitos y flechas de la gente se escriben directamente en un búfer del
// tamaño de la pantalla (una sola subida por fotograma) en vez de miles de trazos sueltos
const pixFast = () => zoom < WAVE_ZOOM && (window.devicePixelRatio || 1) === 1 && !window.PIX_OFF;
function pixLayer(L){ const w = view.width, h = view.height; if (!L.cv) { L.cv = document.createElement('canvas'); L.x = L.cv.getContext('2d'); }
  if (L.w !== w || L.h !== h) { L.cv.width = w; L.cv.height = h; L.img = L.x.createImageData(w, h); L.buf = new Uint32Array(L.img.data.buffer); L.w = w; L.h = h; } else L.buf.fill(0); return L; }
function pixFlush(L){ L.x.putImageData(L.img, 0, 0); pixBlit(L.cv); L.t = performance.now(); L.k = pixKey(); }
// (los puntitos y las flechas se rehacen unas 11 veces por segundo; entre medias, si la cámara no se ha movido, se reutilizan)
const PIX_REFRESH = 90, pixKey = () => `${view.width}x${view.height}|${zoom}|${Math.round(offX)}|${Math.round(offY)}`;
const pixReuse = L => L.cv && L.k === pixKey() && performance.now() - L.t < PIX_REFRESH && !window.PIX_LIVE;
const cssU32C = new Map(); let cssCtx = null;
function cssU32(c){ let u = cssU32C.get(c); if (u !== undefined) return u;
  if (!cssCtx) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; cssCtx = cv.getContext('2d', { willReadFrequently:true }); }
  cssCtx.clearRect(0, 0, 1, 1); cssCtx.fillStyle = '#000'; cssCtx.fillStyle = c; cssCtx.fillRect(0, 0, 1, 1); const d = cssCtx.getImageData(0, 0, 1, 1).data;
  u = ((d[3] << 24) | (d[2] << 16) | (d[1] << 8) | d[0]) >>> 0; cssU32C.set(c, u); return u; }
// La flecha de cada color, ya pintada (los mismos trazos que la de siempre), como píxeles
const arrowSpr = new Map();
function arrowSprite(A){ let s = arrowSpr.get(A.key); if (s) return s;
  const cv = document.createElement('canvas'); cv.width = 15; cv.height = 12; const x = cv.getContext('2d', { willReadFrequently:true }), ax = 7.5, ay = 9.5, c = A.c;
  x.fillStyle = 'rgba(0,0,0,.8)'; x.beginPath(); x.moveTo(ax - 6.5, ay - 8.5); x.lineTo(ax + 6.5, ay - 8.5); x.lineTo(ax, ay + 1.5); x.closePath(); x.fill();
  x.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; x.beginPath(); x.moveTo(ax - 4.5, ay - 7); x.lineTo(ax + 4.5, ay - 7); x.lineTo(ax, ay - 1); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(ax - 3.5, ay - 7, 7, 1.2);
  s = { d:new Uint32Array(x.getImageData(0, 0, 15, 12).data.buffer.slice(0)), w:15, h:12 }; arrowSpr.set(A.key, s); return s; }
const arrowLayer = {};
const FAR_REFRESH = 450; // ms entre repintados de la capa de lejos (si la cámara no se mueve)
const farLayer = { cv:document.createElement('canvas'), x:null, bk:document.createElement('canvas'), bx:null, k:'', t:0, n:0, ph:0, dirty:false }; farLayer.x = farLayer.cv.getContext('2d'); farLayer.bx = farLayer.bk.getContext('2d');
function drawArrows(t){
  // Flecha sobre cada aldeano para encontrarlo a cualquier zoom, del color de su nación (con borde dorado si la cámara lo sigue)
  const natCol = new Map(), colOf = v => { let c = natCol.get(v.vid); if (!c) { const g = villageById(v.vid); c = g ? villageColor(nationOf(g)) : [255, 255, 255]; natCol.set(v.vid, c); } return c; };
  // (agrupadas por color: un solo trazado para todas las flechas de cada nación, en vez de cientos)
  const pixA = pixFast(), reuseA = pixA && pixReuse(arrowLayer), PA = pixA && !reuseA ? pixLayer(arrowLayer) : null, arrowsBy = new Map(), arrowOfVid = new Map(), arrowCell = new Set(), crowd = villagers.length > 600, nowA = performance.now(), cell = zoom < WAVE_ZOOM && villagers.length > 1500 ? 8 : 6; // (con miles de vecinos, una flecha por color y por hueco de 6 px: se pisaban unas a otras igual)
  if (reuseA) pixBlit(arrowLayer.cv);
  for (const v of reuseA ? (follow ? [follow] : []) : villagers) { // (reutilizando, solo la del que se sigue)
    if (v.appear < .25 || v.dead || v.away || (v.sleep && v.home != null) || (zoom >= 4 && v !== follow) || (zoom >= 2 && v !== follow && v.task && v.task.k === 'asalto')) continue;
    let vx = v.x, vy = v.y; if (v._ln > 0) { const f = (nowA - v._lt) / v._ln; if (f >= 0 && f < 1) { vx = v._lx + (v.x - v._lx) * f; vy = v._ly + (v.y - v._ly) * f; } } // (deslizado entre turnos: sociedad.js)
    const sx = offX + vx * zoom, sy = offY + (vy - 8) * zoom - 4 - (reduceMotion ? 0 : Math.abs(Math.sin(t / 300)) * 3);
    if (sx < -10 || sy < -10 || sx > cw + 10 || sy > ch + 10) continue;
    if (v === follow) { const c = colOf(v); vctx.fillStyle = '#e9b949'; vctx.beginPath(); vctx.moveTo(sx - 6.5, sy - 8.5); vctx.lineTo(sx + 6.5, sy - 8.5); vctx.lineTo(sx, sy + 1.5); vctx.fill();
      vctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; vctx.beginPath(); vctx.moveTo(sx - 4.5, sy - 7); vctx.lineTo(sx + 4.5, sy - 7); vctx.lineTo(sx, sy - 1); vctx.fill(); continue; }
    let A = arrowOfVid.get(v.vid); if (!A) { const c = colOf(v), key = c.join(','); A = arrowsBy.get(key); if (!A) arrowsBy.set(key, A = { out:new Path2D(), inn:new Path2D(), hi:new Path2D(), c, key, n:arrowsBy.size }); arrowOfVid.set(v.vid, A); } // (el grupo de color, por pueblo: sin crear textos por persona)
    if (crowd) { const ck = (A.n * 4096 + Math.floor(sy / cell) + 64) * 4096 + Math.floor(sx / cell) + 64; if (arrowCell.has(ck)) continue; arrowCell.add(ck); }
    if (pixA) { // (en píxeles: solo se pisan los que tapa la flecha)
      const S = arrowSprite(A), x0 = Math.round(sx - 7.5), y0 = Math.round(sy - 9.5), B = PA.buf, w = PA.w; if (x0 < 0 || y0 < 0 || x0 + S.w > w || y0 + S.h > PA.h) continue;
      for (let yy = 0, k = 0; yy < S.h; yy++) { let o = (y0 + yy) * w + x0; for (let xx = 0; xx < S.w; xx++, k++, o++) { const p = S.d[k]; if (p >>> 24) B[o] = p; } }
      continue; }
    A.out.moveTo(sx - 6.5, sy - 8.5); A.out.lineTo(sx + 6.5, sy - 8.5); A.out.lineTo(sx, sy + 1.5); A.out.closePath();
    A.inn.moveTo(sx - 4.5, sy - 7); A.inn.lineTo(sx + 4.5, sy - 7); A.inn.lineTo(sx, sy - 1); A.inn.closePath();
    A.hi.rect(sx - 3.5, sy - 7, 7, 1.2);
  }
  if (pixA && !reuseA) pixFlush(PA);
  vctx.fillStyle = 'rgba(0,0,0,.8)'; for (const A of arrowsBy.values()) vctx.fill(A.out);
  for (const A of arrowsBy.values()) { vctx.fillStyle = `rgb(${A.c[0]},${A.c[1]},${A.c[2]})`; vctx.fill(A.inn); }
  vctx.fillStyle = 'rgba(255,255,255,.55)'; for (const A of arrowsBy.values()) vctx.fill(A.hi);
}
function draw(t){
  if (!world || !cw || busy) return;
  liveQ = [];
  if (needFit) { fit(); needFit = false; }
  clampView();
  const dpr = window.devicePixelRatio || 1;
  vctx.setTransform(1, 0, 0, 1, 0, 0);
  vctx.fillStyle = `rgb(${DEEP_C})`;
  vctx.fillRect(0, 0, view.width, view.height);
  vctx.imageSmoothingEnabled = false;
  // Desplazamiento redondeado a píxel de pantalla: evita que los píxeles tiemblen al mover la cámara
  // Temblor de cámara durante los terremotos
  const jx = shake && !reduceMotion ? (Math.random() - .5) * shake * 2 : 0, jy = shake && !reduceMotion ? (Math.random() - .5) * shake * 2 : 0;
  vctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, Math.round(dpr * (offX + jx)), Math.round(dpr * (offY + jy)));
  // De lejos (sin oleaje), el terreno, los edificios y sus detalles (banderas, llamas, farolas, barcas...) se pintan en una
  // capa del tamaño de la pantalla que se rehace unas 4 veces por segundo o al mover la cámara; los aldeanos, los animales,
  // la noche y el tiempo siguen yendo en cada fotograma. Con miles de vecinos eran más de 10.000 trazos por fotograma
  const farC = zoom < WAVE_ZOOM && !window.FAR_OFF, farK = farC ? `${view.width}x${view.height}|${zoom}|${Math.round(dpr * (offX + jx))}|${Math.round(dpr * (offY + jy))}` : '';
  const mainCtx = vctx, camT = () => vctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, Math.round(dpr * (offX + jx)), Math.round(dpr * (offY + jy)));
  const part1 = () => {
  // Orden: terreno → agua animada → árboles y rocas → aldeanos
  vctx.drawImage(terrain, 0, 0);
  if (waveImg && !reduceMotion && zoom >= WAVE_ZOOM) { const [a, b, c, d] = visibleRect(); vctx.drawImage(waveCv, a, b, c - a + 1, d - b + 1, a, b, c - a + 1, d - b + 1); } // (muy alejado, las olas no se distinguen: no se pintan)
  drawGlints(t);
  drawWhirls(t);
  drawFish(t);
  drawDrought();
  drawScars();
  drawBurnt();
  drawFires(t, false);
  drawGrass(t);
  drawZones();
  drawPaths();
  drawBridges();
  drawFarms(); drawCemeteries(); drawTracks(); drawSeasonLife(performance.now()); drawFairs(performance.now()); drawIndustry(performance.now()); drawFactoryGround(); drawRuins(performance.now()); drawPrisonCamps(performance.now()); drawCivEvents(performance.now()); drawEmbassies(performance.now()); drawGoldRush(performance.now()); drawAeros();
  drawPens();
  drawVolcFences(); // vallas alrededor de los volcanes (volcanes.js)
  drawWalls();
  drawCracks();
  }, part2 = () => {
  vctx.drawImage(worldCv, 0, 0);
  drawSports(); // los estadios y las piscinas: después de los objetos, con lo que tienen delante encima (deportes.js)
  drawArtFlames(t);
  drawInstFlags(t); // la bandera en los edificios del gobierno (instituciones.js)
  drawFactoryIcons(t); // humo de las chimeneas e iconos de en marcha / parada (fabricas.js)
  drawGateFlags(); // banderas de las puertas de la muralla (defensa.js)
  drawForts(t); // castillos en obras, bandera y gente dentro (castillos.js)
  drawSelBuilding(t); // el edificio elegido, marcado (edificios.js)
  drawCastles(t); // torres de los castillos (fama.js)
  drawMatchBoards(); // marcador con los escudos en los partidos (deportes.js)
  drawRailTraffic(t); // estaciones y trenes, por encima de árboles y edificios (industria.js)
  drawCamps(t);
  drawFires(t, true);
  drawVillageFx(t);
  drawSeasonTint();
    if (farC) { for (const q of campQueue) q.f(); for (const g of villages) if (!g.fireOut && world.objs[g.fy * W + g.fx]) drawCampFlames(g, performance.now()); } // (de lejos, los castillos y hogueras también van en la capa)
  };
  // Se pinta en el lienzo de atrás y luego se intercambia; con la cámara quieta, en dos fotogramas (primero el suelo, luego
  // los edificios) para que ningún fotograma cargue con todo
  const into = (ctx, fn) => { ctx.setTransform(1, 0, 0, 1, 0, 0); vctx = ctx; camT(); try { fn(); } finally { vctx = mainCtx; } };
  if (farC) {
    const F = farLayer, same = farK === F.k && !F.dirty;
    for (const [c, x] of [[F.cv, F.x], [F.bk, F.bx]]) if (c.width !== view.width || c.height !== view.height) { c.width = view.width; c.height = view.height; x.imageSmoothingEnabled = false; }
    const prep = () => { F.bx.setTransform(1, 0, 0, 1, 0, 0); F.bx.clearRect(0, 0, F.bk.width, F.bk.height); F.bx.imageSmoothingEnabled = false; };
    const swap = () => { [F.cv, F.bk] = [F.bk, F.cv]; [F.x, F.bx] = [F.bx, F.x]; F.k = farK; F.t = performance.now(); F.n = 0; F.dirty = false; F.ph = 0; };
    if (!same) { prep(); into(F.bx, part1); into(F.bx, part2); swap(); }
    else if (F.ph === 1) { into(F.bx, part2); swap(); }
    else if (performance.now() - F.t >= FAR_REFRESH && ++F.n >= 4) { prep(); into(F.bx, part1); F.ph = 1; }
    vctx.setTransform(1, 0, 0, 1, 0, 0); vctx.drawImage(F.cv, 0, 0); camT();
  } else { part1(); part2(); }
  drawCorpses(); // antes que los vivos: un animal vivo nunca queda tapado por uno que cae
  drawAnimals(-1);  // se ordenan los animales; se pintan intercalados con los aldeanos, el de más atrás primero
  drawVillagers();
  drawMillSails();
  drawAnimals();
  drawSmoke();
  drawBalloons(t); // por encima de árboles y animales: el globo va por el aire
  drawAir(t); // aviones, cohetes y misiles en vuelo (aviacion.js, espacio.js, misiles.js)
  drawVapor(Math.min(.1, (t - (drawVapor.last || t)) / 1000)); drawVapor.last = t;
  drawSandstorms(t);
  // Volcanes: resplandor del cráter, humo según lo activos que estén y bombas de lava en erupción
  if (!reduceMotion) for (const vo of world.volcanoes) {
    const h = vo.heat; if (h < .08) continue;
    const erupt = vo.state === 'erupcion';
    if (h > .5) {
      vctx.fillStyle = `rgba(255,120,40,${(h - .5) * .45 * (.8 + .2 * Math.sin(t / 150))})`;
      vctx.beginPath(); vctx.arc(vo.x, vo.y, 4 + h * 5 + (vo.kind === 'caldera' ? vo.r * 1.2 : 0), 0, Math.PI * 2); vctx.fill();
    }
    const n = Math.round(3 + h * 12);
    for (let p = 0; p < n; p++) {
      const tt = (t / 1000 * (.25 + h * .2) + p / n) % 1, sz = 1 + Math.floor(tt * (3 + h * 4));
      const x = Math.round(vo.x + Math.sin(tt * 5 + p) * (2 + h * 3) * tt + tt * 12 - sz / 2), y = Math.round(vo.y - 3 - tt * (20 + h * 40));
      const g = (erupt ? 50 : 80) + tt * 80 | 0;
      vctx.fillStyle = `rgba(${g},${g},${g + 4},${(1 - tt) * (.3 + h * .4)})`;
      vctx.fillRect(x, y, sz, sz);
    }
    for (const b of vo.bombs) {
      if (b.big) { drawLavaBomb(b, t); continue; } // (volcanes.js)
      const life = 1 - b.life / 1.8;
      vctx.fillStyle = `rgba(255,${180 - b.life * 60 | 0},60,${life})`;
      vctx.fillRect(Math.round(b.x), Math.round(b.y), 2, 2);
      vctx.fillStyle = `rgba(255,120,40,${life * .5})`;
      vctx.fillRect(Math.round(b.x - b.vx * .04), Math.round(b.y - b.vy * .04), 1, 1);
    }
  }
  // Nube de ceniza gris oscura de las erupciones
  for (const p of ash) {
    const a = (1 - p.life / p.max) * .55 * Math.min(1, p.life * 3), s = Math.round(p.r), x = Math.round(p.x), y = Math.round(p.y);
    vctx.fillStyle = `rgba(${p.g},${p.g},${p.g + 3},${a})`;
    vctx.fillRect(x - (s >> 1), y - (s / 3 | 0), s, Math.max(1, s * 2 / 3 | 0));
    vctx.fillRect(x - (s / 3 | 0), y - (s >> 1), Math.max(1, s * 2 / 3 | 0), s);
  }
  drawAshClouds(t); // nubes de ceniza tóxica de los volcanes (volcanes.js)
  drawNight();
  drawFireworks(); // fuegos artificiales, que brillan en la noche (devocion.js)
  drawNightLife(t); // farolas, sueños y estrellas fugaces (ambiente.js)
  drawEffects();
  drawQuakes(t);
  drawWeather(t);
  drawMeteors(t); // por encima de las nubes: la roca viene del cielo y la zona marcada tiene que verse
  drawPlates();
  drawHeightmap(t);
  drawThermal(t);
  drawWindmap(t);
  // Rutas, frentes, campamentos y nombres: de lejos, en su capa (se rehace con la de fondo); el texto es de lo que más cuesta
  if (farC && topLayer.k === farLayer.k && topLayer.t === farLayer.t) pixBlit(topLayer.cv);
  else {
    const T0 = topLayer, mainT = vctx;
    if (farC) { if (T0.cv.width !== view.width || T0.cv.height !== view.height) { T0.cv.width = view.width; T0.cv.height = view.height; } T0.k = farLayer.k; T0.t = farLayer.t; const m = vctx.getTransform(); T0.x.setTransform(1, 0, 0, 1, 0, 0); T0.x.clearRect(0, 0, T0.cv.width, T0.cv.height); T0.x.setTransform(m); vctx = T0.x; }
    try { drawTradeRoutes(performance.now()); drawWarLines(performance.now()); drawWarCamps(performance.now()); drawBattlefields(performance.now()); drawVillageNames(); } // (campamentos y marcador: guerra.js)
    finally { if (vctx !== mainT) { vctx = mainT; pixBlit(T0.cv); } }
  }
  if (params.objects) {
    // Destellos sobre los objetos épicos y legendarios
    for (const s of world.rare) {
      if (s.tier < 3) continue;
      const cyc = reduceMotion ? 0 : t / 1100 + s.seed, n = Math.floor(cyc), ph = cyc - n;
      if (!reduceMotion && ph > .55) continue;
      const a = reduceMotion ? .8 : Math.sin(ph / .55 * Math.PI);
      const x = Math.round(s.px + (h2(s.i, n, 1) - .5) * s.w * .7), y = Math.round(s.py - s.h * (.35 + h2(s.i, n, 2) * .5));
      vctx.fillStyle = s.tier === 4 ? `rgba(255,244,190,${a})` : `rgba(236,214,255,${a})`;
      vctx.fillRect(x, y, 1, 1);
      if (a > .55) { vctx.fillRect(x - 1, y, 3, 1); vctx.fillRect(x, y - 1, 1, 3); }
    }
  }
  vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawWarIcons(t); // espadas sobre las peleas y la conquista en porcentaje (estrategia.js)
  if (params.objects && params.markers) {
    // Con el mapa alejado solo se señalan épicos y legendarios, para no llenarlo de rombos
    const minTier = zoom < 1.5 ? 4 : zoom < 3 ? 3 : 2;
    for (const s of world.rare) {
      if (s.tier < minTier) continue;
      const sx = offX + s.px * zoom, sy = offY + (s.py - s.h) * zoom - 7;
      if (sx < -10 || sy < -10 || sx > cw + 10 || sy > ch + 10) continue;
      vctx.fillStyle = 'rgba(0,0,0,.7)';
      vctx.beginPath(); vctx.moveTo(sx, sy - 5); vctx.lineTo(sx + 5, sy); vctx.lineTo(sx, sy + 5); vctx.lineTo(sx - 5, sy); vctx.fill();
      vctx.fillStyle = TIERS[s.tier].c;
      vctx.beginPath(); vctx.moveTo(sx, sy - 3.5); vctx.lineTo(sx + 3.5, sy); vctx.lineTo(sx, sy + 3.5); vctx.lineTo(sx - 3.5, sy); vctx.fill();
    }
  }
  drawArrows(t); // flechas sobre la gente (en su propia función: el motor la optimiza mejor que dentro de draw)
  if (mouse && params.tool !== 'move') {
    const r = brushRadius() + .5;
    vctx.strokeStyle = 'rgba(255,255,255,.85)'; vctx.lineWidth = 1.5;
    vctx.beginPath(); vctx.arc(mouse.x, mouse.y, Math.max(3, r * T * zoom), 0, Math.PI * 2); vctx.stroke();
  }
  drawPressure(t);
  drawPlateArrows();
  drawQuakeLabels();
  if (flash > 0) { vctx.fillStyle = `rgba(230,238,255,${flash})`; vctx.fillRect(0, 0, cw, ch); } // relámpago
  if (typeof drawNukeFlash === 'function') drawNukeFlash(); // el destello de la bomba atómica (nuclear.js)
}
// Ciclo de cada volcán: dormido → activo (humea) → a veces erupción → activo → dormido…
let lastNotice = -1e9, noticeTarget = null, noticeTimer = 0;
const DISASTER_NOTICES = [[/huracán/, 'huracan', 60], [/tornado/, 'tornado', 35], [/tromba/, 'tromba', 30], [/torbellino/, 'remolino', 30], [/tsunami/, 'tsunami', 70], [/Terremoto/, 'terremoto', 55],
  [/erupción/, 'volcan', 70], [/Ha caído .*meteorito/, 'meteorito', 90], [/Se acerca .*meteorito/, 'cometa', 140], [/tormenta de arena/, 'arena', 40],
  [/sequía en una región/, 'seca', 40], [/declarado un incendio/, 'fuegoMonte', 25], [/calentarse/, 'calentamiento', 0], [/enfriarse/, 'enfriamiento', 0]];
let inDisaster = false;
function nearDisaster(cause, px, py, R){
  if (typeof villages === 'undefined' || inDisaster) return;
  inDisaster = true;
  try { for (const g of villages) if (popOf(g) && (!R || px == null || Math.hypot(g.fx - px / T, g.fy - py / T) < R)) misfortune(g, cause); } finally { inDisaster = false; }
}
function notify(text, target){
  if (typeof villages !== 'undefined') for (const g of villages) if (text.includes(g.name)) { (g.log ||= []).push({ d:Math.floor(yearT / DAY_LEN) + 1, txt:text }); if (g.log.length > 60) g.log.shift(); }
  if (!inDisaster) for (const [re, cause, R] of DISASTER_NOTICES) if (re.test(text)) { setTimeout(() => nearDisaster(cause, target && target.x, target && target.y, R), 1200); break; }
  pushToast(text, target);
}
// ---- Avisos: tarjetas apiladas por tipo, que duran más si son importantes; y la crónica con todo lo que ha pasado ----
const TOAST_KIND = [
  ['war', /guerra|ataca|saque|conquist|Emboscada|rechaz|asalto|marchan a atacar|arrasada/],
  ['pol', /lecciones|golpe|Golpe|evoluci|Manifest|se corona|régimen|teocracia|Socialista|socialismo|imperio|independiza|partidos|se une por las buenas|escinden|dinastía|hereda la corona|soldados? carga|detiene|cede ante/],
  ['eco', /moneda|banco|precios|Bancarrota|nflación|Flujo|presta|mercado|caravana|trueque/],
  ['dip', /firman|alianza|Alianza|Pacto|Liga|Tratado|Coalición|Concordia|abandona|diplomático|ahora son|se han encontrado|se disuelve/],
  ['rel', /dios|diosa|ritual|templo|venerar|sacrific|ofrenda|plaza sagrada|sacerdotes/],
  ['dis', /tormenta|tornado|huracán|terremoto|volcán|meteorito|incendio|fuego|inunda|tsunami|sequía|helada|tromba|torbellino|erupción|derrumbado|derruid/],
  ['death', /muere|Murió|ha muerto|extinguido|ejecutados/]
];
const TOAST_TITLE = { war:'Guerra', pol:'Política', eco:'Economía', dip:'Diplomacia', rel:'Religión', dis:'Catástrofe', death:'Muerte', misc:'Noticia', sys:'Partidas' };
const TOAST_BIG = /declara la guerra|conquista|Triunfa|Golpe de estado|Revolución|extinguido|arrasada|Bancarrota|firman la paz|teocracia|República Socialista|imperio|independiza|entra en la guerra|rechazan el ataque|se corona/;
let chronicle = [], toastSeq = 0, chronUnread = 0, lastToastT = -1e9;
const kindOf = t => (TOAST_KIND.find(([, re]) => re.test(t)) || ['misc'])[0];
// Avisos del propio juego (guardar, cargar…): se ven siempre, pero no son historia del mundo (ni crónica ni diario de los pueblos)
function sysToast(text){ pushToast(text, null, 'sys'); }
// Lo de cada día (rituales, visitas, compras, caravanas, mensajeros...): solo en el diario de cada pueblo, para que la
// crónica guarde lo que cambia el mundo y no se llene en unas horas
const ROUTINE = /firman una? (pacto de no agresión|acuerdo comercial|libre circulación|acuerdo de cooperación científica|acuerdo de intercambio cultural)|celebran un ritual|^Un diplomático de .+ visita|^El gobierno de .+ compra|^Una caravana de .+ llega|abre la oficina|creen que (la|el|los|las|tantos)|^El agua ha apagado la hoguera|renuevan un|intercambian sus|^Llega a .+ un mensajero|aprenden a |escribe «|se ha podrido|declaran festivo|quieren levantar|empiezan a coser|^El globo comercial|se ponen a rezar|llega a .+ en visita oficial|vuelven a tener/;
function pushToast(text, target, sys){
  if (!sys && ROUTINE.test(text) && !TOAST_BIG.test(text)) return;
  const kind = sys || kindOf(text), big = TOAST_BIG.test(text), box = $('toasts');
  if (big) snd(/guerra|Golpe|Revolución|conquista/.test(text) ? 'horn' : 'bell');
  if (!sys) chronicle.push({ d:Math.floor(yearT / DAY_LEN) + 1, text, kind, target }); if (chronicle.length > 400) chronicle.shift(); // (con la rutina fuera, cabe más historia)
  if ($('chron') && !$('chron').hidden) renderChronicle();
  if (!box) return;
  const btn = $('chronBtn'); if (btn && $('chron').hidden && !sys) { chronUnread++; btn.dataset.n = chronUnread > 99 ? '99+' : chronUnread; }
  // Solo salen arriba los importantes y, de los demás, uno cada pocos segundos (todo queda en la crónica)
  const now = performance.now();
  if (!big && !['war', 'dis', 'pol', 'dip', 'sys'].includes(kind)) return;
  if (!big && !sys) { if (now - lastToastT < 6000) return; lastToastT = now; }
  for (const el of box.children) if (el.dataset.txt === text) { el.remove(); break; } // el mismo aviso repetido: solo una vez
  const el = document.createElement('div'); el.className = `toast ${kind}${big ? ' big' : ''}`; el.dataset.txt = text; el.dataset.id = ++toastSeq;
  el.innerHTML = `<div class="tk"><span class="tt">${TOAST_TITLE[kind]}</span><span class="td">día ${Math.floor(yearT / DAY_LEN) + 1}</span></div><div class="tx"></div>
    <div class="tb">${target ? '<button class="go">Ver</button>' : ''}<button class="cl" aria-label="Cerrar aviso">×</button></div>`;
  el.querySelector('.tx').textContent = text;
  if (target) el.querySelector('.go').onclick = () => { setFollow(null); centerOn(target.x, target.y - 10, Math.max(zoom, 5)); el.remove(); };
  el.querySelector('.cl').onclick = () => el.remove();
  let left = big ? 14000 : 8000, t0 = performance.now(), timer = 0;
  const arm = () => { t0 = performance.now(); timer = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, left); };
  el.onmouseenter = () => { clearTimeout(timer); left -= performance.now() - t0; }; el.onmouseleave = () => { left = Math.max(left, 2500); arm(); };
  box.prepend(el); arm();
  // Como mucho 4 a la vez: se van primero los menos importantes y más viejos
  while (box.children.length > 2) { const kids = [...box.children].reverse(), drop = kids.find(k => !k.classList.contains('big')) || kids[0]; drop.remove(); }
}
function renderChronicle(){
  const el = $('chron'), f = el.dataset.f || 'all';
  const list = chronicle.filter(c => f === 'all' || c.kind === f).slice(-80).reverse();
  el.querySelector('.cl-list').innerHTML = list.map((c, k) => `<li class="${c.kind}"><span class="d">día ${c.d}</span><span class="txt">${esc(c.text)}</span>${c.target ? `<button data-ci="${chronicle.indexOf(c)}">Ver</button>` : ''}</li>`).join('') || '<li class="empty">Aún no ha pasado nada</li>';
  for (const b of el.querySelectorAll('.cl-f button')) b.classList.toggle('on', b.dataset.f === f);
}

// ---- Coladas de lava vivas: avanzan casilla a casilla, se paran, se enfrían y quedan como roca volcánica ----
let ash = [];
function flowPath(v, lenK = 1, spK = 1){ // (lenK, spK: más larga y rápida en los volcanes en escudo; volcanes.js)
  const { e } = world, path = [], seen = new Set();
  const a = Math.random() * Math.PI * 2, rr = v.r * v.crater + .8;
  let x = Math.round(v.cx + Math.cos(a) * rr), y = Math.round(v.cy + Math.sin(a) * rr), water = -1;
  const len = Math.round(v.r * (.5 + Math.random() * 1.3) * lenK) + 2; // cada colada llega hasta donde le toca
  for (let s = 0; s < len; s++) {
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) break;
    const j = y * W + x;
    if (WATER[world.biome[j]]) { water = j; break; }
    path.push(j); seen.add(j);
    let bx = -1, by = -1, be = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const n = (y + dy) * W + x + dx; if (seen.has(n)) continue;
      const val = e[n] + Math.random() * .006;
      if (val < be) { be = val; bx = x + dx; by = y + dy; }
    }
    if (bx < 0) break;
    x = bx; y = by;
  }
  return { path, head:0, acc:0, speed:(.6 + Math.random() * .7) * spK, water };
}
function igniteTile(i, v){
  if (world.biome[i] === B.LAVA) return;
  const x = i % W, y = (i / W) | 0;
  lavaHitsBuildings(i); // los edificios que pilla, arden (volcanes.js)
  if (world.objs[i]) { if (!fallObj(i, true)) addEffect(x * T + 2, y * T + 3, 'poof'); world.objs[i] = null; buildRareList(); } // la lava quema lo que pilla
  world.lavaT[i] = 1; world.volc[i] = 3; world.vid[i] = v.id;
  world.lavaTiles.set(i, { born:performance.now(), v, cool:30 + Math.random() * 25 });
  world.biome[i] = classify(i);
  paintRegion(x - 1, y - 1, x + 1, y + 1); composeRegion(x - 7, y - 11, x + 7, y + 12);
  // La colada puede prender la hierba y los árboles de los lados
  for (const n of nb4i(i)) if (world.biome[n] !== B.LAVA) ignite(n, .12);
}
function solidify(i){
  world.lavaT[i] = 0; world.volc[i] = 2; world.lavaTiles.delete(i);
  world.biome[i] = classify(i);
  const x = i % W, y = (i / W) | 0;
  paintRegion(x - 1, y - 1, x + 1, y + 1);
  if (waveImg) for (let py = y * T - 2; py < y * T + T + 2; py++) for (let px = x * T - 2; px < x * T + T + 2; px++)
    if (px >= 0 && py >= 0 && px < PW && py < PH) waveImg.data[(py * PW + px) * 4 + 3] = 0;
}
function emitAsh(v, n){
  for (let k = 0; k < n && ash.length < 1500; k++)
    ash.push({ x:v.x + (Math.random() - .5) * 8, y:v.y - 4, vx:(Math.random() - .5) * 16, vy:-(10 + Math.random() * 30),
      r:2 + Math.random() * 3, life:0, max:5 + Math.random() * 6, g:30 + Math.random() * 55 | 0 });
}
function updateVolcanoes(dt, t){
  const now = performance.now();
  for (const v of world.volcanoes) {
    v.t -= dt;
    volcMigrate(v); // (partidas de antes y mundos nuevos: al ciclo de ahora; volcanes.js)
    if (v.t <= 0) volcCycle(v, t); // dormido (días; la caldera, años) → avisos (temblores y humo) → erupción o falsa alarma (volcanes.js)
    const K = volcK(v), target = v.state === 'erupcion' ? 1 : v.state === 'activo' ? .55 : 0;
    v.heat += (target - v.heat) * Math.min(1, dt * .35);
    if (v.state === 'activo') volcRestless(v, dt);
    if (v.state === 'erupcion') {
      if (Math.random() < dt * K.bombs) v.bombs.push({ x:v.x + (Math.random() - .5) * 3, y:v.y - 2, vx:(Math.random() - .5) * 34, vy:-(28 + Math.random() * 38), life:0 });
      if (Math.random() < dt * K.spurts) lavaSpurt(v); // chorros de lava: bombas grandes que caen lejos y queman lo que pillan (volcanes.js)
      if (Math.random() < dt * 14 * K.ash / 80) emitAsh(v, 1);
    }
    volcFlowsTick(v, dt); // nubes ardientes y lahares (volcanes.js)
    for (const b of v.bombs) { b.life += dt; b.vy += 70 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.big && b.vy > 0 && b.y >= b.gy && !b.done) { b.done = true; lavaBombLand(b, v); } }
    if (v.bombs.length) v.bombs = v.bombs.filter(b => !b.done && b.life < (b.big ? 4 : 1.8));
    for (const f of v.flows) {
      f.acc += dt * f.speed;
      while (f.acc >= 1 && f.head < f.path.length) { f.acc -= 1; igniteTile(f.path[f.head++], v); }
      if (f.head >= f.path.length && f.water >= 0) lavaMeetsWater(f, v); // vapor al tocar el agua y, en el mar, tierra nueva (volcanes.js)
    }
    if (v.flows.length) v.flows = v.flows.filter(f => f.head < f.path.length);
  }
  // Enfriamiento: unos segundos al rojo vivo y después se va cubriendo de costra hasta solidificarse
  for (const [i, L] of world.lavaTiles) {
    const age = (now - L.born) / 1000, temp = age < 6 ? 1 : 1 - (age - 6) / L.cool;
    if (temp <= 0) solidify(i); else world.lavaT[i] = temp;
  }
  updateAshClouds(dt); // (volcanes.js)
  for (const p of ash) { p.life += dt; p.x += (p.vx + 5) * dt; p.y += p.vy * dt; p.vy *= 1 - dt * .45; p.r += dt * 2.4; }
  if (ash.length) ash = ash.filter(p => p.life < p.max);
}
