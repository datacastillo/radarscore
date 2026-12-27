import { NextResponse } from 'next/server';
import { calculatePoissonPrediction, TeamStatsInput } from '@/lib/poissonEngine';

// Protege el límite de 10 peticiones/min del plan gratuito de football-data.org:
// como máximo consultamos standings de N competiciones distintas por request.
const MAX_STANDINGS_LOOKUPS = 8;

interface RecentResult {
  r: 'V' | 'E' | 'D';
  score: string;
  opp: string;
  home: boolean;
  date: string;
}

// Competiciones del plan gratuito que mostramos. Se piden juntas para que
// la forma de un equipo incluya también sus partidos de otra competición.
const TRACKED_CODES = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'ELC', 'DED', 'PPL', 'CL'];

// Últimos 5 resultados REALES de cada equipo, calculados de partidos ya
// terminados (ventanas de 10 días hacia atrás, ~36 días en total).
// Si alguna petición falla, simplemente faltan datos: nunca se inventa.
async function fetchRecentResults(apiKey: string): Promise<Map<number, RecentResult[]>> {
  const byTeam = new Map<number, RecentResult[]>();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const today = new Date();

  const windows = [0, 1, 2, 3].map(i => {
    const to = new Date(today);
    to.setUTCDate(to.getUTCDate() - i * 9);
    const from = new Date(to);
    from.setUTCDate(from.getUTCDate() - 9);
    return { from: fmt(from), to: fmt(to) };
  });

  const seen = new Set<number>();
  const all: any[] = [];

  const responses = await Promise.all(
    windows.map(async w => {
      try {
        const res = await fetch(
          `https://api.football-data.org/v4/matches?competitions=${TRACKED_CODES.join(',')}&status=FINISHED&dateFrom=${w.from}&dateTo=${w.to}`,
          { headers: { 'X-Auth-Token': apiKey }, next: { revalidate: 3600 } }
        );
        if (!res.ok) return [];
        const json = await res.json();
        return (json.matches || []) as any[];
      } catch {
        return [];
      }
    })
  );

  for (const list of responses) {
    for (const m of list) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      all.push(m);
    }
  }

  const push = (teamId: number | undefined, entry: RecentResult) => {
    if (!teamId) return;
    const arr = byTeam.get(teamId) || [];
    arr.push(entry);
    byTeam.set(teamId, arr);
  };

  for (const m of all) {
    const h = m.score?.fullTime?.home;
    const a = m.score?.fullTime?.away;
    if (typeof h !== 'number' || typeof a !== 'number') continue;
    const letter = (mine: number, theirs: number): 'V' | 'E' | 'D' =>
      mine > theirs ? 'V' : mine === theirs ? 'E' : 'D';
    push(m.homeTeam?.id, {
      r: letter(h, a),
      score: `${h}-${a}`,
      opp: m.awayTeam?.shortName || m.awayTeam?.name || 'Rival',
      home: true,
      date: m.utcDate,
    });
    push(m.awayTeam?.id, {
      r: letter(a, h),
      score: `${a}-${h}`,
      opp: m.homeTeam?.shortName || m.homeTeam?.name || 'Rival',
      home: false,
      date: m.utcDate,
    });
  }

  for (const [id, arr] of byTeam) {
    arr.sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime());
    byTeam.set(id, arr.slice(0, 5));
  }
  return byTeam;
}

interface StandingsData {
  teams: Map<number, TeamSeasonStats>;
  // Promedios de goles por partido de LOCAL y de VISITA en toda la liga,
  // calculados de las tablas HOME y AWAY; undefined si la tabla no los trae.
  leagueAvgHome?: number;
  leagueAvgAway?: number;
}

interface TeamSeasonStats {
  goalsScoredAvg: number;
  goalsConcededAvg: number;
  recentFormPoints?: number[];   // [3,1,0,3,3] = W,D,L,W,W en puntos, para el motor
  recentFormLetters?: string[];  // ['V','E','D','V','V'], para mostrar en UI
}

// Trae la tabla de posiciones REAL de una competición y arma un mapa
// team.id -> estadísticas reales (nada inventado). Si la petición falla,
// regresa un mapa vacío — el motor simplemente usará sus valores neutros
// por defecto para esos equipos, nunca datos falsos.
async function fetchStandingsMap(
  competitionCode: string,
  apiKey: string
): Promise<StandingsData> {
  const statsMap = new Map<number, TeamSeasonStats>();
  const result: StandingsData = { teams: statsMap };

  try {
    const res = await fetch(
      `https://api.football-data.org/v4/competitions/${competitionCode}/standings`,
      {
        headers: { 'X-Auth-Token': apiKey },
        next: { revalidate: 3600 }, // Caché 1 hora — igual que api/standings
      }
    );

    if (!res.ok) return result;

    const data = await res.json();
    const totalTable = (data.standings || []).find((s: any) => s.type === 'TOTAL');
    const table = totalTable?.table || [];

    // Promedio real de goles de local y de visita en esta liga (tablas HOME y
    // AWAY). Solo se usa si hay una tabla de liga completa; en copas por
    // grupos el motor mantiene sus valores por defecto.
    const sumTable = (type: string) => {
      const t = (data.standings || []).find((s: any) => s.type === type)?.table || [];
      let goals = 0;
      let played = 0;
      for (const r of t) {
        goals += r.goalsFor ?? 0;
        played += r.playedGames ?? 0;
      }
      return { teams: t.length, goals, played };
    };
    const homeSum = sumTable('HOME');
    const awaySum = sumTable('AWAY');
    if (homeSum.teams >= 10 && homeSum.played >= 30 && awaySum.played >= 30) {
      result.leagueAvgHome = homeSum.goals / homeSum.played;
      result.leagueAvgAway = awaySum.goals / awaySum.played;
    }

    for (const row of table) {
      const played = row.playedGames || 0;
      if (played <= 0 || !row.team?.id) continue;

      let recentFormPoints: number[] | undefined;
      let recentFormLetters: string[] | undefined;

      if (typeof row.form === 'string' && row.form.trim().length > 0) {
        const results = row.form.split(',').map((r: string) => r.trim().toUpperCase());
        recentFormPoints = results.map((r: string) => (r === 'W' ? 3 : r === 'D' ? 1 : 0));
        recentFormLetters = results.map((r: string) => (r === 'W' ? 'V' : r === 'D' ? 'E' : 'D'));
      }

      statsMap.set(row.team.id, {
        goalsScoredAvg: (row.goalsFor ?? 0) / played,
        goalsConcededAvg: (row.goalsAgainst ?? 0) / played,
        recentFormPoints,
        recentFormLetters,
      });
    }
  } catch (err) {
    console.error(`Error al obtener standings de ${competitionCode}:`, err);
  }

  return result;
}

export async function GET() {
  const apiKey = process.env.FOOTBALL_DATA_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'Falta FOOTBALL_DATA_KEY',
        message: 'Agrega FOOTBALL_DATA_KEY=tu_clave en .env.local',
      },
      { status: 400 }
    );
  }

  try {
    // 📅 Obtener fecha local EXACTA en formato YYYY-MM-DD
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateFrom = `${year}-${month}-${day}`;

    // Ventana de 7 días hacia adelante
    const futureDate = new Date();
    futureDate.setDate(now.getDate() + 7);
    const fYear = futureDate.getFullYear();
    const fMonth = String(futureDate.getMonth() + 1).padStart(2, '0');
    const fDay = String(futureDate.getDate()).padStart(2, '0');
    const dateTo = `${fYear}-${fMonth}-${fDay}`;

    const res = await fetch(
      `https://api.football-data.org/v4/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`,
      {
        headers: { 'X-Auth-Token': apiKey },
        next: { revalidate: 300 }, // Caché 5 min
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: 'Error en API de Football-Data', details: errorData },
        { status: res.status }
      );
    }

    const data = await res.json();

    // Filtrar solo partidos de HOY EN ADELANTE que no hayan finalizado
    const activeMatches = (data.matches || []).filter((m: any) => {
      const matchTime = new Date(m.utcDate).getTime();
      return (
        m.status !== 'FINISHED' &&
        m.status !== 'CANCELLED' &&
        matchTime >= now.getTime() - 2 * 60 * 60 * 1000
      );
    });

    // Ordenar cronológicamente
    activeMatches.sort(
      (a: any, b: any) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime()
    );

    // 1. Competiciones únicas presentes en los partidos (limitado para
    //    proteger el rate limit del plan gratuito)
    const rawCodes: (string | undefined)[] = activeMatches.map(
      (m: any) => m.competition?.code as string | undefined
    );
    const validCodes: string[] = rawCodes.filter(
      (code: string | undefined): code is string => Boolean(code)
    );
    const uniqueCodes: string[] = Array.from(new Set<string>(validCodes)).slice(
      0,
      MAX_STANDINGS_LOOKUPS
    );

    // 2. Traer standings reales de cada competición UNA sola vez, en paralelo
    const standingsEntries: [string, StandingsData][] = await Promise.all(
      uniqueCodes.map(async (code: string): Promise<[string, StandingsData]> => {
        const data = await fetchStandingsMap(code, apiKey);
        return [code, data];
      })
    );
    const standingsByCompetition = new Map<string, StandingsData>(standingsEntries);

    // 2b. Últimos 5 resultados reales (después de las tablas, para no
    //     arriesgar el límite de peticiones de lo que alimenta al modelo).
    const recentByTeam = await fetchRecentResults(apiKey);

    // 3. Armar cada partido con predicción REAL (Poisson + Dixon-Coles),
    //    usando goles a favor/en contra y racha reciente de la tabla oficial.
    const realMatches = activeMatches.map((m: any) => {
      const homeName = m.homeTeam?.name || 'Local';
      const awayName = m.awayTeam?.name || 'Visitante';
      const competitionCode = m.competition?.code;

      const standings = competitionCode ? standingsByCompetition.get(competitionCode) : undefined;
      const teamStatsMap = standings?.teams;
      const homeStats = teamStatsMap?.get(m.homeTeam?.id);
      const awayStats = teamStatsMap?.get(m.awayTeam?.id);

      const statsInput: TeamStatsInput | undefined =
        homeStats || awayStats
          ? {
              homeGoalsScoredAvg: homeStats?.goalsScoredAvg,
              homeGoalsConcededAvg: homeStats?.goalsConcededAvg,
              awayGoalsScoredAvg: awayStats?.goalsScoredAvg,
              awayGoalsConcededAvg: awayStats?.goalsConcededAvg,
              recentFormHome: homeStats?.recentFormPoints,
              recentFormAway: awayStats?.recentFormPoints,
            }
          : undefined;

      // Si no hay stats reales disponibles para ninguno de los dos equipos
      // (ej. partido amistoso, copa sin standings), el motor usa sus valores
      // neutros por defecto — nunca inventa una ventaja inexistente, y la
      // confianza sale honestamente más baja.
      const prediction = calculatePoissonPrediction(
        homeName,
        awayName,
        statsInput,
        standings?.leagueAvgHome !== undefined && standings?.leagueAvgAway !== undefined
          ? {
              leagueAvgHomeScored: standings.leagueAvgHome,
              leagueAvgAwayScored: standings.leagueAvgAway,
            }
          : undefined
      );

      return {
        id: String(m.id),
        league: m.competition?.name || 'LIGA INTERNACIONAL',
        competitionCode: competitionCode || null,
        match: `${homeName} vs ${awayName}`,
        homeTeam: {
          name: homeName,
          shortName: m.homeTeam?.shortName || homeName,
          crest: m.homeTeam?.crest || '',
          form: (recentByTeam.get(m.homeTeam?.id) || []).map(x => x.r).length
            ? (recentByTeam.get(m.homeTeam?.id) || []).map(x => x.r)
            : homeStats?.recentFormLetters || null,
          last5: recentByTeam.get(m.homeTeam?.id) || [],
        },
        awayTeam: {
          name: awayName,
          shortName: m.awayTeam?.shortName || awayName,
          crest: m.awayTeam?.crest || '',
          form: (recentByTeam.get(m.awayTeam?.id) || []).map(x => x.r).length
            ? (recentByTeam.get(m.awayTeam?.id) || []).map(x => x.r)
            : awayStats?.recentFormLetters || null,
          last5: recentByTeam.get(m.awayTeam?.id) || [],
        },
        score: {
          home: m.score?.fullTime?.home ?? 0,
          away: m.score?.fullTime?.away ?? 0,
        },
        status: m.status,
        utcDate: m.utcDate,
        hasRealStats: Boolean(homeStats && awayStats),
        probs: {
          home: prediction.homeWinProb,
          draw: prediction.drawProb,
          away: prediction.awayWinProb,
        },
        aiPrediction: {
          recommendation: prediction.recommendedPick,
          reasoning: prediction.recommendedPickReason,
          // Número puro, SIN el símbolo %. El componente de UI (MatchCard,
          // MatchModal) es el único responsable de agregarlo al mostrarlo —
          // así evitamos el bug de "85%%" por duplicar el símbolo en dos capas.
          confidence: prediction.confidence,
          homeWin: prediction.homeWinProb,
          draw: prediction.drawProb,
          awayWin: prediction.awayWinProb,
          xGHome: prediction.lambdaHome,
          xGAway: prediction.lambdaAway,
          corners: prediction.corners,
          topCorrectScores: prediction.topCorrectScores,
        },
      };
    });

    return NextResponse.json(realMatches);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Error interno del servidor', message: error?.message },
      { status: 500 }
    );
  }
}