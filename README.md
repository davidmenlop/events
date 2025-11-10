# events — Marketing Events sync to custom object

This repository contains a simple script to synchronize Marketing Events (HubSpot) with a custom CRM object.

Contents

- `events.js`: main function that fetches events from the Marketing API, filters by creation date of the script run day, and creates records in a custom HubSpot object.
- `test.js`: test runner that invokes `main` and prints the result to the console.

Behavior summary

- Fetches paginated events from `https://api.hubapi.com/marketing/v3/marketing-events/`.
- Detects the creation date (`hs_createdate` or equivalent fields in returned objects) and converts to milliseconds when necessary.
- Filters events whose `hs_createdate` (or equivalent) fall within the script execution day (00:00:00 — 23:59:59 local time).
- For each event of the day:
  - Checks if a custom object record already exists by `evento_marketing_id` (prevents duplicates by ID).
  - If not found by ID, checks if a record exists with the same `nombre_del_evento` and skips creation to avoid HubSpot validation errors.
  - If not found by ID nor name, creates the record in the custom object.

Run locally (Windows PowerShell)

Open PowerShell and run:

```powershell
cd C:\Users\david\Desktop\events
node test.js
```

Expected output

- Informational logs about pages fetched and total event count.
- A final summary printed by the `callback` with fields such as `totalEvents`, `todayEvents`, `createdCount`, `skippedCount`, and `failedCount`.

Security and access token

- Currently the token (`accessToken`) is in cleartext inside `events.js` for quick testing. **Do not** commit this token to public repositories.
- Recommended: move the token to an environment variable and read it at runtime. Example:

```powershell
$env:HUBSPOT_PAT = "pat-..."
# In Node: const accessToken = process.env.HUBSPOT_PAT
```

Suggested improvements (optional)

- Replace `console.log` with a logger that supports levels (info/debug/error) and control via a `DEBUG` variable.
- Implement updating (PATCH) of existing records to attach `evento_marketing_id` when a name match is found.
- Add retry/backoff for HTTP requests and improved pagination resilience.
- Add unit tests that mock HTTP calls (e.g., with `nock`).

Notes

- The script was adapted to detect creation dates in multiple locations and formats (ms or ISO timestamps) and to avoid creation failures due to duplicate names.
- If you want any of the suggested improvements (e.g., use environment variables for the token, update existing records instead of skipping, or reduce logs), tell me which and I will implement it.

---

# events — sincronización de Marketing Events a objeto custom (ES)

Este repositorio contiene un script simple para sincronizar eventos de Marketing (HubSpot) con un objeto CRM personalizado.

Contenido

- `events.js`: función principal que obtiene eventos desde la API de Marketing, filtra por fecha de creación del día de ejecución y crea registros en un objeto personalizado en HubSpot.
- `test.js`: script de prueba que ejecuta `main` y muestra en consola el resultado.

Resumen del comportamiento

- Obtiene páginas de eventos desde `https://api.hubapi.com/marketing/v3/marketing-events/`.
- Detecta la fecha de creación (`hs_createdate` o campos equivalentes en los objetos retornados) y la convierte a milisegundos cuando es necesario.
- Filtra los eventos cuyo `hs_createdate` (o equivalente) esté dentro del día de ejecución (00:00:00 - 23:59:59 local).
- Para cada evento del día:
  - Verifica si ya existe un registro en el objeto custom por `evento_marketing_id` (evita duplicados por ID).
  - Si no existe por ID, verifica si ya existe un registro con el mismo `nombre_del_evento` y lo salta para evitar errores de validación (VALIDATION_ERROR) en HubSpot.
  - Si no existe por ID ni por nombre, crea el registro en el objeto custom.

Ejecutar localmente (Windows PowerShell)

Abre PowerShell y ejecuta:

```powershell
cd C:\Users\david\Desktop\events
node test.js
```

Salida esperada

- Logs informativos sobre páginas obtenidas y conteo total de eventos.
- Un resumen final impreso por el `callback` con campos como `totalEvents`, `todayEvents`, `createdCount`, `skippedCount` y `failedCount`.

Seguridad y token de acceso

- Actualmente el token (`accessToken`) está en claro dentro de `events.js` para pruebas rápidas. **No** dejes este token en repositorios públicos.
- Recomendado: mover el token a una variable de entorno y leerlo en tiempo de ejecución. Por ejemplo:

```powershell
$env:HUBSPOT_PAT = "pat-..."
# En Node: const accessToken = process.env.HUBSPOT_PAT
```

Mejoras sugeridas (opcional)

- Reemplazar `console.log` por un logger con niveles (info/debug/error) y controlar mediante una variable `DEBUG`.
- Implementar actualización (PATCH) de registros existentes para enlazar `evento_marketing_id` cuando haya correlación por nombre.
- Manejar paginación/resiliencia con reintentos exponenciales en llamadas HTTP.
- Escribir tests unitarios que mockeen las llamadas HTTP (por ejemplo con `nock`).

Notas finales

- El script fue adaptado para filtrar por la fecha de creación en milisegundos y para evitar fallos por duplicados de nombres.
- Si quieres que implemente cualquiera de las mejoras (p. ej. usar variables de entorno, actualizar registros existentes en lugar de saltarlos, o silenciar logs), dime cuál prefieres y lo hago.
