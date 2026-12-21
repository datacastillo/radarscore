# RadarScore — Reglas de Arquitectura y Convenciones

Este documento establece las reglas obligatorias de desarrollo, seguridad e integridad de datos para RadarScore. Aider y Gemini deben cumplir estas reglas en todas las modificaciones de código.

---

## 1. Regla No Negociable: Integridad de Datos
- **Prohibido inventar datos:** Ningún dato mostrado en la UI puede ser mockeado, inventado o generado aleatoriamente (ej. generadores pseudo-aleatorios de picks).
- Si un dato no está disponible en la API externa (`football-data.org`), **debe notificarse explícitamente en la UI** (ej. badge `⚠️ Datos limitados para este partido`).
- Todas las predicciones deben derivarse del motor estadístico real (`lib/poissonEngine.ts`) con datos de standings reales.

---

## 2. Stack Técnico
- **Frontend:** Next.js (App Router), TypeScript (tipado estricto, prohibido `any`), Tailwind CSS.
- **Backend/DB:** Supabase (PostgreSQL, Auth, Storage, Realtime).
- **Hosting:** Vercel.
- **IA Engine:** Google Gemini API (`gemini-3.5-flash`, `gemini-3.1-flash-lite`, `gemini-2.5-flash`).
- **Datos Deportivos:** `football-data.org` (Plan gratuito, **límite de 10 peticiones/minuto**).

---

## 3. Seguridad y Políticas RLS (Supabase)
- **RLS Activo:** Todas las tablas deben tener RLS habilitado. **Prohibido crear políticas permisivas generales (`ALL/true`)**.
- **Tabla `profiles`:**
  - El cliente solo puede editar: `username`, `full_name`, `avatar_url`, `bio`, `terms_accepted_at`.
  - Columnas protegidas: `rol`, `yield_rate`, `win_rate`, `total_profit`, `total_picks` solo son modificables mediante funciones `SECURITY DEFINER`.
- **Tabla `tickets`:**
  - Los usuarios NO pueden editar un ticket publicado (solo borrarlo si su status es `PENDING`).
  - Solo admins (`profiles.rol = 'admin'`) pueden cambiar el status a `WIN`, `LOSS`, o `VOID`.
- **Tabla `notifications`:** Sin política de `INSERT` para clientes; solo se crean mediante triggers de base de datos.
- **Storage (`ticket-screenshots`):** Límite estricto de 5 MB y tipos MIME de imagen validados en el servidor.
- **Funciones `SECURITY DEFINER`:** `handle_new_user()`, `update_user_stats()`, `recalculate_user_stats()`, `notify_ticket_resolved()`. Revocar `EXECUTE` a `PUBLIC/anon` según corresponda.

---

## 4. Componentes y UI
- **Consolidación de Componentes:** 
  - Todo lo relacionado con vista de partidos DEBE usar los componentes compartidos `components/MatchCard.tsx` y `components/MatchModal.tsx`.
  - Prohibido duplicar la lógica de partidos en rutas como `/comunidad` o `/partidos`.
- **Cálculo de Estadísticas:** `/ranking`, `/perfil/[username]` y `/perfil` deben leer directamente `profiles.yield_rate`, `win_rate` y `total_profit`. NUNCA recalcular métricas en el cliente.
- **Formato de datos:** `aiPrediction.confidence` viaja como número puro. La UI agrega el símbolo `%`. No duplicar el símbolo.
- **Nombres de Ligas (`football-data.org`):**
  - La Liga se llama `"Primera Division"`.
  - Championship contiene `"CHAMPIONS"` como substring.

---

## 5. Integración con Gemini (`app/api/analyze/route.ts`)
- Requiere autenticación activa de Supabase (`Authorization: Bearer <token>`).
- Rate limit: máximo 20 peticiones / 10 min por usuario.
- **Configuración de Razonamiento:** Al usar modelos con capacidad de "thinking", incluir obligatoriamente `thinkingConfig: { thinkingBudget: 0 }` para evitar truncar `maxOutputTokens` o generar artefactos en la respuesta.

---

## 6. Archivos Deprecados (NO Recrear)
- Tabla: `ticket_comments`.
- Componentes: `StaticPickCarousel.tsx`, `StandingsModal.tsx`, `Header.tsx`.