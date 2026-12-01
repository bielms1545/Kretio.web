# Diario

Mi diario personal en el móvil. Tiene cinco secciones:

- **Hoy**: tu frase fijada, el Top 3 del día, el resto de tareas (tachables) y las pendientes de días anteriores, que puedes pasar a hoy o descartar.
- **Objetivos**: de vida, del año, del mes y de la semana. Cada uno muestra su % de progreso, calculado con las tareas y sub-objetivos enlazados.
- **Diario**: evaluación del día (productividad, ánimo, energía y sueño), tres preguntas y texto libre. Se guarda automáticamente.
- **Frases**: tu colección. La que fijes 📌 aparece cada día en «Hoy».
- **Stats**: medias de 7 días, % de tareas hechas, racha, gráfica de 14 días y mapa de calor.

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
2. Abre **SQL Editor**, pega el contenido de `supabase/migrations/0001_init.sql` y pulsa **Run**. Esto crea las tablas con seguridad por filas (RLS), así que cada usuario solo puede ver sus propios datos.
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
