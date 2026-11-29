import { createUser, listExecutiveUsers, listUsers, normalizeUsername } from './auth.js';
import {
  CATALOG_STORAGE_KEY,
  DEFAULT_CATALOG_SERVICES,
  activeCatalogServices,
  generateCatalogCode,
  normalizeCatalogService,
  validateCatalogService,
} from './utils/catalog.js';
import { localTodayISO } from './utils/entity-date.js';
import { formatRut, isValidRut, normalizeClRut } from './utils/field-formats.js';
import { MARKETING_STAGES, validateMarketingConfig } from './utils/marketing-config.js';
import { MODULE_CONFIG, loadModuleConfig, setActiveConfig } from './module-config.js';
import { validateTicketValues } from './utils/postventa.js';
import {
  generateEntityId,
  generateRecordId,
  loadEntities,
  loadDocuments,
  validateDocumentData,
  validateEntityData,
} from './storage.js';

export const DEMO_MARKER_KEY = 'erp_demo_dataset_v2';
export const DEMO_MARKER = '[DEMO CRM]';
export const DEMO_COUNTS = Object.freeze({
  clients: 20,
  activeClients: 18,
  archivedClients: 2,
  prospects: 10,
  interactions: 40,
  quotes: 12,
  tickets: 8,
  campaigns: 4,
  services: 8,
  sales: 6,
});
export const DEMO_RECORD_KEYS = Object.freeze({
  client: 'demo-client-',
  interaction: 'demo-interaction-',
  quote: 'demo-quote-',
  ticket: 'demo-ticket-',
  sale: 'demo-sale-',
  campaign: 'camp-demo-',
  service: 'svc-demo-',
});

const MARKETING_CONFIG_KEY = 'erp_marketing_config';
const ENTITIES_KEY = 'erp_entities';
const DOCUMENTS_KEY = 'erp_documents';

const CLIENT_NAMES = [
  'Camila Rojas',
  'Tomás Herrera',
  'Valentina Muñoz',
  'Sebastián Fuentes',
  'Fernanda Silva',
  'Matías Cortés',
  'Antonia Vargas',
  'Cristóbal Peña',
  'Javiera Araya',
  'Felipe Navarro',
  'Isidora Campos',
  'Diego Valenzuela',
  'Catalina Soto',
  'Andrés Morales',
  'Mariana Escobar',
  'Ignacio Bustos',
  'María José Toro',
  'Rodrigo Rivera',
  'Patricia Sanhueza',
  'Gabriel Venegas',
];

const COMPANIES = [
  'Andes Retail SpA',
  'Mapocho Logística Ltda.',
  'Biobío Servicios SpA',
  'Cordillera Tecnología Ltda.',
  'Arauco Comercial SpA',
  'Maipo Consultores Ltda.',
  'Loa Distribuidora SpA',
  'Elqui Soluciones Ltda.',
  'Aconcagua Industrial SpA',
  'Cautín Logística Ltda.',
  'Toltén Servicios SpA',
  'Futaleufú Comercial Ltda.',
  'Llanquihue Tecnología SpA',
  'Colina Ingeniería Ltda.',
  'Rancagua Soluciones SpA',
  'Talca Comercial Ltda.',
  'Chillán Servicios SpA',
  'Temuco Logística Ltda.',
  'Puerto Montt Retail SpA',
  'Arica Consultores Ltda.',
];

const BIRTHDATES = [
  '1984-03-12',
  '1979-07-25',
  '1991-11-04',
  '1986-02-18',
  '1994-09-30',
  '1981-05-21',
  '1988-12-09',
  '1976-08-14',
  '1993-01-27',
  '1985-06-03',
  '1990-10-16',
  '1982-04-28',
  '1996-07-11',
  '1978-11-22',
  '1987-03-05',
  '1992-09-19',
  '1980-12-01',
  '1989-05-13',
  '1975-02-24',
  '1995-08-08',
];

const RUBROS = [
  'Dependiente',
  'Independiente formal',
  'Independiente informal',
  'Jubilado',
  'Dueño/a de casa',
  'Estudiante',
  'FFAA',
  'Rentista',
  'Jubilado - FFAA',
  'Cesante',
];

const CHANNELS = ['llamada', 'correo', 'reunion', 'whatsapp'];

const CAMPAIGN_SPECS = [
  {
    id: 'camp-demo-01',
    name: 'Campaña Modernización ERP',
    stage: MARKETING_STAGES[0],
    startOffset: -120,
    endOffset: -15,
    status: 'activa',
    action: 'create_document',
    executive: 'user-ventas',
    targetStage: '',
    notes: 'Captación de pymes que requieren renovar su sistema comercial.',
  },
  {
    id: 'camp-demo-02',
    name: 'Campaña Capacitación Regional',
    stage: MARKETING_STAGES[1],
    startOffset: -105,
    endOffset: -5,
    status: 'activa',
    action: 'assign_executive',
    executive: 'user-gerente',
    targetStage: 'en_proceso',
    notes: 'Seguimiento de clientes interesados en capacitación presencial.',
  },
  {
    id: 'camp-demo-03',
    name: 'Campaña Soporte Preventivo',
    stage: MARKETING_STAGES[2],
    startOffset: -90,
    endOffset: 20,
    status: 'activa',
    action: 'update_stage',
    executive: 'user-ventas',
    targetStage: 'en_recontacto',
    notes: 'Recontacto de clientes con contratos próximos a vencer.',
  },
  {
    id: 'camp-demo-04',
    name: 'Campaña Referidos Pyme',
    stage: MARKETING_STAGES[3],
    startOffset: -75,
    endOffset: 35,
    status: 'activa',
    action: 'create_document',
    executive: 'user-gerente',
    targetStage: '',
    notes: 'Referidos de clientes ganados durante el último trimestre.',
  },
];

const SERVICE_SPECS = [
  {
    id: 'svc-demo-05',
    name: 'Auditoría de procesos',
    description: 'Diagnóstico de procesos comerciales y recomendaciones priorizadas.',
    category: 'Consultoría',
    basePriceUsd: 780,
    status: 'Activo',
    archivedOffset: null,
  },
  {
    id: 'svc-demo-06',
    name: 'Integración API',
    description: 'Conexión del ERP con sistemas externos y validación de datos.',
    category: 'Implementación',
    basePriceUsd: 2100,
    status: 'Activo',
    archivedOffset: null,
  },
  {
    id: 'svc-demo-07',
    name: 'Dashboard ejecutivo',
    description: 'Panel de indicadores comerciales y reportes para gerencia.',
    category: 'Consultoría',
    basePriceUsd: 1250,
    status: 'Activo',
    archivedOffset: null,
  },
  {
    id: 'svc-demo-08',
    name: 'Soporte extendido',
    description: 'Atención prioritaria fuera del horario habitual.',
    category: 'Soporte',
    basePriceUsd: 540,
    status: 'Inactivo',
    archivedOffset: -12,
  },
];

const SALES_TEAM_SPECS = [
  {
    id: 'team-demo-1',
    name: 'Equipo 1',
    members: [
      {
        id: 'member-demo-1-1',
        username: 'Ana Torres',
        name: 'Ana Torres',
        role: 'Ejecutiva de ventas',
        active: true,
        clientKey: `${DEMO_RECORD_KEYS.client}01`,
        clientIndex: 0,
        saleDay: 2,
        saleAmount: 1850,
      },
      {
        id: 'member-demo-1-2',
        username: 'Bruno Soto',
        name: 'Bruno Soto',
        role: 'Ejecutivo de ventas',
        active: true,
        clientKey: `${DEMO_RECORD_KEYS.client}04`,
        clientIndex: 3,
        saleDay: 5,
        saleAmount: 2120,
      },
      {
        id: 'member-demo-1-3',
        username: 'Clara Medina',
        name: 'Clara Medina',
        role: 'Líder comercial',
        active: false,
        clientKey: `${DEMO_RECORD_KEYS.client}07`,
        clientIndex: 6,
        saleDay: 8,
        saleAmount: 1740,
      },
    ],
  },
  {
    id: 'team-demo-2',
    name: 'Equipo 2',
    members: [
      {
        id: 'member-demo-2-1',
        username: 'Diego Ruiz',
        name: 'Diego Ruiz',
        role: 'Ejecutivo de ventas',
        active: true,
        clientKey: `${DEMO_RECORD_KEYS.client}10`,
        clientIndex: 9,
        saleDay: 11,
        saleAmount: 1980,
      },
      {
        id: 'member-demo-2-2',
        username: 'Elena Fuentes',
        name: 'Elena Fuentes',
        role: 'Ejecutiva de ventas',
        active: true,
        clientKey: `${DEMO_RECORD_KEYS.client}13`,
        clientIndex: 12,
        saleDay: 14,
        saleAmount: 2260,
      },
      {
        id: 'member-demo-2-3',
        username: 'Fernando Ortiz',
        name: 'Fernando Ortiz',
        role: 'Ejecutivo de ventas',
        active: true,
        clientKey: `${DEMO_RECORD_KEYS.client}16`,
        clientIndex: 15,
        saleDay: 17,
        saleAmount: 1650,
      },
    ],
  },
];

const TICKET_SPECS = Object.freeze([
  Object.freeze({
    asunto: 'Cobro duplicado en la implementación ERP',
    descripcion:
      'La última factura de la Implementación ERP (SERV-001) incluye dos veces el cargo de despliegue. Solicitamos revisar el detalle y emitir la nota de crédito correspondiente.',
    tipo_solicitud: 'reclamo',
    categoria: 'facturacion',
    prioridad: 'alta',
  }),
  Object.freeze({
    asunto: 'Fallo en la integración API de pedidos',
    descripcion:
      'Desde la integración con sistemas externos (SERV-006), el envío de pedidos responde error 500 cuando el cliente tiene más de 50 líneas. El equipo de bodega no puede sincronizar los pedidos del día.',
    tipo_solicitud: 'problema_tecnico',
    categoria: 'soporte_tecnico',
    prioridad: 'alta',
  }),
  Object.freeze({
    asunto: 'Duda sobre el alcance de la auditoría de procesos',
    descripcion:
      'Antes de iniciar la Auditoría de procesos (SERV-005), queremos saber si el servicio considera entrevistas con los responsables de cada área y un plan de recomendaciones priorizado.',
    tipo_solicitud: 'consulta',
    categoria: 'consulta',
    prioridad: 'baja',
    nota_resolucion:
      'Se envió el alcance del servicio y se confirmaron las entrevistas por área y el informe priorizado.',
  }),
  Object.freeze({
    asunto: 'Acceso a materiales de la capacitación de usuarios',
    descripcion:
      'Los usuarios nuevos no pueden descargar el material de la Capacitación de usuarios (SERV-003) realizada el mes pasado. Necesitamos restaurar el acceso o agendar una sesión de reposición.',
    tipo_solicitud: 'reclamo',
    categoria: 'garantia',
    prioridad: 'media',
  }),
  Object.freeze({
    asunto: 'Cambio de correo para alertas del dashboard ejecutivo',
    descripcion:
      'Queremos que las alertas del Dashboard ejecutivo (SERV-007) lleguen al correo del nuevo responsable de gerencia. El destinatario actual dejó la organización.',
    tipo_solicitud: 'consulta',
    categoria: 'consulta',
    prioridad: 'media',
  }),
  Object.freeze({
    asunto: 'Indicadores del dashboard ejecutivo no coinciden',
    descripcion:
      'El total de ventas del Dashboard ejecutivo (SERV-007) es mayor al de los documentos cerrados ganados del mes. Solicitamos revisar la fórmula y dejar el panel consistente con los registros.',
    tipo_solicitud: 'problema_tecnico',
    categoria: 'soporte_tecnico',
    prioridad: 'media',
    nota_resolucion:
      'Se recalculó el indicador desde los documentos cerrados ganados y se verificó el valor con el cliente.',
  }),
  Object.freeze({
    asunto: 'Latencia en el panel de indicadores',
    descripcion:
      'Después de activar la integración API (SERV-006), el panel de indicadores tarda más de 30 segundos en cargar durante el horario de mayor uso. Afecta el seguimiento del equipo de atención.',
    tipo_solicitud: 'problema_tecnico',
    categoria: 'soporte_tecnico',
    prioridad: 'alta',
  }),
  Object.freeze({
    asunto: 'Cotización para reactivar el soporte extendido',
    descripcion:
      'Necesitamos una cotización para reactivar el Soporte extendido (SERV-008) y contar con atención fuera del horario habitual durante el próximo mes.',
    tipo_solicitud: 'otro',
    categoria: 'facturacion',
    prioridad: 'baja',
  }),
]);

const LEGACY_TICKET_SUBJECTS = new Set([
  'No carga el listado de clientes',
  'Duda sobre facturación electrónica',
  'Solicitud de garantía de implementación',
  'Acceso al portal de cotizaciones',
  'Error al exportar reporte mensual',
  'Cambio de correo de contacto',
  'Latencia en el panel de indicadores',
  'Consulta sobre copia de respaldo',
]);

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function isoOffset(days) {
  const [year, month, day] = localTodayISO().split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  const paddedMonth = String(date.getMonth() + 1).padStart(2, '0');
  const paddedDay = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${paddedMonth}-${paddedDay}`;
}

function stamp(date = '') {
  const value = date ? new Date(`${date}T09:30:00`) : new Date();
  return Number.isNaN(value.getTime()) ? new Date().toISOString() : value.toISOString();
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function normalizeCode(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function nextCode(existingCodes, preferred) {
  let sequence = preferred;
  let code = `CLI-${String(sequence).padStart(3, '0')}`;
  while (existingCodes.has(normalizeCode(code))) {
    sequence += 1;
    code = `CLI-${String(sequence).padStart(3, '0')}`;
  }
  existingCodes.add(normalizeCode(code));
  return code;
}

function nextRut(existingRuts, preferredBody) {
  let body = preferredBody;
  let value = formatRut(body);
  while (!isValidRut(value) || existingRuts.has(normalizeClRut(value))) {
    body += 1;
    value = formatRut(body);
  }
  existingRuts.add(normalizeClRut(value));
  return value;
}

function clientState(index) {
  if (index < 10) return 'prospecto';
  if (index < 15) return 'en_proceso';
  if (index < 18) return 'ganado';
  return index === 18 ? 'ganado' : 'perdido';
}

function buildCampaigns(existing, errors) {
  const campaigns = Array.isArray(existing.campaigns) ? [...existing.campaigns] : [];
  const existingIds = new Set(campaigns.map((campaign) => campaign.id));
  let created = 0;
  for (const spec of CAMPAIGN_SPECS) {
    if (existingIds.has(spec.id)) continue;
    const startDate = isoOffset(spec.startOffset);
    const campaign = {
      id: spec.id,
      name: spec.name,
      stage: spec.stage,
      startDate,
      endDate: isoOffset(spec.endOffset),
      status: spec.status,
      createdAt: stamp(startDate),
      updatedAt: stamp(startDate),
      action: spec.action,
      executive: spec.executive,
      targetStage: spec.targetStage,
      notes: spec.notes,
    };
    campaigns.push(campaign);
    existingIds.add(spec.id);
    created += 1;
  }
  const validationErrors = validateMarketingConfig({ ...existing, campaigns });
  if (validationErrors.length) {
    errors.push(...validationErrors.map((message) => `campañas: ${message}`));
    return { campaigns, created: 0, persisted: false };
  }
  return { campaigns, created, persisted: true };
}

function buildServices(existing, config, errors) {
  const services = [...existing];
  const existingIds = new Set(services.map((service) => service.id));
  let created = 0;
  for (const spec of SERVICE_SPECS) {
    if (existingIds.has(spec.id)) continue;
    const candidate = normalizeCatalogService({
      id: spec.id,
      code: generateCatalogCode(services, config.catalog),
      name: spec.name,
      description: spec.description,
      category: spec.category,
      basePriceUsd: spec.basePriceUsd,
      status: spec.status,
      archivedAt: spec.archivedOffset === null ? null : isoOffset(spec.archivedOffset),
      createdAt: stamp(isoOffset(-130)),
      updatedAt: stamp(isoOffset(-12)),
    });
    const errorsForService = validateCatalogService(candidate, services);
    if (Object.keys(errorsForService).length) {
      errors.push(`${spec.id}: ${Object.values(errorsForService).join(' ')}`);
      continue;
    }
    services.push(candidate);
    existingIds.add(spec.id);
    created += 1;
  }
  return { services, created };
}

function buildClients(existing, campaigns, config, errors) {
  const executives = listExecutiveUsers();
  const assigned = executives.length ? executives.map((user) => user.id) : ['ventas', 'gerente'];
  const entities = [...existing];
  const existingCodes = new Set(entities.map((entity) => normalizeCode(entity.code)));
  const existingRuts = new Set(
    entities.map((entity) => normalizeClRut(entity.rut)).filter(Boolean)
  );
  const demoEntities = [];
  let created = 0;

  for (let index = 0; index < DEMO_COUNTS.clients; index += 1) {
    const key = `${DEMO_RECORD_KEYS.client}${pad(index + 1)}`;
    const alreadyLoaded = entities.find((entity) => entity.demoKey === key);
    if (alreadyLoaded) {
      demoEntities.push(alreadyLoaded);
      continue;
    }
    const campaign = campaigns[index % campaigns.length] || {
      id: '',
      name: 'Sin campaña',
    };
    const executive = assigned[index % assigned.length];
    const rut = nextRut(existingRuts, 11000000 + index * 7919);
    const createdAt = isoOffset(-200 + index * 3);
    const archived = index >= 18;
    const entity = {
      demoKey: key,
      id: generateRecordId(),
      entity_id: generateEntityId(),
      name: CLIENT_NAMES[index],
      code: nextCode(existingCodes, 101 + index),
      category: ['Pyme', 'Corporativo', 'VIP'][index % 3],
      description: `${DEMO_MARKER} Cliente de demostración ${index + 1} vinculado a ${campaign.name}.`,
      targetDate: BIRTHDATES[index],
      createdAt: stamp(createdAt),
      updatedAt: stamp(isoOffset(-30 - index)),
      ownerId: executive,
      archivedAt: archived ? stamp(isoOffset(-5 - (index - 18))) : null,
      rubro: RUBROS[index % RUBROS.length],
      empresa: COMPANIES[index],
      ejecutivo_asignado: executive,
      canal_contacto: CHANNELS[index % CHANNELS.length],
      rut,
      contacto_telefono: `+56 9 ${String(10000000 + index * 7919).slice(-8)}`,
      contacto_correo: `contacto${index + 1}@ejemplo.cl`,
      contacto_lugar: `Sala ${index + 1} de la oficina de demostración`,
      contacto_whatsapp: `+56 9 ${String(20000000 + index * 7919).slice(-8)}`,
      estado_comercial: clientState(index),
      consentimiento: true,
      consentimiento_fecha: createdAt,
      consentimiento_version: config.marketing?.privacyNoticeVersion || '2026-11-23',
      campaña: campaign.name,
      campaignId: campaign.id,
    };
    const errorsForEntity = validateEntityData(entity, {
      entities,
      customFieldDefs: config.customFields.entity,
    });
    if (Object.keys(errorsForEntity).length) {
      errors.push(`${key}: ${Object.values(errorsForEntity).join(' ')}`);
      continue;
    }
    entities.push(entity);
    demoEntities.push(entity);
    created += 1;
  }

  return { entities, demoEntities, created };
}

function buildDocuments(existing, entities, services, config, errors) {
  const documents = [...existing];
  const existingKeys = new Set(documents.map((document) => document.demoKey).filter(Boolean));
  const activeEntities = entities.filter((entity) => !entity.archivedAt);
  const activeServices = activeCatalogServices(services);
  const servicePool = activeServices.length
    ? activeServices
    : activeCatalogServices(DEFAULT_CATALOG_SERVICES);
  let interactionsCreated = 0;
  let quotesCreated = 0;
  let ticketsCreated = 0;
  let ticketsUpdated = 0;

  function appendDocument(document, key) {
    if (existingKeys.has(key)) return false;
    const errorsForDocument = validateDocumentData(document, {
      entities,
      documents,
      customFieldDefs: config.customFields.document,
      statusLifecycle: config.statusLifecycle,
      documentRules: config.documentRules,
      entity: entities.find((entity) => entity.entity_id === document.entity_id) || null,
    });
    if (Object.keys(errorsForDocument).length) {
      errors.push(`${key}: ${Object.values(errorsForDocument).join(' ')}`);
      return false;
    }
    documents.push(document);
    existingKeys.add(key);
    return true;
  }

  for (let index = 0; index < DEMO_COUNTS.interactions; index += 1) {
    const key = `${DEMO_RECORD_KEYS.interaction}${pad(index + 1)}`;
    const entity = activeEntities[index % activeEntities.length];
    const service = servicePool[index % servicePool.length];
    const state = entity.estado_comercial;
    const followUp = index % 5 === 0 ? 'pendiente' : index % 5 === 1 ? 'vencido' : 'completado';
    let status = 'pendiente';
    if (followUp === 'completado') {
      if (state === 'ganado') status = index % 3 === 0 ? 'cerrado ganado' : 'contactado';
      else if (state === 'perdido') status = 'cerrado perdido';
      else status = ['contactado', 'en negociacion', 'prospecto'][index % 3];
      if (state === 'prospecto' && index % 11 === 0) status = 'cerrado perdido';
    }
    const daysAgo = 120 - index * 2;
    const startDate = isoOffset(-daysAgo - 5);
    const endDate = followUp === 'pendiente' ? isoOffset(7 + (index % 10)) : isoOffset(-daysAgo);
    const amount = Number(service.basePriceUsd) + (index % 4) * 75;
    const followUpNotes = {
      pendiente: `Seguimiento pendiente: ${entity.name} revisó ${service.name} y espera confirmación de ${entity.ejecutivo_asignado}.`,
      vencido: `Seguimiento vencido: quedó sin responder el correo sobre ${service.name} enviado a ${entity.name}.`,
      completado: `Seguimiento completado: ${entity.name} cerró la interacción con estado ${status} por US$ ${amount}.`,
    };
    const document = {
      demoKey: key,
      id: generateRecordId(),
      entity_id: entity.entity_id,
      startDate,
      endDate,
      notes: `${DEMO_MARKER} ${followUpNotes[followUp]} Servicio ${service.code}.`,
      status,
      createdAt: stamp(startDate),
      updatedAt: stamp(followUp === 'pendiente' ? startDate : endDate),
      ownerId: entity.ownerId,
      assignedUserIdAtSale: entity.ejecutivo_asignado,
      importe: amount,
      servicio_interes: service.name,
      servicio_codigo: service.code,
      monto_estimado: Number(service.basePriceUsd),
      precio_aplicado_usd: Number(service.basePriceUsd),
      automation_key: key,
      tipo_interaccion: CHANNELS[index % CHANNELS.length],
      canal: CHANNELS[index % CHANNELS.length],
      campaña: entity.campaña,
      campaignId: entity.campaignId,
      ...(status === 'cerrado perdido'
        ? { motivo_perdida: ['Precio alto', 'Sin presupuesto', 'No responde'][index % 3] }
        : {}),
    };
    if (appendDocument(document, key)) interactionsCreated += 1;
  }

  for (let index = 0; index < DEMO_COUNTS.quotes; index += 1) {
    const key = `${DEMO_RECORD_KEYS.quote}${pad(index + 1)}`;
    const entity = activeEntities[index % activeEntities.length];
    const service = servicePool[(index + 2) % servicePool.length];
    const statuses = ['en negociacion', 'cerrado ganado', 'pendiente', 'cerrado perdido'];
    const status = statuses[index % statuses.length];
    const open = status === 'en negociacion' || status === 'pendiente';
    const startDate = isoOffset(-90 + index * 5);
    const endDate = open ? isoOffset(10 + index * 2) : isoOffset(-80 + index * 5);
    const price = Number(service.basePriceUsd);
    const document = {
      demoKey: key,
      id: generateRecordId(),
      entity_id: entity.entity_id,
      startDate,
      endDate,
      notes: `${DEMO_MARKER} Cotización ${key} para ${entity.name}: ${service.name} por US$ ${price}.`,
      status,
      createdAt: stamp(startDate),
      updatedAt: stamp(open ? startDate : endDate),
      ownerId: entity.ownerId,
      assignedUserIdAtSale: entity.ejecutivo_asignado,
      importe: price,
      servicio_interes: service.name,
      servicio_codigo: service.code,
      monto_estimado: price,
      precio_aplicado_usd: price,
      automation_key: key,
      tipo_interaccion: 'cotizacion',
      campaña: entity.campaña,
      campaignId: entity.campaignId,
      ...(status === 'cerrado perdido' ? { motivo_perdida: 'Eligió competencia' } : {}),
    };
    if (appendDocument(document, key)) quotesCreated += 1;
  }

  const ticketStatuses = [
    'Abierto',
    'En revisión',
    'Resuelto',
    'Abierto',
    'En revisión',
    'Resuelto',
    'Abierto',
    'En revisión',
  ];
  for (let index = 0; index < DEMO_COUNTS.tickets; index += 1) {
    const key = `${DEMO_RECORD_KEYS.ticket}${pad(index + 1)}`;
    const entity = activeEntities[(index * 2) % activeEntities.length];
    const spec = TICKET_SPECS[index % TICKET_SPECS.length];
    const status = ticketStatuses[index];
    const startDate = isoOffset(-55 + index * 5);
    const endDate = status === 'Resuelto' ? isoOffset(-50 + index * 5) : '';
    const existingTicket = documents.find(
      (document) => document.demoKey === key || document.automation_key === key
    );

    if (existingTicket) {
      const needsUpdate =
        !String(existingTicket.descripcion || '').trim() ||
        LEGACY_TICKET_SUBJECTS.has(existingTicket.asunto);
      if (!needsUpdate) continue;
      const updatedTicket = {
        ...existingTicket,
        ticket: true,
        asunto: spec.asunto,
        descripcion: spec.descripcion,
        tipo_solicitud: spec.tipo_solicitud,
        categoria: spec.categoria,
        prioridad: spec.prioridad,
        notes: `${DEMO_MARKER} ${spec.asunto}: ${spec.descripcion}`,
        nota_resolucion:
          existingTicket.nota_resolucion ||
          (status === 'Resuelto' ? spec.nota_resolucion || '' : ''),
        updatedAt: existingTicket.updatedAt || existingTicket.createdAt || stamp(startDate),
      };
      const errorsForTicket = validateTicketValues(updatedTicket, {
        entities,
        config: config.postventa,
        requireDetails: false,
      });
      if (Object.keys(errorsForTicket).length) {
        errors.push(`${key}: ${Object.values(errorsForTicket).join(' ')}`);
        continue;
      }
      documents[documents.indexOf(existingTicket)] = updatedTicket;
      ticketsUpdated += 1;
      continue;
    }

    const ticket = {
      demoKey: key,
      id: generateRecordId(),
      entity_id: entity.entity_id,
      ticket: true,
      startDate,
      endDate,
      notes: `${DEMO_MARKER} ${spec.asunto}: ${spec.descripcion}`,
      status,
      asunto: spec.asunto,
      descripcion: spec.descripcion,
      tipo_solicitud: spec.tipo_solicitud,
      categoria: spec.categoria,
      prioridad: spec.prioridad,
      nota_resolucion: status === 'Resuelto' ? spec.nota_resolucion || '' : '',
      createdAt: stamp(startDate),
      updatedAt: stamp(endDate || startDate),
      ownerId: entity.ownerId,
      automation_key: key,
      campaña: entity.campaña,
      campaignId: entity.campaignId,
    };
    const errorsForTicket = validateTicketValues(ticket, {
      entities,
      config: config.postventa,
    });
    if (Object.keys(errorsForTicket).length) {
      errors.push(`${key}: ${Object.values(errorsForTicket).join(' ')}`);
      continue;
    }
    documents.push(ticket);
    existingKeys.add(key);
    ticketsCreated += 1;
  }

  return { documents, interactionsCreated, quotesCreated, ticketsCreated, ticketsUpdated };
}

function currentMonthISO(preferredDay) {
  const [year, month, today] = localTodayISO().split('-').map(Number);
  const day = Math.min(Math.max(Number(preferredDay) || 1, 1), today);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function findSalesUser(memberSpec) {
  const key = normalizeUsername(memberSpec.username);
  return (
    listUsers().find((user) => user.active !== false && normalizeUsername(user.username) === key) ||
    null
  );
}

function ensureSalesTeamUsers() {
  let created = 0;
  for (const team of SALES_TEAM_SPECS) {
    for (const member of team.members) {
      const key = normalizeUsername(member.username);
      if (listUsers().some((user) => normalizeUsername(user.username) === key)) continue;
      createUser({ username: member.username, rank: 'n2_sales' });
      created += 1;
    }
  }
  return created;
}

function buildSalesTeams(existing, errors) {
  const teams = Array.isArray(existing.salesTeams) ? [...existing.salesTeams] : [];
  const existingIds = new Set(teams.map((team) => team.id).filter(Boolean));
  const existingNames = new Set(teams.map((team) => normalizeCode(team.name)).filter(Boolean));
  let created = 0;

  for (const spec of SALES_TEAM_SPECS) {
    if (existingIds.has(spec.id) || existingNames.has(normalizeCode(spec.name))) continue;
    const members = spec.members.map((memberSpec) => {
      const user = findSalesUser(memberSpec);
      if (!user) {
        errors.push(`equipos: ${memberSpec.username} no es un usuario comercial autorizado.`);
        return null;
      }
      return {
        id: memberSpec.id,
        name: memberSpec.name,
        role: memberSpec.role,
        active: memberSpec.active,
        userId: user.id,
      };
    });
    if (members.some((member) => !member)) continue;
    teams.push({ id: spec.id, name: spec.name, members });
    existingIds.add(spec.id);
    existingNames.add(normalizeCode(spec.name));
    created += 1;
  }

  return { teams, created };
}

function assignSalesClients(entities, errors) {
  const activeEntities = entities.filter((entity) => !entity.archivedAt);
  const specs = SALES_TEAM_SPECS.flatMap((team) => team.members);
  let updated = 0;

  for (const memberSpec of specs) {
    const user = findSalesUser(memberSpec);
    if (!user) continue;
    const entity =
      entities.find(
        (candidate) => candidate.demoKey === memberSpec.clientKey && !candidate.archivedAt
      ) || activeEntities[memberSpec.clientIndex % activeEntities.length];
    if (!entity) {
      errors.push(`equipos: no hay cliente activo para ${memberSpec.name}.`);
      continue;
    }
    if (entity.demoSalesAssigned) continue;
    entity.ejecutivo_asignado = user.id;
    entity.ownerId = user.id;
    entity.demoSalesAssigned = true;
    updated += 1;
  }

  return { entities, updated };
}

function buildSalesDocuments(existing, entities, services, config, errors) {
  const documents = [...existing];
  const existingKeys = new Set(documents.map((document) => document.demoKey).filter(Boolean));
  const activeEntities = entities.filter((entity) => !entity.archivedAt);
  const activeServices = activeCatalogServices(services);
  const servicePool = activeServices.length
    ? activeServices
    : activeCatalogServices(DEFAULT_CATALOG_SERVICES);
  const [year, month] = localTodayISO().split('-');
  const specs = SALES_TEAM_SPECS.flatMap((team) => team.members);
  let created = 0;

  for (const [index, memberSpec] of specs.entries()) {
    const key = `${DEMO_RECORD_KEYS.sale}${year}${month}-${pad(index + 1)}`;
    if (existingKeys.has(key)) continue;
    const user = findSalesUser(memberSpec);
    const entity =
      entities.find(
        (candidate) => candidate.demoKey === memberSpec.clientKey && !candidate.archivedAt
      ) || activeEntities[memberSpec.clientIndex % activeEntities.length];
    if (!user || !entity) {
      errors.push(`ventas: faltan relaciones para ${memberSpec.name}.`);
      continue;
    }
    const service = servicePool[index % servicePool.length];
    const startDate = currentMonthISO(memberSpec.saleDay);
    const document = {
      demoKey: key,
      id: generateRecordId(),
      entity_id: entity.entity_id,
      startDate,
      endDate: startDate,
      notes: `${DEMO_MARKER} Venta de ${memberSpec.name} a ${entity.name} por ${service.name}.`,
      status: 'cerrado ganado',
      createdAt: stamp(startDate),
      updatedAt: stamp(startDate),
      ownerId: user.id,
      assignedUserIdAtSale: user.id,
      importe: memberSpec.saleAmount,
      servicio_interes: service.name,
      servicio_codigo: service.code,
      monto_estimado: Number(service.basePriceUsd),
      precio_aplicado_usd: Number(service.basePriceUsd),
      automation_key: key,
      tipo_interaccion: 'reunion',
      canal: 'reunion',
      campaña: 'Campaña Referidos Pyme',
      campaignId: 'camp-demo-04',
    };
    const errorsForDocument = validateDocumentData(document, {
      entities,
      documents,
      customFieldDefs: config.customFields.document,
      statusLifecycle: config.statusLifecycle,
      documentRules: config.documentRules,
      entity,
    });
    if (Object.keys(errorsForDocument).length) {
      errors.push(`${key}: ${Object.values(errorsForDocument).join(' ')}`);
      continue;
    }
    documents.push(document);
    existingKeys.add(key);
    created += 1;
  }

  return { documents, created };
}

export function ensureSalesTeamDemoData() {
  const config = loadModuleConfig(MODULE_CONFIG).config;
  setActiveConfig(config);
  const errors = [];
  const rawMarketing = readJson(MARKETING_CONFIG_KEY, null);
  const marketingBefore =
    rawMarketing && typeof rawMarketing === 'object' && !Array.isArray(rawMarketing)
      ? rawMarketing
      : {
          salesTeams: config.marketing?.salesTeams || [],
          faq: config.marketing?.faq || [],
          campaigns: [],
        };

  const usersCreated = ensureSalesTeamUsers();
  const teamsResult = buildSalesTeams(marketingBefore, errors);
  const clientsResult = assignSalesClients(loadEntities(), errors);
  const rawServices = readJson(CATALOG_STORAGE_KEY, []);
  const services =
    Array.isArray(rawServices) && rawServices.length
      ? rawServices.map(normalizeCatalogService).filter((service) => service?.id && service?.code)
      : DEFAULT_CATALOG_SERVICES.map(normalizeCatalogService);
  const salesResult = buildSalesDocuments(
    loadDocuments(),
    clientsResult.entities,
    services,
    config,
    errors
  );

  if (teamsResult.created) {
    writeJson(MARKETING_CONFIG_KEY, { ...marketingBefore, salesTeams: teamsResult.teams });
  }
  if (clientsResult.updated) writeJson(ENTITIES_KEY, clientsResult.entities);
  if (salesResult.created) writeJson(DOCUMENTS_KEY, salesResult.documents);

  return {
    usersCreated,
    teamsCreated: teamsResult.created,
    clientsAssigned: clientsResult.updated,
    salesCreated: salesResult.created,
    totalTeams: teamsResult.teams.length,
    errors,
  };
}

export function ensureDemoData() {
  const config = loadModuleConfig(MODULE_CONFIG).config;
  setActiveConfig(config);
  const marker = readJson(DEMO_MARKER_KEY, null);
  if (marker) return { ...marker, alreadyLoaded: true };

  const errors = [];
  const marketingBefore = readJson(MARKETING_CONFIG_KEY, {
    salesTeams: config.marketing?.salesTeams || [],
    faq: config.marketing?.faq || [],
    campaigns: [],
  });
  const campaignsResult = buildCampaigns(marketingBefore, errors);
  const servicesBefore = readJson(CATALOG_STORAGE_KEY, []);
  const servicesResult = buildServices(
    Array.isArray(servicesBefore) && servicesBefore.length
      ? servicesBefore
          .map(normalizeCatalogService)
          .filter((service) => service?.id && service?.code)
      : DEFAULT_CATALOG_SERVICES.map(normalizeCatalogService),
    config,
    errors
  );
  const clientsResult = buildClients(loadEntities(), campaignsResult.campaigns, config, errors);
  const documentsResult = buildDocuments(
    loadDocuments(),
    clientsResult.entities,
    servicesResult.services,
    config,
    errors
  );

  if (campaignsResult.persisted && campaignsResult.created) {
    writeJson(MARKETING_CONFIG_KEY, {
      salesTeams: marketingBefore.salesTeams || [],
      faq: marketingBefore.faq || [],
      campaigns: campaignsResult.campaigns,
    });
  }
  if (servicesResult.created) writeJson(CATALOG_STORAGE_KEY, servicesResult.services);
  if (clientsResult.created) writeJson(ENTITIES_KEY, clientsResult.entities);
  if (
    documentsResult.interactionsCreated ||
    documentsResult.quotesCreated ||
    documentsResult.ticketsCreated ||
    documentsResult.ticketsUpdated
  ) {
    writeJson(DOCUMENTS_KEY, documentsResult.documents);
  }

  const stats = {
    alreadyLoaded: false,
    clientsCreated: clientsResult.created,
    interactionsCreated: documentsResult.interactionsCreated,
    quotesCreated: documentsResult.quotesCreated,
    ticketsCreated: documentsResult.ticketsCreated,
    ticketsUpdated: documentsResult.ticketsUpdated,
    campaignsCreated: campaignsResult.persisted ? campaignsResult.created : 0,
    servicesCreated: servicesResult.created,
    totalEntities: loadEntities().length,
    totalDocuments: loadDocuments().length,
    totalCampaigns: campaignsResult.campaigns.length,
    totalServices: servicesResult.services.length,
    errors,
  };
  writeJson(DEMO_MARKER_KEY, stats);
  return stats;
}
