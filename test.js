// 📋 Script de prueba para procesar eventos sin conectar a HubSpot

// Datos de ejemplo basados en tu respuesta de EVENTS_API
const mockEventsResponse = {
  results: [
    {
      eventName: "Test",
      eventType: "Test",
      startDateTime: "2025-11-06T13:00:00Z",
      endDateTime: "2025-11-08T13:00:00Z",
      eventOrganizer: "Test",
      eventDescription: "Test",
      eventUrl: null,
      eventCancelled: false,
      eventCompleted: false,
      customProperties: [
        {
          name: "pipeline",
          value: "default",
        },
        {
          name: "simpleevents_event_location",
          value: "Test",
        },
      ],
      objectId: "496825886022",
      eventStatus: "ONGOING",
      createdAt: "2025-11-14T10:00:00.000Z", // Fecha de hoy para el test
    },
    {
      eventName: "20251202 Prueba TI 7",
      eventType: "Onsite - In Person",
      startDateTime: "2025-12-02T11:00:00Z",
      endDateTime: "2025-12-02T12:00:00Z",
      eventOrganizer: "ICARE - SimpleEvents.io",
      eventDescription: "Prueba TI 7",
      eventUrl: "https://app.simpleevents.io/event/8002",
      customProperties: [
        {
          name: "simpleevents_configuration",
          value: "eyJmb3JtSUQi...",
        },
        {
          name: "simpleevents_event_location",
          value: "Icare | El Golf 40, Piso Zócalo, Las Condes",
        },
        // Sin propiedad pipeline - debería usar "default"
      ],
      objectId: "497326171656",
      eventStatus: "UPCOMING",
      createdAt: "2025-11-14T12:30:00.000Z", // Fecha de hoy para el test
    },
    {
      eventName: "Evento con pipeline 732960029",
      eventType: "Webinar",
      startDateTime: "2025-11-15T15:00:00Z",
      endDateTime: "2025-11-15T16:00:00Z",
      eventOrganizer: "Cebra",
      eventDescription: "Test con pipeline 732960029",
      eventUrl: null,
      customProperties: [
        {
          name: "pipeline",
          value: "732960029",
        },
        {
          name: "simpleevents_event_location",
          value: "Online",
        },
      ],
      objectId: "999999999991",
      eventStatus: "UPCOMING",
      createdAt: "2025-11-14T14:15:00.000Z", // Fecha de hoy para el test
    },
    {
      eventName: "Evento con pipeline 733263424",
      eventType: "Conference",
      startDateTime: "2025-11-16T10:00:00Z",
      endDateTime: "2025-11-16T17:00:00Z",
      eventOrganizer: "Tech Corp",
      eventDescription: "Test con pipeline 733263424",
      eventUrl: "https://example.com/event",
      customProperties: [
        {
          name: "pipeline",
          value: "733263424",
        },
        {
          name: "simpleevents_event_location",
          value: "Santiago",
        },
      ],
      objectId: "999999999992",
      eventStatus: "UPCOMING",
      createdAt: "2025-11-14T16:30:00.000Z", // Fecha de hoy para el test
    },
    {
      eventName: "Evento con pipeline no mapeado",
      eventType: "Workshop",
      startDateTime: "2025-11-17T14:00:00Z",
      endDateTime: "2025-11-17T18:00:00Z",
      eventOrganizer: "Unknown Org",
      eventDescription: "Test con pipeline no encontrado en mapeo",
      eventUrl: null,
      customProperties: [
        {
          name: "pipeline",
          value: "999888777",
        },
        {
          name: "simpleevents_event_location",
          value: "Remote",
        },
      ],
      objectId: "999999999993",
      eventStatus: "UPCOMING",
      createdAt: "2025-11-14T18:45:00.000Z", // Fecha de hoy para el test
    },
  ],
};

// 🔹 Función para extraer pipeline de customProperties (copiada del main)
const getPipelineFromCustomProperties = (customProperties) => {
  if (!Array.isArray(customProperties)) {
    console.log("⚠️  customProperties no es un array o está vacío");
    return "default";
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
  return "default";
};

// 🔹 Función para filtrar eventos por fecha de hoy (simplificada para el test)
const filterEventsByToday = (events) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStart = today.getTime();
  const todayEnd = todayStart + 24 * 60 * 60 * 1000 - 1;

  const filtered = events.filter((event) => {
    if (!event.createdAt) return false;
    const eventDate = new Date(event.createdAt).getTime();
    return eventDate >= todayStart && eventDate <= todayEnd;
  });

  console.log(`📅 Eventos encontrados hoy: ${filtered.length}`);
  return filtered;
};

// 🔹 Mapear dealstage según pipelineValue (copiada del main)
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

// 🔹 Simular creación de deal (sin HubSpot)
const simulateCreateDeal = (eventData) => {
  const pipelineValue = getPipelineFromCustomProperties(
    eventData.customProperties
  );
  const dealStage = getDealStageByPipeline(pipelineValue);

  const dealData = {
    properties: {
      dealname: eventData.eventName || null,
      fecha_hora_de_inicio: eventData.startDateTime || null,
      fecha_hora_fin: eventData.endDateTime || null,
      organizador: eventData.eventOrganizer || null,
      description: eventData.eventDescription || null,
      url_evento: eventData.eventUrl || null,
      evento_marketing_id: eventData.objectId,
      tipo_de_evento_de_marketing: eventData.eventType || null,
      hs_pipeline: pipelineValue,
      dealstage: dealStage,
    },
  };

  console.log(`✅ Deal simulado creado para "${eventData.eventName}"`);
  console.log(`   📋 Pipeline: ${pipelineValue}`);
  console.log(`   🎯 Deal Stage: ${dealStage}`);
  return {
    id: `mock_${Math.random().toString(36).substr(2, 9)}`,
    nombre_del_evento: dealData.properties.dealname,
    pipeline: pipelineValue,
    dealstage: dealStage,
  };
};

// 🔹 Ejecutar test principal
console.log("🚀 Iniciando test de procesamiento de eventos...\n");

try {
  console.log("📊 Procesando respuesta de EVENTS_API mock...");

  const allEvents = mockEventsResponse.results;
  console.log(`📍 Total de eventos en respuesta: ${allEvents.length}`);

  const todayEvents = filterEventsByToday(allEvents);
  console.log(`📅 Eventos de hoy para procesar: ${todayEvents.length}\n`);

  const processedDeals = [];

  console.log("🔄 Procesando cada evento:\n");

  todayEvents.forEach((event, index) => {
    console.log(`--- Evento ${index + 1}: ${event.eventName} ---`);
    console.log(
      `📋 customProperties:`,
      JSON.stringify(event.customProperties, null, 2)
    );

    const deal = simulateCreateDeal(event);
    processedDeals.push(deal);

    console.log(`💼 Deal creado:`, deal);
    console.log("");
  });

  console.log("📋 RESUMEN FINAL:");
  console.log(`✅ Total de deals procesados: ${processedDeals.length}`);
  console.log("📄 Deals creados:", JSON.stringify(processedDeals, null, 2));
} catch (err) {
  console.error("❌ Error en el test:", err);
}
