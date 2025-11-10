exports.main = async (event, callback) => {
  const accessToken = "add access token here"; // Reemplazar con un token válido
  const EVENTS_API = "https://api.hubapi.com/marketing/v3/marketing-events/";
  const CUSTOM_OBJECT_API =
    "https://api.hubapi.com/crm/v3/objects/(add custom object ID)/";

  // 🔹 1. Obtener todos los eventos de Marketing
  const getMarketingEvents = async () => {
    const events = [];
    let after;

    do {
      let url = `${EVENTS_API}?limit=100`;
      if (after) url += `&after=${after}`;

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const errorData = await res.json();
        console.error(
          `❌ Error al obtener eventos (${res.status}):`,
          errorData
        );
        throw new Error(`Error al obtener eventos: ${res.statusText}`);
      }
      const data = await res.json();
      console.log(
        `📍 Página obtenida: ${data.results?.length || 0} eventos encontrados`
      );
      events.push(...(data.results || []));
      after = data.paging?.next?.after;
    } while (after);

    console.log(`✅ Total de eventos obtenidos: ${events.length}`);
    return events;
  };

  // 🔹 2. Filtrar eventos por fecha de creación del día actual
  const filterEventsByToday = (events) => {
    // Obtener fecha actual en milisegundos (inicio del día)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.getTime();

    // Fin del día (23:59:59)
    const todayEnd = todayStart + 24 * 60 * 60 * 1000 - 1;

    // Filtrar por rango del día actual (start..end)

    const findHsCreatedate = (event) => {
      // 1) Top-level numeric or string
      if (event.hs_createdate) return event.hs_createdate;
      if (event.hsCreateDate) return event.hsCreateDate;

      // 2) createdAt ISO timestamp
      if (event.createdAt) return event.createdAt;

      // 3) properties/customProperties common shapes
      if (event.properties && event.properties.hs_createdate) {
        const v = event.properties.hs_createdate;
        return typeof v === "object" && v.value ? v.value : v;
      }
      if (event.customProperties && event.customProperties.hs_createdate) {
        const v = event.customProperties.hs_createdate;
        return typeof v === "object" && v.value ? v.value : v;
      }

      // 4) customProperties as array
      if (Array.isArray(event.customProperties)) {
        const found = event.customProperties.find(
          (p) =>
            p.name === "hs_createdate" ||
            p.propertyName === "hs_createdate" ||
            p.key === "hs_createdate"
        );
        if (found) return found.value || found;
      }

      // 5) búsqueda recursiva por clave
      const stack = [event];
      while (stack.length) {
        const obj = stack.pop();
        if (!obj || typeof obj !== "object") continue;
        for (const k of Object.keys(obj)) {
          if (k === "hs_createdate") {
            const v = obj[k];
            return typeof v === "object" && v.value ? v.value : v;
          }
          const val = obj[k];
          if (val && typeof val === "object") stack.push(val);
        }
      }

      return null;
    };

    const filtered = events.filter((event) => {
      const candidate = findHsCreatedate(event);
      if (!candidate && candidate !== 0) return false;

      // candidate can be milliseconds number, numeric string, or ISO string
      let ms = null;
      if (typeof candidate === "number") ms = candidate;
      else if (/^\d+$/.test(String(candidate))) ms = parseInt(candidate);
      else {
        // try parse ISO
        const parsed = Date.parse(String(candidate));
        if (!isNaN(parsed)) ms = parsed;
      }

      if (!ms) return false;

      return ms >= todayStart && ms <= todayEnd;
    });
    // Retornar los eventos filtrados por la fecha de creación (sin logs de debug)
    // Mostrar sólo el conteo final
    console.log(`📅 Eventos encontrados hoy: ${filtered.length}`);
    return filtered;
  };

  // 🔹 3. Verificar si el evento ya existe en el custom object
  const eventExists = async (eventId) => {
    const res = await fetch(`${CUSTOM_OBJECT_API}/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filterGroups: [
          {
            filters: [
              {
                propertyName: "evento_marketing_id",
                operator: "EQ",
                value: eventId,
              },
            ],
          },
        ],
        properties: ["evento_marketing_id"],
      }),
    });

    const data = await res.json();
    return data.total > 0;
  };

  // Buscar por nombre para evitar errores de duplicado en la propiedad nombre_del_evento
  const recordExistsByName = async (name) => {
    if (!name) return false;
    const res = await fetch(`${CUSTOM_OBJECT_API}/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filterGroups: [
          {
            filters: [
              {
                propertyName: "nombre_del_evento",
                operator: "EQ",
                value: name,
              },
            ],
          },
        ],
        properties: ["nombre_del_evento"],
      }),
    });

    const data = await res.json();
    return data.total > 0;
  };

  // 🔹 4. Crear un nuevo registro en el objeto personalizado
  const createCustomRecord = async (eventData) => {
    const body = {
      properties: {
        nombre_del_evento: eventData.eventName || null,
        fecha_de_inicio: eventData.startDateTime || null,
        fecha_de_finalizacion: eventData.endDateTime || null,
        organizador: eventData.eventOrganizer || null,
        descripci_n: eventData.eventDescription || null,
        url: eventData.eventUrl || null,
        evento_marketing_id: eventData.objectId,
        hs_pipeline: "799750185", // Seguimiento de eventos
        hs_pipeline_stage: "1173950884", // 1 | Evento
      },
    };

    const res = await fetch(CUSTOM_OBJECT_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error("❌ Error creando record:", data);
      throw new Error(
        `Error creando record: ${data.message || res.statusText}`
      );
    }

    return {
      id: data.id,
      nombre_del_evento: body.properties.nombre_del_evento,
    };
  };

  // 🔹 5. Lógica principal
  try {
    const allEvents = await getMarketingEvents();
    const todayEvents = filterEventsByToday(allEvents);
    const createdEvents = [];
    const skippedEvents = [];
    const failedEvents = [];

    for (const e of todayEvents) {
      try {
        const alreadyExistsById = await eventExists(e.id);
        if (alreadyExistsById) {
          skippedEvents.push({ name: e.eventName, reason: "exists_by_id" });
          console.log(`⏭️  Evento ya existe por ID: ${e.eventName}`);
          continue;
        }

        // Evitar crear si ya existe un registro con el mismo nombre (previene VALIDATION_ERROR)
        const nameExists = await recordExistsByName(e.eventName);
        if (nameExists) {
          skippedEvents.push({ name: e.eventName, reason: "exists_by_name" });
          console.log(`⏭️  Evento ya existe por nombre: ${e.eventName}`);
          continue;
        }

        const created = await createCustomRecord(e);
        createdEvents.push(created);
        console.log(`✅ Evento creado: ${created.nombre_del_evento}`);
      } catch (eventErr) {
        failedEvents.push({
          name: e.eventName,
          error: eventErr.message,
        });
        console.error(
          `❌ Error creando evento "${e.eventName}":`,
          eventErr.message
        );
      }
    }

    // ✅ Resultado final al callback
    callback({
      outputFields: {
        totalEvents: allEvents.length,
        todayEvents: todayEvents.length,
        createdCount: createdEvents.length,
        skippedCount: skippedEvents.length,
        failedCount: failedEvents.length,
        createdEvents: JSON.stringify(createdEvents, null, 2),
        skippedEvents: JSON.stringify(skippedEvents, null, 2),
        failedEvents: JSON.stringify(failedEvents, null, 2),
      },
    });
  } catch (err) {
    console.error("❌ Error general:", err);
    callback({
      outputFields: {
        error: err.message,
        totalEvents: 0,
        todayEvents: 0,
        createdCount: 0,
        createdEvents: "[]",
      },
    });
  }
};
