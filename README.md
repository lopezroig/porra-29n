# Porra 29-N

Web para la porra de las generales del 29-N: cada amigo reparte los 350 escaños,
las apuestas se cierran el domingo a las 20:00 y el ranking se mueve en directo con el escrutinio.
Gana quien sume menos escaños de diferencia en todos los partidos (empate: más plenos).

## Puesta en marcha en Vercel

1. **Importar**: vercel.com/new → importa `lopezroig/porra-29n` → Framework "Other" → Deploy.
2. **Base de datos**: en el proyecto, pestaña *Storage* → *Create Database* → **Upstash for Redis** (plan gratis) → *Connect* al proyecto. Vercel añade solo `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
3. **Variables** (*Settings → Environment Variables*):
   - `GROUP_CODE`: el código que pasas por el grupo para poder apostar (ej. `porra2026`).
   - `ADMIN_CODE`: tu clave para el panel de admin (`/#admin`). Que sea larga.
   - `RESULTS_URL` (opcional): URL del JSON del escrutinio. También se puede poner desde el panel.
   - `DEADLINE` (opcional): cierre de apuestas, por defecto `2026-11-29T20:00:00+01:00`.
4. **Redeploy** (*Deployments → ⋯ → Redeploy*) para que coja las variables.

## Noche electoral

- **Automático**: en `/#admin` pega la URL del JSON de resultados, pulsa *Probar* y, si los escaños cuadran, *Guardar URL*. El servidor lo lee cada 20 s y todo el mundo lo ve.
- **Manual** (si el automático falla): en el mismo panel, mete escaños y % escrutado y pulsa *Guardar y pasar a manual*.
- Los partidos que el escrutinio no reconozca van a *Otros*; el botón *Probar* te dice cuáles.

## Local

```
node dev/server.js        # http://localhost:3000, guarda en memoria
GROUP_CODE=x ADMIN_CODE=y node dev/server.js
npm test                  # pruebas del lector del escrutinio
```
