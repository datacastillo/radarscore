import { Match } from '@/data/mockMatches';

const getLeagueEmoji = (leagueName?: string): string => {
  if (!leagueName) return '⚽';
  const upper = leagueName.toUpperCase();
  // Coincidencia por nombre completo (antes se buscaban fragmentos de 2
  // letras como "ES" o "DE", que coincidían con casi cualquier nombre).
  if (upper.includes('CHAMPIONS LEAGUE')) return '🇪🇺';
  if (upper.includes('CHAMPIONSHIP') || upper.includes('PREMIER LEAGUE')) return '🏴󠁧󠁢󠁥󠁮󠁧󠁿';
  if (upper.includes('LALIGA') || upper.includes('PRIMERA DIVISION') || upper.includes('PRIMERA DIVISIÓN')) return '🇪🇸';
  if (upper.includes('SERIE A')) return '🇮🇹';
  if (upper.includes('BUNDESLIGA')) return '🇩🇪';
  if (upper.includes('LIGUE 1')) return '🇫🇷';
  if (upper.includes('EREDIVISIE')) return '🇳🇱';
  if (upper.includes('PRIMEIRA LIGA')) return '🇵🇹';
  if (upper.includes('LIGA MX')) return '🇲🇽';
  return '⚽';
};

// Formateador de Fechas Amigable
function formatMatchDateTime(utcDateStr?: string): { timeBadge: string; isToday: boolean } {
  if (!utcDateStr) return { timeBadge: 'PRÓXIMO', isToday: false };

  const matchDate = new Date(utcDateStr);
  const now = new Date();

  const isToday = matchDate.toDateString() === now.toDateString();

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = matchDate.toDateString() === tomorrow.toDateString();

  const timeStr = matchDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (isToday) {
    return { timeBadge: `HOY - ${timeStr}`, isToday: true };
  } else if (isTomorrow) {
    return { timeBadge: `MAÑANA - ${timeStr}`, isToday: false };
  } else {
    const dayMonth = matchDate.toLocaleDateString([], { day: '2-digit', month: 'short' }).toUpperCase();
    return { timeBadge: `${dayMonth} - ${timeStr}`, isToday: false };
  }
}

// ¿El partido ya empezó (o terminó)? Se calcula con la hora real, no con el
// estado de la caché, para que un partido en juego deje de ofrecerse como
// pick aunque los datos tengan unos minutos.
export function hasStarted(m: { kickoff?: string; status?: string }): boolean {
  if (m.kickoff) return new Date(m.kickoff).getTime() <= Date.now();
  return ['IN_PLAY', 'PAUSED', 'LIVE', 'FINISHED', 'FT', 'SUSPENDED'].includes(String(m.status || ''));
}

// Solo se pueden publicar picks de partidos que aún no empiezan.
export function isBookable(m: { kickoff?: string; status?: string }): boolean {
  const status = String(m.status || '');
  if (['POSTPONED', 'CANCELLED', 'SUSPENDED'].includes(status)) return false;
  return !hasStarted(m);
}

export async function fetchRealMatches(): Promise<Match[] | null> {
  try {
    const response = await fetch('/api/matches');
    if (!response.ok) return null;

    const rawData = await response.json();

    const matchesArray = Array.isArray(rawData)
      ? rawData
      : rawData.matches && Array.isArray(rawData.matches)
      ? rawData.matches
      : null;

    if (!matchesArray || matchesArray.length === 0) return null;

    return matchesArray.map((m: any, index: number) => {
      const homeName = m.homeTeam?.name || 'Local';
      const awayName = m.awayTeam?.name || 'Visitante';
      const leagueName = m.league || 'LIGA INTERNACIONAL';
      const { timeBadge, isToday } = formatMatchDateTime(m.utcDate);

      // La predicción YA viene calculada por el motor real (Poisson +
      // Dixon-Coles) desde /api/matches, usando estadísticas reales de la
      // tabla de posiciones cuando están disponibles. Aquí solo la
      // transportamos — nada se inventa en este archivo.
      const ai = m.aiPrediction || {};
      const probs = m.probs || { home: 0, draw: 0, away: 0 };

      return {
        id: String(m.id || index + 1),
        league: leagueName.toUpperCase(),
        flag: getLeagueEmoji(leagueName),
        homeTeam: {
          name: homeName,
          logo: m.homeTeam?.crest || '',
          // Racha real si football-data la proporcionó para esta competición;
          // si no está disponible, queda vacía (no se inventa una racha falsa).
          form: m.homeTeam?.form || [],
          last5: m.homeTeam?.last5 || [],
        },
        awayTeam: {
          name: awayName,
          logo: m.awayTeam?.crest || '',
          form: m.awayTeam?.form || [],
          last5: m.awayTeam?.last5 || [],
        },
        score: {
          home: m.score?.home ?? 0,
          away: m.score?.away ?? 0,
        },
        probs,
        probabilities: probs,
        // Sin 'stats': posesión, tiros y córners no tienen fuente real de datos.
        status: m.status || 'SCHEDULED',
        time: timeBadge,
        kickoff: m.utcDate,
        dateCategory: isToday ? 'HOY' : ('PROXIMOS' as any),
        hasRealStats: Boolean(m.hasRealStats),
        aiPrediction: {
          recommendation: ai.recommendation || 'Sin selección (sin datos del modelo)',
          // Probabilidad del favorito (número puro, sin %). 0 = sin dato.
          confidence: ai.confidence ?? 0,
          homeWin: ai.homeWin ?? probs.home,
          draw: ai.draw ?? probs.draw,
          awayWin: ai.awayWin ?? probs.away,
          reasoning: ai.reasoning || '',
          xGHome: ai.xGHome,
          xGAway: ai.xGAway,
          topCorrectScores: ai.topCorrectScores,
        },
      };
    });
  } catch (error) {
    console.error('Error al procesar la API de fútbol:', error);
    return null;
  }
}