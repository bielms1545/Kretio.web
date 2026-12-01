# Diario

Mi diario personal en el móvil. Tiene seis secciones:

- **Hoy**: tu frase fijada, el Top 3 del día, los hábitos de hoy, el resto de tareas (tachables) y las pendientes de días anteriores, que puedes pasar a hoy o descartar. El engranaje abre **Ajustes**.
- **Hábitos**: hábitos con días concretos (p. ej. L-X-V), racha actual 🔥, mejor racha, % de los últimos 30 días y los últimos 14 días para corregir olvidos.
- **Objetivos**: de vida, del año, del mes y de la semana. Cada uno muestra su % de progreso, calculado con las tareas y sub-objetivos enlazados.
- **Diario**: evaluación del día (productividad, ánimo, energía y sueño), tres preguntas y texto libre. Se guarda automáticamente. Muestra lo que escribiste hace un mes, seis meses y un año. Incluye una **revisión semanal** con resumen automático: tareas, productividad, hábitos, sueño y objetivos.
- **Frases**: tu colección. La que fijes 📌 aparece cada día en «Hoy».
- **Stats**: medias de 7 días, % de tareas hechas, racha, gráfica de 14 días, cumplimiento de hábitos y mapa de calor.
- **Ajustes**: notificaciones push con un recordatorio por la mañana para planificar y otro por la noche para evaluarte (solo si aún no lo has hecho).

## Notificaciones

- Las envía la Edge Function `supabase/functions/diary-push`. Una tarea de `pg_cron` la llama cada 15 minutos.
- Las claves VAPID las genera la propia función la primera vez y se guardan cifradas en **Supabase Vault**. No están en el repositorio.
- En iPhone solo funcionan con la app instalada en la pantalla de inicio (iOS 16.4 o posterior).

Stack: Vite + React + TypeScript, Supabase (base de datos y login) y PWA (se instala en el móvil como una app).

## Probarlo en local

```bash
npm install
```

```bash
npm run dev
```

Si no configuras Supabase, la app arranca en **modo demo** con datos de ejemplo guardados en el navegador.

## Conectar Supabase (una sola vez)

1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. Abre **SQL Editor** y ejecuta en orden los archivos de `supabase/migrations/` (`0001`, `0002`, `0003`). En `0003`, cambia la URL de la función por la de tu proyecto. Después despliega `supabase/functions/diary-push` con `verify_jwt` desactivado. Esto crea las tablas con seguridad por filas (RLS), así que cada usuario solo puede ver sus propios datos.
3. En **Authentication → Users → Add user**, crea tu usuario con email y contraseña (marca *Auto Confirm User*).
4. En **Authentication → Sign In / Providers**, desactiva **Allow new users to sign up**. La app es solo para ti y así nadie más puede registrarse.
5. Copia `.env.example` como `.env.local` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (en **Project Settings → API**).

## Publicarlo (Vercel)

1. Importa este repositorio en [vercel.com/new](https://vercel.com/new). Detecta Vite automáticamente.
2. En **Environment Variables**, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Haz el deploy y abre la URL en el móvil.

## Instalar en el móvil

- **iPhone (Safari)**: Compartir → *Añadir a pantalla de inicio*.
- **Android (Chrome)**: menú ⋮ → *Instalar aplicación*.
