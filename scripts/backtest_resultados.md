# Backtest del motor de RadarScore

Partidos evaluados por configuración: **3142** (ligas: PL, PD, BL1, SA, FL1, ELC, DED, PPL; temporadas: 2025, 2026).
Cada partido se predijo usando solo los resultados anteriores a su fecha.

Cómo leer: **log loss** y **Brier** mientras más bajos mejor (miden si las probabilidades son buenas, no solo si el favorito acierta). Un modelo útil debe batir a la referencia sin modelo.

## 1. Comparación de configuraciones (resultado 1X2)

| Configuración | Log loss | Brier | Acierto del favorito | Sesgo de goles |
| --- | --- | --- | --- | --- |
| Referencia sin modelo (frecuencia de la liga) | 1.080 | 0.654 | 42.7% | — |
| ANTERIOR (producción antes del cambio) | 1.044 | 0.628 | 47.5% | +0.11 |
| NUEVA (producción ahora): total + liga dinámica, shrink 0.45 | 1.026 | 0.615 | 48.7% | -0.01 |
| total + liga dinámica, shrink 0.4 | 1.026 | 0.614 | 49.1% | -0.02 |
| total + liga dinámica, shrink 0.5 | 1.026 | 0.615 | 48.7% | -0.01 |
| total + liga dinámica, shrink 0.6 | 1.031 | 0.619 | 48.1% | -0.01 |
| total + liga dinámica, shrink 0.7 | 1.039 | 0.625 | 47.5% | -0.00 |
| total + liga dinámica, shrink 0.8 | 1.050 | 0.632 | 47.1% | -0.00 |
| total + liga dinámica, shrink 0.9 | 1.064 | 0.640 | 46.7% | -0.00 |
| total + liga dinámica, shrink 1 | 1.081 | 0.650 | 46.4% | -0.00 |
| local/visita + liga dinámica, shrink 0.4 | 1.029 | 0.617 | 48.9% | -0.03 |
| local/visita + liga dinámica, shrink 0.5 | 1.030 | 0.617 | 48.8% | -0.03 |
| local/visita + liga dinámica, shrink 0.6 | 1.033 | 0.620 | 48.8% | -0.03 |
| local/visita + liga dinámica, shrink 0.7 | 1.039 | 0.623 | 48.3% | -0.04 |
| local/visita + liga dinámica, shrink 0.8 | 1.048 | 0.628 | 48.2% | -0.05 |
| local/visita + liga dinámica, shrink 0.9 | 1.057 | 0.634 | 48.2% | -0.06 |
| local/visita + liga dinámica, shrink 1 | 1.069 | 0.640 | 48.1% | -0.07 |

Sesgo de goles = goles totales que predice el modelo menos los reales, en promedio por partido (cerca de 0 es lo ideal).

**Mejor configuración por log loss:** total + liga dinámica, shrink 0.4 (1.026). Producción anterior: 1.044. Producción nueva: 1.026. Referencia sin modelo: 1.080.
La producción nueva mejora a la referencia en 0.054 de log loss.

## 2. Calibración de la producción nueva (NUEVA (producción ahora): total + liga dinámica, shrink 0.45)

Si el modelo dice 60%, debería acertar cerca de 60%. Se agrupan todas las probabilidades (local, empate y visita).

| Probabilidad dicha | Veces | Ocurrió realmente |
| --- | --- | --- |
| 0%–15% (media 12%) | 142 | 9.2% |
| 15%–25% (media 21%) | 2730 | 22.4% |
| 25%–35% (media 29%) | 2795 | 27.7% |
| 35%–45% (media 39%) | 1911 | 38.1% |
| 45%–55% (media 49%) | 1182 | 48.1% |
| 55%–65% (media 59%) | 478 | 63.4% |
| 65%–80% (media 69%) | 180 | 76.7% |

## 3. "Prob. del favorito": ¿coincide con lo que ocurre?

Es el número que muestra la página. Si dice 55%, el favorito debería ganar cerca de 55% de las veces.

| Prob. dicha | Partidos | Prob. media dicha | El favorito acertó |
| --- | --- | --- | --- |
| 0%–40% | 362 | 38.1% | 36.7% |
| 40%–45% | 932 | 41.9% | 40.9% |
| 45%–50% | 690 | 46.9% | 46.2% |
| 50%–55% | 492 | 51.8% | 50.8% |
| 55%–60% | 302 | 56.8% | 61.3% |
| 60%–65% | 176 | 61.9% | 67.0% |
| 65%–70% | 101 | 66.6% | 74.3% |
| 70%–100% | 87 | 73.6% | 79.3% |

## 4. Mercados de goles (producción nueva)

| Mercado | Brier del modelo | Brier de la referencia (frecuencia global) | Frecuencia real |
| --- | --- | --- | --- |
| Más de 2.5 goles | 0.247 | 0.248 | 54.4% |
| Ambos anotan | 0.246 | 0.247 | 55.6% |

## 5. Aciertos de la "selección del modelo" por tipo

La tasa base es cuántas veces ocurre ese resultado en TODOS los partidos evaluados; una selección solo aporta si acierta más que su tasa base.

| Tipo de selección | Veces | Acertó | Tasa base |
| --- | --- | --- | --- |
| Sin selección con ventaja clara | 2079 (66% de los partidos) | — | — |
| Gana visita | 332 (11% de los partidos) | 60.5% | 31.1% |
| Doble oportunidad: local o empate | 314 (10% de los partidos) | 84.7% | 68.9% |
| Gana local | 236 (8% de los partidos) | 75.8% | 43.3% |
| Doble oportunidad: visita o empate | 181 (6% de los partidos) | 76.8% | 56.7% |

## 6. Por liga (producción nueva)

| Liga | Partidos | Log loss | Referencia | Acierto del favorito |
| --- | --- | --- | --- | --- |
| PL | 420 | 1.050 | 1.084 | 46.7% |
| PD | 431 | 1.015 | 1.060 | 49.4% |
| BL1 | 324 | 1.009 | 1.076 | 52.5% |
| SA | 420 | 1.001 | 1.080 | 53.8% |
| FL1 | 323 | 1.026 | 1.081 | 48.0% |
| ELC | 546 | 1.075 | 1.084 | 41.0% |
| DED | 349 | 1.039 | 1.088 | 49.0% |
| PPL | 329 | 0.963 | 1.087 | 53.2% |
