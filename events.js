exports.main = async (event, callback) => {
  const accessToken = "// Reemplazar con un token válido";
  const EVENTS_API = "https://api.hubapi.com/marketing/v3/marketing-events/";
  const CUSTOM_OBJECT_API = "https://api.hubapi.com/crm/v3/objects/deals";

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

  // Buscar por nombre para evitar errores de duplicado en la propiedad dealname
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
                propertyName: "dealname",
                operator: "EQ",
                value: name,
              },
            ],
          },
        ],
        properties: ["dealname"],
      }),
    });

    const data = await res.json();
    return data.total > 0;
  };

  // 🔹 4. Extraer el valor del pipeline de customProperties
  const getPipelineFromCustomProperties = (customProperties) => {
    if (!Array.isArray(customProperties)) {
      console.log("⚠️  customProperties no es un array o está vacío");
      return "default"; // Pipeline por defecto
    }

    const pipelineProperty = customProperties.find(
      (prop) => prop.name === "pipeline"
    );
    if (pipelineProperty && pipelineProperty.value) {
      console.log(`📋 Pipeline encontrado: ${pipelineProperty.value}`);
      return pipelineProperty.value;
    }

    console.log(
      "⚠️  No se encontró la propiedad 'pipeline' en customProperties, usando 'default'"
    );
    return "default"; // Pipeline por defecto si no se encuentra
  };

  // 🔹 5. Mapear dealstage según pipelineValue
  const getDealStageByPipeline = (pipelineValue) => {
    const pipelineMapping = {
      default: "appointmentscheduled",
      732960029: "1067986567",
      733263424: "1068046680",
      733155504: "1067993111",
      732990838: "1067990364",
      733019304: "1068033893",
      733257614: "1068039530",
    };

    const dealStage = pipelineMapping[pipelineValue];
    if (dealStage) {
      console.log(
        `🎯 Deal stage asignado: ${dealStage} para pipeline: ${pipelineValue}`
      );
      return dealStage;
    }

    console.log(
      `⚠️  Pipeline '${pipelineValue}' no encontrado en mapeo, usando deal stage por defecto`
    );
    return "appointmentscheduled"; // Deal stage por defecto
  };

  // 🔹 6. Mapear organizador a valores válidos de HubSpot
  const mapOrganizerToValidOption = (organizer) => {
    if (!organizer) {
      console.log("⚠️  Organizador vacío, usando 'Icare' por defecto");
      return "Icare";
    }

    const organizerStr = organizer.toLowerCase();

    // Mapear basándose en palabras clave
    if (
      organizerStr.includes("icare") ||
      organizerStr.includes("simpleevents")
    ) {
      console.log(`🏢 Organizador mapeado: '${organizer}' → 'Icare'`);
      return "Icare";
    }

    if (organizerStr.includes("g12") || organizerStr.includes("cfo")) {
      console.log(`🏢 Organizador mapeado: '${organizer}' → 'G12'`);
      return "G12";
    }

    if (
      organizerStr.includes("legal") ||
      organizerStr.includes("ley") ||
      organizerStr.includes("juridico")
    ) {
      console.log(`🏢 Organizador mapeado: '${organizer}' → 'Legal'`);
      return "Legal";
    }

    // Si no coincide con ninguno, usar Icare por defecto
    console.log(
      `⚠️  Organizador '${organizer}' no reconocido, usando 'Icare' por defecto`
    );
    return "Icare";
  };

  // 🔹 7. Crear un nuevo registro en el objeto personalizado
  const createCustomRecord = async (eventData) => {
    // Extraer el pipeline de customProperties
    const pipelineValue = getPipelineFromCustomProperties(
      eventData.customProperties
    );

    // Obtener el deal stage correspondiente al pipeline
    const dealStage = getDealStageByPipeline(pipelineValue);

    // Mapear organizador a valor válido de HubSpot
    const validOrganizer = mapOrganizerToValidOption(
      eventData.hs_event_organizer
    );

    const body = {
      properties: {
        dealname: eventData.eventName || null,
        fecha_hora_de_inicio: eventData.startDateTime || null,
        fecha_hora_fin: eventData.endDateTime || null,
        organizador_evento: validOrganizer, // Organizador mapeado a valor válido
        description: eventData.eventDescription || null,
        url_evento: eventData.eventUrl || null,
        evento_marketing_id: eventData.objectId,
        tipo_de_evento_de_marketing: eventData.eventType || null,
        pipeline: pipelineValue, // Pipeline extraído de customProperties
        dealstage: dealStage, // Deal stage según el pipeline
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
      dealname: body.properties.dealname,
    };
  };

  // 🔹 8. Lógica principal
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
        console.log(`✅ Evento creado: ${created.dealname}`);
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
