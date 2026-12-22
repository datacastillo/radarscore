// scripts/backtest.mjs
// ---------------------------------------------------------------------------
// BACKTEST DEL MOTOR DE RADARSCORE
//
// Qué hace: recorre partidos YA JUGADOS en orden cronológico. Antes de cada
// partido arma las estadísticas de los equipos usando SOLO lo que había pasado
// hasta ese día (sin mirar el futuro), le pide la predicción al motor real
// (src/lib/poissonEngine.ts) y compara con el resultado verdadero.
//
// Uso (desde la carpeta del proyecto):
//   node --experimental-strip-types scripts/backtest.mjs
// Opciones:
//   --seasons=2025,2026     temporadas (año en que empieza)
//   --comps=PL,PD,BL1,SA,FL1,ELC,DED,PPL
//   --min=6                 partidos mínimos de cada equipo antes de evaluarlo
//
// Lee FOOTBALL_DATA_KEY de .env.local (o de la variable de entorno). La clave
// nunca se imprime. Respeta el límite de 10 peticiones por minuto.
// Resultado: se imprime en pantalla y se guarda en scripts/backtest_resultados.md
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculatePoissonPrediction } from '../src/lib/poissonEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.FD_BASE || 'https://api.football-data.org/v4';
const SLEEP_MS = Number(process.env.FD_SLEEP_MS ?? 6500);

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);
const SEASONS = (args.seasons || '2025,2026').split(',').map((s) => s.trim());
const COMPS = (args.comps || 'PL,PD,BL1,SA,FL1,ELC,DED,PPL').split(',').map((s) => s.trim());
const MIN_GAMES = Number(args.min || 6);
const MIN_VENUE_GAMES = Math.max(2, Math.floor(MIN_GAMES / 2) - 1);
const SHRINKS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

function getKey() {
  if (process.env.FOOTBALL_DATA_KEY) return process.env.FOOTBALL_DATA_KEY.trim();
  try {
    const env = fs.readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8');
    const m = env.match(/^\s*FOOTBALL_DATA_KEY\s*=\s*(.+)\s*$/m);
    if (m) return m[1].trim().replace(/^['"]|['"]$/g, '');
  } catch {}
  return '';
}
const KEY = getKey();
if (!KEY) {
  console.error('No encontré FOOTBALL_DATA_KEY en .env.local ni en el entorno.');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchFinished(code, season, retry = true) {
  const url = `${BASE}/competitions/${code}/matches?season=${season}&status=FINISHED`;
  const res = await fetch(url, { headers: { 'X-Auth-Token': KEY } });
  if (res.status === 429 && retry) {
    console.log('  límite de peticiones; espero 65 s…');
    await sleep(65000);
    return fetchFinished(code, season, false);
  }
  if (!res.ok) {
    console.log(`  ${code} ${season}: no disponible (HTTP ${res.status}), se omite.`);
    return [];
  }
  const data = await res.json();
  return (data.matches || [])
    .filter(
      (m) =>
        m.homeTeam?.id &&
        m.awayTeam?.id &&
        Number.isFinite(m.score?.fullTime?.home) &&
        Number.isFinite(m.score?.fullTime?.away)
    )
    .map((m) => ({
      comp: code,
      season,
      date: m.utcDate,
      hid: m.homeTeam.id,
      aid: m.awayTeam.id,
      hname: m.homeTeam.name,
      aname: m.awayTeam.name,
      hg: m.score.fullTime.home,
      ag: m.score.fullTime.away,
    }))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

// ---------- estado acumulado (solo con partidos anteriores) ----------
const newTeam = () => ({ p: 0, gf: 0, ga: 0, hp: 0, hgf: 0, hga: 0, ap: 0, agf: 0, aga: 0, pts: [] });
const last5 = (t) => t.pts.slice(-5);

function configs() {
  const list = [
    { id: 'ANTERIOR (producción antes del cambio)', kind: 'total', fixed: true, shrink: 0.7 },
    { id: 'NUEVA (producción ahora): total + liga dinámica, shrink 0.45', kind: 'total', fixed: false, shrink: 0.45 },
  ];
  for (const s of SHRINKS) list.push({ id: `total + liga dinámica, shrink ${s}`, kind: 'total', fixed: false, shrink: s });
  for (const s of SHRINKS) list.push({ id: `local/visita + liga dinámica, shrink ${s}`, kind: 'split', fixed: false, shrink: s });
  return list;
}

function predict(cfg, m, h, a, L) {
  let stats;
  if (cfg.kind === 'total') {
    stats = {
      homeGoalsScoredAvg: h.gf / h.p,
      homeGoalsConcededAvg: h.ga / h.p,
      awayGoalsScoredAvg: a.gf / a.p,
      awayGoalsConcededAvg: a.ga / a.p,
    };
  } else {
    stats = {
      homeGoalsScoredAvg: h.hgf / h.hp,
      homeGoalsConcededAvg: h.hga / h.hp,
      awayGoalsScoredAvg: a.agf / a.ap,
      awayGoalsConcededAvg: a.aga / a.ap,
    };
  }
  stats.recentFormHome = last5(h);
  stats.recentFormAway = last5(a);
  const options = cfg.fixed
    ? { shrink: cfg.shrink }
    : { shrink: cfg.shrink, leagueAvgHomeScored: L.hg / L.n, leagueAvgAwayScored: L.ag / L.n };
  return calculatePoissonPrediction(m.hname, m.aname, stats, options);
}

function pickInfo(pick, m, out, total, btts) {
  const home = `Gana ${m.hname}`;
  const away = `Gana ${m.aname}`;
  if (pick === home) return { type: 'Gana local', hit: out === 0 };
  if (pick === away) return { type: 'Gana visita', hit: out === 2 };
  if (pick === `Doble Oportunidad: ${m.hname} o Empate`) return { type: 'Doble oportunidad: local o empate', hit: out === 0 || out === 1 };
  if (pick === `Doble Oportunidad: ${m.aname} o Empate`) return { type: 'Doble oportunidad: visita o empate', hit: out === 2 || out === 1 };
  if (pick.startsWith('Sin selección')) return { type: 'Sin selección con ventaja clara', hit: null };
  if (pick.startsWith('Más de 2.5')) return { type: 'Más de 2.5 goles', hit: total > 2.5 };
  if (pick.startsWith('Ambos Equipos')) return { type: 'Ambos anotan', hit: btts };
  if (pick.startsWith('Menos de 3.5')) return { type: 'Menos de 3.5 goles', hit: total < 3.5 };
  if (pick.includes('Córners')) return { type: 'Córners (no medible: no hay datos)', hit: null };
  return { type: 'Otro', hit: null };
}

const clamp = (p) => Math.min(0.995, Math.max(0.005, p));

// ---------- recorrido ----------
async function main() {
  const matches = [];
  console.log(`Descargando partidos (${COMPS.length} ligas × ${SEASONS.length} temporadas)…`);
  for (const season of SEASONS) {
    for (const code of COMPS) {
      const list = await fetchFinished(code, season);
      console.log(`  ${code} ${season}: ${list.length} partidos`);
      matches.push(...list);
      await sleep(SLEEP_MS);
    }
  }
  if (matches.length === 0) {
    console.error('No se descargó ningún partido.');
    process.exit(1);
  }

  const cfgs = configs();
  const rec = Object.fromEntries(cfgs.map((c) => [c.id, []]));
  const baseRec = [];
  const groups = new Map();
  for (const m of matches) {
    const key = `${m.comp}|${m.season}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }

  for (const [, list] of groups) {
    list.sort((a, b) => new Date(a.date) - new Date(b.date));
    const teams = new Map();
    const L = { n: 0, hg: 0, ag: 0, h: 0, d: 0, a: 0 };
    const get = (id) => {
      if (!teams.has(id)) teams.set(id, newTeam());
      return teams.get(id);
    };

    for (const m of list) {
      const h = get(m.hid);
      const a = get(m.aid);
      const out = m.hg > m.ag ? 0 : m.hg === m.ag ? 1 : 2;
      const total = m.hg + m.ag;
      const btts = m.hg > 0 && m.ag > 0;

      const eligible =
        L.n >= 30 &&
        h.p >= MIN_GAMES && a.p >= MIN_GAMES &&
        h.hp >= MIN_VENUE_GAMES && a.ap >= MIN_VENUE_GAMES;

      if (eligible) {
        const prior = 10;
        const pb = [
          (L.h + 0.44 * prior) / (L.n + prior),
          (L.d + 0.27 * prior) / (L.n + prior),
          (L.a + 0.29 * prior) / (L.n + prior),
        ];
        baseRec.push({ p: pb, o: out, comp: m.comp });

        for (const cfg of cfgs) {
          const pr = predict(cfg, m, h, a, L);
          const p = [pr.homeWinProb, pr.drawProb, pr.awayWinProb].map((x) => clamp(x / 100));
          const s = p[0] + p[1] + p[2];
          const pn = p.map((x) => x / s);
          const pk = pickInfo(pr.recommendedPick, m, out, total, btts);
          rec[cfg.id].push({
            p: pn,
            o: out,
            comp: m.comp,
            conf: pr.confidence,
            fav: Math.max(...pn),
            lamTot: pr.lambdaHome + pr.lambdaAway,
            goals: total,
            pOver: clamp(pr.over25Prob / 100),
            over: total > 2.5,
            pBtts: clamp(pr.bttsProb / 100),
            btts,
            pickType: pk.type,
            pickHit: pk.hit,
          });
        }
      }

      // actualizar estado DESPUÉS de predecir (nunca se mira el futuro)
      L.n++; L.hg += m.hg; L.ag += m.ag;
      if (out === 0) L.h++; else if (out === 1) L.d++; else L.a++;
      h.p++; h.gf += m.hg; h.ga += m.ag; h.hp++; h.hgf += m.hg; h.hga += m.ag;
      a.p++; a.gf += m.ag; a.ga += m.hg; a.ap++; a.agf += m.ag; a.aga += m.hg;
      h.pts.push(out === 0 ? 3 : out === 1 ? 1 : 0);
      a.pts.push(out === 2 ? 3 : out === 1 ? 1 : 0);
    }
  }

  report(cfgs, rec, baseRec);
}

// ---------- métricas ----------
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const pct = (x, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d) + '%' : '—');
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : '—');

function metrics(rows) {
  const brier = rows.map((r) => r.p.reduce((s, pk, k) => s + (pk - (r.o === k ? 1 : 0)) ** 2, 0));
  const ll = rows.map((r) => -Math.log(r.p[r.o]));
  const acc = rows.map((r) => (r.p.indexOf(Math.max(...r.p)) === r.o ? 1 : 0));
  return { n: rows.length, brier: mean(brier), ll: mean(ll), acc: mean(acc) };
}

function report(cfgs, rec, baseRec) {
  const out = [];
  const w = (s = '') => { out.push(s); console.log(s); };

  const base = metrics(baseRec);
  w('# Backtest del motor de RadarScore');
  w('');
  w(`Partidos evaluados por configuración: **${base.n}** (ligas: ${COMPS.join(', ')}; temporadas: ${SEASONS.join(', ')}).`);
  w('Cada partido se predijo usando solo los resultados anteriores a su fecha.');
  w('');
  w('Cómo leer: **log loss** y **Brier** mientras más bajos mejor (miden si las probabilidades son buenas, no solo si el favorito acierta). Un modelo útil debe batir a la referencia sin modelo.');
  w('');
  w('## 1. Comparación de configuraciones (resultado 1X2)');
  w('');
  w('| Configuración | Log loss | Brier | Acierto del favorito | Sesgo de goles |');
  w('| --- | --- | --- | --- | --- |');
  w(`| Referencia sin modelo (frecuencia de la liga) | ${f3(base.ll)} | ${f3(base.brier)} | ${pct(base.acc)} | — |`);
  const scored = cfgs.map((c) => {
    const rows = rec[c.id];
    const m = metrics(rows);
    const bias = mean(rows.map((r) => r.lamTot)) - mean(rows.map((r) => r.goals));
    return { c, m, bias, rows };
  });
  for (const s of scored) {
    w(`| ${s.c.id} | ${f3(s.m.ll)} | ${f3(s.m.brier)} | ${pct(s.m.acc)} | ${s.bias >= 0 ? '+' : ''}${s.bias.toFixed(2)} |`);
  }
  w('');
  w('Sesgo de goles = goles totales que predice el modelo menos los reales, en promedio por partido (cerca de 0 es lo ideal).');

  const best = [...scored].sort((a, b) => a.m.ll - b.m.ll)[0];
  const current = scored[0];
  const focus = scored.find((x) => x.c.id.startsWith('NUEVA'));
  w('');
  w(`**Mejor configuración por log loss:** ${best.c.id} (${f3(best.m.ll)}). Producción anterior: ${f3(current.m.ll)}. Producción nueva: ${f3(focus.m.ll)}. Referencia sin modelo: ${f3(base.ll)}.`);
  w(focus.m.ll < base.ll
    ? `La producción nueva mejora a la referencia en ${(base.ll - focus.m.ll).toFixed(3)} de log loss.`
    : 'ATENCIÓN: la producción nueva NO supera a la referencia sin modelo; no debe presentarse como predictor útil.');

  // calibración 1X2 (local/empate/visita aplanados)
  w('');
  w(`## 2. Calibración de la producción nueva (${focus.c.id})`);
  w('');
  w('Si el modelo dice 60%, debería acertar cerca de 60%. Se agrupan todas las probabilidades (local, empate y visita).');
  w('');
  w('| Probabilidad dicha | Veces | Ocurrió realmente |');
  w('| --- | --- | --- |');
  const bins = [[0, 0.15], [0.15, 0.25], [0.25, 0.35], [0.35, 0.45], [0.45, 0.55], [0.55, 0.65], [0.65, 0.8], [0.8, 1.01]];
  for (const [lo, hi] of bins) {
    const xs = [];
    for (const r of focus.rows) for (let k = 0; k < 3; k++) if (r.p[k] >= lo && r.p[k] < hi) xs.push({ p: r.p[k], hit: r.o === k ? 1 : 0 });
    if (xs.length >= 10) w(`| ${pct(lo, 0)}–${pct(Math.min(hi, 1), 0)} (media ${pct(mean(xs.map((x) => x.p)), 0)}) | ${xs.length} | ${pct(mean(xs.map((x) => x.hit)))} |`);
  }

  // probabilidad del favorito (es lo que la página muestra como "Prob. del favorito")
  w('');
  w('## 3. "Prob. del favorito": ¿coincide con lo que ocurre?');
  w('');
  w('Es el número que muestra la página. Si dice 55%, el favorito debería ganar cerca de 55% de las veces.');
  w('');
  w('| Prob. dicha | Partidos | Prob. media dicha | El favorito acertó |');
  w('| --- | --- | --- | --- |');
  const fb = [[0, 0.40], [0.40, 0.45], [0.45, 0.50], [0.50, 0.55], [0.55, 0.60], [0.60, 0.65], [0.65, 0.70], [0.70, 1.01]];
  for (const [lo, hi] of fb) {
    const xs = focus.rows.filter((r) => r.fav >= lo && r.fav < hi);
    if (xs.length >= 10) {
      w(`| ${pct(lo, 0)}–${pct(Math.min(hi, 1), 0)} | ${xs.length} | ${pct(mean(xs.map((r) => r.fav)))} | ${pct(mean(xs.map((r) => (r.p.indexOf(Math.max(...r.p)) === r.o ? 1 : 0))))} |`);
    }
  }

  // goles
  w('');
  w('## 4. Mercados de goles (producción nueva)');
  w('');
  const ov = focus.rows;
  const baseOver = mean(ov.map((r) => (r.over ? 1 : 0)));
  const baseBtts = mean(ov.map((r) => (r.btts ? 1 : 0)));
  const brO = mean(ov.map((r) => (r.pOver - (r.over ? 1 : 0)) ** 2));
  const brOref = mean(ov.map((r) => (baseOver - (r.over ? 1 : 0)) ** 2));
  const brB = mean(ov.map((r) => (r.pBtts - (r.btts ? 1 : 0)) ** 2));
  const brBref = mean(ov.map((r) => (baseBtts - (r.btts ? 1 : 0)) ** 2));
  w('| Mercado | Brier del modelo | Brier de la referencia (frecuencia global) | Frecuencia real |');
  w('| --- | --- | --- | --- |');
  w(`| Más de 2.5 goles | ${f3(brO)} | ${f3(brOref)} | ${pct(baseOver)} |`);
  w(`| Ambos anotan | ${f3(brB)} | ${f3(brBref)} | ${pct(baseBtts)} |`);

  // picks
  w('');
  w('## 5. Aciertos de la "selección del modelo" por tipo');
  w('');
  w('La tasa base es cuántas veces ocurre ese resultado en TODOS los partidos evaluados; una selección solo aporta si acierta más que su tasa base.');
  w('');
  w('| Tipo de selección | Veces | Acertó | Tasa base |');
  w('| --- | --- | --- | --- |');
  const all = focus.rows;
  const baseOf = {
    'Gana local': mean(all.map((r) => (r.o === 0 ? 1 : 0))),
    'Gana visita': mean(all.map((r) => (r.o === 2 ? 1 : 0))),
    'Doble oportunidad: local o empate': mean(all.map((r) => (r.o !== 2 ? 1 : 0))),
    'Doble oportunidad: visita o empate': mean(all.map((r) => (r.o !== 0 ? 1 : 0))),
  };
  const byType = new Map();
  for (const r of focus.rows) {
    if (!byType.has(r.pickType)) byType.set(r.pickType, []);
    byType.get(r.pickType).push(r);
  }
  for (const [t, xs] of [...byType.entries()].sort((a, b) => b[1].length - a[1].length)) {
    const ev = xs.filter((x) => x.pickHit !== null);
    w(`| ${t} | ${xs.length} (${pct(xs.length / all.length, 0)} de los partidos) | ${ev.length ? pct(mean(ev.map((x) => (x.pickHit ? 1 : 0)))) : '—'} | ${baseOf[t] !== undefined ? pct(baseOf[t]) : '—'} |`);
  }

  // por liga
  w('');
  w('## 6. Por liga (producción nueva)');
  w('');
  w('| Liga | Partidos | Log loss | Referencia | Acierto del favorito |');
  w('| --- | --- | --- | --- | --- |');
  for (const code of COMPS) {
    const rows = focus.rows.filter((r) => r.comp === code);
    const b = baseRec.filter((r) => r.comp === code);
    if (rows.length >= 20) {
      const m = metrics(rows);
      const bm = metrics(b);
      w(`| ${code} | ${rows.length} | ${f3(m.ll)} | ${f3(bm.ll)} | ${pct(m.acc)} |`);
    }
  }

  const file = path.join(__dirname, 'backtest_resultados.md');
  fs.writeFileSync(file, out.join('\n') + '\n', 'utf8');
  console.log(`\nGuardado en ${file}`);
}

main().catch((e) => {
  console.error('Error en el backtest:', e?.message || e);
  process.exit(1);
});
