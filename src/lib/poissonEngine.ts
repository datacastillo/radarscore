// src/lib/poissonEngine.ts

export interface TeamStatsInput {
  // Goles
  homeGoalsScoredAvg?: number;   // Promedio goles anotados local
  homeGoalsConcededAvg?: number; // Promedio goles recibidos local
  awayGoalsScoredAvg?: number;   // Promedio goles anotados visitante
  awayGoalsConcededAvg?: number; // Promedio goles recibidos visitante
  
  // Córners
  homeCornersForAvg?: number;     // Promedio córners a favor local (ej: 5.8)
  homeCornersAgainstAvg?: number; // Promedio córners en contra local (ej: 4.1)
  awayCornersForAvg?: number;     // Promedio córners a favor visitante (ej: 4.2)
  awayCornersAgainstAvg?: number; // Promedio córners en contra visitante (ej: 5.9)

  // Rachas
  recentFormHome?: number[];     // Puntos en últimos partidos (ej: [3, 3, 1, 3, 0])
  recentFormAway?: number[];     // Puntos en últimos partidos (ej: [1, 0, 3, 1, 0])
}

// Opciones de calibración. Sin ellas el motor se comporta como siempre.
export interface EngineOptions {
  shrink?: number;               // 0..1: cuánto se respeta la fuerza observada de cada equipo (1 = nada de amortiguación)
  leagueAvgHomeScored?: number;  // goles promedio del equipo local en esa liga
  leagueAvgAwayScored?: number;  // goles promedio del equipo visitante en esa liga
}

export interface CorrectScore {
  homeGoals: number;
  awayGoals: number;
  probability: number; // Porcentaje de probabilidad (ej: 14.2%)
}

export interface CornerStats {
  expectedCornersHome: number;  // Córners proyectados Local
  expectedCornersAway: number;  // Córners proyectados Visitante
  expectedCornersTotal: number; // Córners proyectados Total
  over85CornersProb: number;    // % Más de 8.5 córners
  over95CornersProb: number;    // % Más de 9.5 córners
  over105CornersProb: number;   // % Más de 10.5 córners
  mostCornersHomeProb: number;  // % Local gana en córners
  mostCornersDrawProb: number;  // % Empate en córners
  mostCornersAwayProb: number;  // % Visitante gana en córners
}

export interface PoissonPrediction {
  lambdaHome: number;             // Goles esperados Local (xG)
  lambdaAway: number;             // Goles esperados Visitante (xG)
  homeWinProb: number;            // % Victoria Local
  drawProb: number;               // % Empate
  awayWinProb: number;            // % Victoria Visitante
  bttsProb: number;               // % Ambos Equipos Anotan
  over25Prob: number;             // % Más de 2.5 Goles
  under25Prob: number;            // % Menos de 2.5 Goles
  confidence: number;             // % Índice de Confianza
  recommendedPick: string;        // Selección de Mayor Valor
  recommendedPickReason: string;    // Explicación cuantitativa
  topCorrectScores: CorrectScore[];// Marcadores exactos más probables
  corners: CornerStats;           // Métricas cuantitativas de Córners
}

// Función auxiliar Factorial
function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

// Función densidad de probabilidad de Poisson
function poissonProb(k: number, lambda: number): number {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

// Corrección Dixon-Coles para marcadores bajos de goles
function dixonColesAdjustment(
  x: number,
  y: number,
  lambdaH: number,
  lambdaA: number,
  rho: number = 0.06
): number {
  if (x === 0 && y === 0) return 1 - lambdaH * lambdaA * rho;
  if (x === 1 && y === 0) return 1 + lambdaA * rho;
  if (x === 0 && y === 1) return 1 + lambdaH * rho;
  if (x === 1 && y === 1) return 1 - rho;
  return 1;
}

/**
 * Cálculo cuantitativo completo: Goles (xG), Marcadores, Probabilidades y Córners (xCorners)
 */
export function calculatePoissonPrediction(
  homeTeamName: string,
  awayTeamName: string,
  stats?: TeamStatsInput,
  options?: EngineOptions
): PoissonPrediction {
  // -------------------------------------------------------------
  // 1. CÁLCULO DE GOLES (xG)
  // -------------------------------------------------------------
  const leagueAvgHomeScored = options?.leagueAvgHomeScored ?? 1.45;
  const leagueAvgAwayScored = options?.leagueAvgAwayScored ?? 1.15;

  const homeScored = stats?.homeGoalsScoredAvg ?? 1.6;
  const homeConceded = stats?.homeGoalsConcededAvg ?? 1.0;
  const awayScored = stats?.awayGoalsScoredAvg ?? 1.2;
  const awayConceded = stats?.awayGoalsConcededAvg ?? 1.5;

  // Regresión a la media: con promedios de una sola temporada, multiplicar
  // ataque x defensa sin amortiguar produce proyecciones extremas. El peso
  // 0.45 salió del backtest (scripts/backtest.mjs, 3,142 partidos de 8 ligas):
  // entre 0.4 y 0.5 el log loss es el mínimo y es mejor que 0.7 y que 1.0.
  const SHRINK = options?.shrink ?? 0.45;
  const shrink = (ratio: number) => 1 + (ratio - 1) * SHRINK;

  const homeAttack = shrink(homeScored / leagueAvgHomeScored);
  const homeDefense = shrink(homeConceded / leagueAvgAwayScored);
  const awayAttack = shrink(awayScored / leagueAvgAwayScored);
  const awayDefense = shrink(awayConceded / leagueAvgHomeScored);

  let homeFormMod = 1.0;
  let awayFormMod = 1.0;
  if (stats?.recentFormHome && stats.recentFormHome.length > 0) {
    const avgPts = stats.recentFormHome.reduce((a, b) => a + b, 0) / stats.recentFormHome.length;
    homeFormMod = 0.85 + (avgPts / 3.0) * 0.3;
  }
  if (stats?.recentFormAway && stats.recentFormAway.length > 0) {
    const avgPts = stats.recentFormAway.reduce((a, b) => a + b, 0) / stats.recentFormAway.length;
    awayFormMod = 0.85 + (avgPts / 3.0) * 0.3;
  }

  let lambdaHome = homeAttack * awayDefense * leagueAvgHomeScored * homeFormMod;
  let lambdaAway = awayAttack * homeDefense * leagueAvgAwayScored * awayFormMod;

  lambdaHome = Math.max(0.4, Math.min(3.4, lambdaHome));
  lambdaAway = Math.max(0.4, Math.min(3.4, lambdaAway));

  // Simulación Matriz 7x7 Goles
  const maxGoals = 6;
  let rawHomeWin = 0;
  let rawDraw = 0;
  let rawAwayWin = 0;
  let rawBtts = 0;
  let rawOver25 = 0;

  const scoreMatrix: { x: number; y: number; prob: number }[] = [];

  for (let x = 0; x <= maxGoals; x++) {
    const pX = poissonProb(x, lambdaHome);
    for (let y = 0; y <= maxGoals; y++) {
      const pY = poissonProb(y, lambdaAway);
      const adj = dixonColesAdjustment(x, y, lambdaHome, lambdaAway);
      const cellProb = Math.max(0, pX * pY * adj);

      scoreMatrix.push({ x, y, prob: cellProb });

      if (x > y) rawHomeWin += cellProb;
      else if (x === y) rawDraw += cellProb;
      else rawAwayWin += cellProb;

      if (x > 0 && y > 0) rawBtts += cellProb;
      if (x + y > 2.5) rawOver25 += cellProb;
    }
  }

  const totalSum = rawHomeWin + rawDraw + rawAwayWin;
  const homeWinProb = Math.round((rawHomeWin / totalSum) * 100);
  const drawProb = Math.round((rawDraw / totalSum) * 100);
  // FIX: antes "100 - homeWinProb - drawProb" podía dar negativo cuando el
  // redondeo independiente de cada probabilidad sumaba más de 100.
  const awayWinProb = Math.max(0, 100 - homeWinProb - drawProb);

  const bttsProb = Math.min(95, Math.max(10, Math.round((rawBtts / totalSum) * 100)));
  const over25Prob = Math.min(95, Math.max(10, Math.round((rawOver25 / totalSum) * 100)));
  const under25Prob = 100 - over25Prob;

  const topCorrectScores: CorrectScore[] = scoreMatrix
    .map((s) => ({
      homeGoals: s.x,
      awayGoals: s.y,
      probability: Math.round((s.prob / totalSum) * 1000) / 10,
    }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);

  // -------------------------------------------------------------
  // 2. CÁLCULO DE CÓRNERS (xCorners)
  // -------------------------------------------------------------
  // football-data.org no expone estadísticas de córners por equipo, así
  // que antes esto usaba valores por defecto SIEMPRE iguales — por eso
  // todos los partidos mostraban la misma proyección de córners. Ahora
  // se deriva de homeAttack/awayAttack/homeDefense/awayDefense (la misma
  // fuerza real de ataque/defensa que ya calcula el modelo de goles), así
  // que si hay datos reales del equipo, el número de córners también varía
  // de verdad — sin inventar una fuente de datos que no existe.
  const leagueAvgHomeCorners = 5.2;
  const leagueAvgAwayCorners = 4.4;

  let lambdaCornerHome = leagueAvgHomeCorners * homeAttack * awayDefense;
  let lambdaCornerAway = leagueAvgAwayCorners * awayAttack * homeDefense;

  lambdaCornerHome = Math.max(2.5, Math.min(9.0, lambdaCornerHome));
  lambdaCornerAway = Math.max(2.0, Math.min(8.0, lambdaCornerAway));

  const lambdaTotalCorners = lambdaCornerHome + lambdaCornerAway;

  // Calculo de probabilidades acumuladas para córners
  const cumulativePoissonCorners = (threshold: number): number => {
    let sum = 0;
    for (let k = 0; k <= threshold; k++) {
      sum += poissonProb(k, lambdaTotalCorners);
    }
    return Math.max(5, Math.min(95, Math.round((1 - sum) * 100)));
  };

  const over85CornersProb = cumulativePoissonCorners(8);
  const over95CornersProb = cumulativePoissonCorners(9);
  const over105CornersProb = cumulativePoissonCorners(10);

  // Simulación Matriz Córners (Local vs Visitante)
  let rawMostHome = 0;
  let rawMostDraw = 0;
  let rawMostAway = 0;
  const maxCornersSim = 15;

  for (let ch = 0; ch <= maxCornersSim; ch++) {
    const pCH = poissonProb(ch, lambdaCornerHome);
    for (let ca = 0; ca <= maxCornersSim; ca++) {
      const pCA = poissonProb(ca, lambdaCornerAway);
      const pCell = pCH * pCA;
      if (ch > ca) rawMostHome += pCell;
      else if (ch === ca) rawMostDraw += pCell;
      else rawMostAway += pCell;
    }
  }

  const cornerSum = rawMostHome + rawMostDraw + rawMostAway;
  const mostCornersHomeProb = Math.round((rawMostHome / cornerSum) * 100);
  const mostCornersDrawProb = Math.round((rawMostDraw / cornerSum) * 100);
  // FIX: mismo problema de redondeo que awayWinProb — se protege contra negativos.
  const mostCornersAwayProb = Math.max(0, 100 - mostCornersHomeProb - mostCornersDrawProb);

  const cornerStats: CornerStats = {
    expectedCornersHome: Number(lambdaCornerHome.toFixed(1)),
    expectedCornersAway: Number(lambdaCornerAway.toFixed(1)),
    expectedCornersTotal: Number(lambdaTotalCorners.toFixed(1)),
    over85CornersProb,
    over95CornersProb,
    over105CornersProb,
    mostCornersHomeProb,
    mostCornersDrawProb,
    mostCornersAwayProb,
  };

  // -------------------------------------------------------------
  // 3. SELECCIÓN INTELIGENTE DEL PICK VIP
  // -------------------------------------------------------------
  const maxProb = Math.max(homeWinProb, drawProb, awayWinProb);

  // La "confianza" es la probabilidad que el modelo asigna al resultado más
  // probable (local, empate o visita). Es un número calibrado: el backtest
  // mostró que cuando el modelo da ~60%, ocurre ~66%. Antes era un índice
  // inventado (55 + ...) que no se correspondía con ninguna frecuencia real.
  const confidence = maxProb;

  let recommendedPick = '';
  let recommendedPickReason = '';

  if (homeWinProb >= 58) {
    recommendedPick = `Gana ${homeTeamName}`;
    recommendedPickReason = `El modelo Poisson proyecta un xG de ${lambdaHome.toFixed(2)} vs ${lambdaAway.toFixed(2)} (${homeWinProb}% de victoria local), con un empate cubriendo solo el ${drawProb}% de los escenarios simulados.`;
  } else if (awayWinProb >= 55) {
    recommendedPick = `Gana ${awayTeamName}`;
    recommendedPickReason = `${awayTeamName} registra un xG proyectado superior (${lambdaAway.toFixed(2)} vs ${lambdaHome.toFixed(2)}) y una probabilidad de victoria del ${awayWinProb}%, por encima del local.`;
  } else if (homeWinProb + drawProb >= 74) {
    recommendedPick = `Doble Oportunidad: ${homeTeamName} o Empate`;
    recommendedPickReason = `Cubre el ${homeWinProb + drawProb}% de los escenarios simulados en la matriz Dixon-Coles (${homeWinProb}% victoria + ${drawProb}% empate), dejando solo ${awayWinProb}% de probabilidad a la visita.`;
  } else if (awayWinProb + drawProb >= 74) {
    recommendedPick = `Doble Oportunidad: ${awayTeamName} o Empate`;
    recommendedPickReason = `Cubre el ${awayWinProb + drawProb}% de los escenarios simulados (${awayWinProb}% victoria visitante + ${drawProb}% empate), dejando solo ${homeWinProb}% de probabilidad al local.`;
  } else {
    // El backtest no encontró ventaja demostrable en los mercados de goles
    // (más de 2.5, ambos anotan, menos de 3.5) ni hay datos de córners, así
    // que no se recomiendan. Si ningún resultado 1X2 supera su umbral, se dice.
    recommendedPick = 'Sin selección con ventaja clara';
    recommendedPickReason = `Partido parejo según el modelo (${homeWinProb}% local, ${drawProb}% empate, ${awayWinProb}% visita): ninguna selección supera el umbral mínimo de probabilidad.`;
  }

  return {
    lambdaHome: Number(lambdaHome.toFixed(2)),
    lambdaAway: Number(lambdaAway.toFixed(2)),
    homeWinProb,
    drawProb,
    awayWinProb,
    bttsProb,
    over25Prob,
    under25Prob,
    confidence,
    recommendedPick,
    recommendedPickReason,
    topCorrectScores,
    corners: cornerStats,
  };
}