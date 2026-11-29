import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initApp } from '../../src/app.js';
import { ensureSeedUsers, listExecutiveUsers } from '../../src/auth.js';
import { signIn } from '../helpers/auth-session.js';
import {
  DEMO_COUNTS,
  DEMO_MARKER_KEY,
  DEMO_RECORD_KEYS,
  ensureDemoData,
  ensureSalesTeamDemoData,
} from '../../src/demo-data.js';
import {
  DEFAULT_CONFIG,
  MODULE_CONFIG,
  loadModuleConfig,
  setActiveConfig,
} from '../../src/module-config.js';
import {
  listTicketDocuments,
  loadCatalogServices,
  loadDocuments,
  loadEntities,
  loadMarketingConfig,
} from '../../src/storage.js';
import { isValidRut, normalizeClRut } from '../../src/utils/field-formats.js';
import { computeDashboardStats } from '../../src/utils/marketing-stats.js';
import { computeMarketingPerformance } from '../../src/utils/marketing-performance.js';
import { computeTicketStats } from '../../src/utils/postventa.js';

let app = null;

function mount() {
  document.body.innerHTML = '<div id="app"></div>';
  app = initApp({
    mountElement: document.getElementById('app'),
    rawConfig: MODULE_CONFIG,
    enableAuth: true,
  });
  return app;
}

function snapshot() {
  return {
    entities: localStorage.getItem('erp_entities'),
    documents: localStorage.getItem('erp_documents'),
    marketing: localStorage.getItem('erp_marketing_config'),
    catalog: localStorage.getItem('erp_catalog_services'),
    marker: localStorage.getItem(DEMO_MARKER_KEY),
  };
}

function countByKey(records, prefix) {
  return records.filter((record) =>
    String(record.demoKey || record.automation_key).startsWith(prefix)
  ).length;
}

function activeRecords(entities, documents) {
  const activeIds = new Set(
    entities.filter((entity) => !entity.archivedAt).map((entity) => entity.entity_id)
  );
  return {
    entities: entities.filter((entity) => activeIds.has(entity.entity_id)),
    documents: documents.filter((document) => activeIds.has(document.entity_id)),
  };
}

beforeEach(() => {
  localStorage.clear();
  setActiveConfig(DEFAULT_CONFIG);
  document.body.innerHTML = '<div id="app"></div>';
  ensureSeedUsers();
});

afterEach(() => {
  app?.destroy();
  app = null;
  localStorage.clear();
  setActiveConfig(DEFAULT_CONFIG);
  window.history.replaceState({}, '', window.location.pathname);
});

describe('carga de demostración del CRM Comercial', () => {
  it('genera el dataset completo con RUT válido, relaciones y fechas coherentes', () => {
    const stats = ensureDemoData();
    const entities = loadEntities();
    const documents = loadDocuments();
    const campaigns = loadMarketingConfig().campaigns;
    const services = loadCatalogServices();
    const active = activeRecords(entities, documents);
    const activeIds = new Set(entities.map((entity) => entity.entity_id));
    const activeServiceCodes = new Set(
      services
        .filter((service) => !service.archivedAt && service.status === 'Activo')
        .map((service) => service.code)
    );
    const executiveIds = new Set(listExecutiveUsers().map((user) => user.id));

    expect(stats.errors).toEqual([]);
    expect(stats).toMatchObject({
      clientsCreated: DEMO_COUNTS.clients,
      interactionsCreated: DEMO_COUNTS.interactions,
      quotesCreated: DEMO_COUNTS.quotes,
      ticketsCreated: DEMO_COUNTS.tickets,
      campaignsCreated: DEMO_COUNTS.campaigns,
      servicesCreated: DEMO_COUNTS.services - 4,
    });
    expect(entities).toHaveLength(20);
    expect(active.entities).toHaveLength(18);
    expect(entities.filter((entity) => entity.archivedAt)).toHaveLength(2);
    expect(entities.filter((entity) => entity.estado_comercial === 'prospecto')).toHaveLength(10);
    expect(documents).toHaveLength(60);
    expect(countByKey(documents, DEMO_RECORD_KEYS.interaction)).toBe(40);
    expect(countByKey(documents, DEMO_RECORD_KEYS.quote)).toBe(12);
    expect(countByKey(documents, DEMO_RECORD_KEYS.ticket)).toBe(8);
    expect(campaigns).toHaveLength(4);
    expect(services).toHaveLength(8);

    expect(entities.every((entity) => isValidRut(entity.rut))).toBe(true);
    expect(new Set(entities.map((entity) => normalizeClRut(entity.rut))).size).toBe(20);
    expect(entities.every((entity) => executiveIds.has(entity.ejecutivo_asignado))).toBe(true);
    expect(
      entities.every((entity) =>
        campaigns.some(
          (campaign) => campaign.id === entity.campaignId && campaign.name === entity.campaña
        )
      )
    ).toBe(true);
    expect(documents.every((document) => activeIds.has(document.entity_id))).toBe(true);
    expect(
      documents.every(
        (document) =>
          !document.startDate || !document.endDate || document.endDate >= document.startDate
      )
    ).toBe(true);
    expect(campaigns.every((campaign) => campaign.endDate >= campaign.startDate)).toBe(true);

    const quotes = documents.filter((document) =>
      String(document.automation_key).startsWith(DEMO_RECORD_KEYS.quote)
    );
    expect(quotes.every((quote) => activeServiceCodes.has(quote.servicio_codigo))).toBe(true);
    expect(
      quotes.every((quote) => Number(quote.monto_estimado) === Number(quote.precio_aplicado_usd))
    ).toBe(true);

    const interactions = documents.filter((document) =>
      String(document.automation_key).startsWith(DEMO_RECORD_KEYS.interaction)
    );
    expect(
      interactions.filter((document) => document.notes.includes('Seguimiento pendiente'))
    ).toHaveLength(8);
    expect(
      interactions.filter((document) => document.notes.includes('Seguimiento vencido'))
    ).toHaveLength(8);
    expect(
      interactions.filter((document) => document.notes.includes('Seguimiento completado'))
    ).toHaveLength(24);

    const tickets = documents.filter((document) => document.ticket);
    expect(tickets).toHaveLength(8);
    expect(
      tickets
        .filter((ticket) => ticket.status === 'Resuelto')
        .every((ticket) => ticket.nota_resolucion)
    ).toBe(true);
  });

  it('conserva registros previos y no duplica ni sobrescribe al repetir la carga', () => {
    const manualEntity = {
      id: 'rec-manual',
      entity_id: 'ent-manual',
      name: 'Registro previo',
      code: 'CLI-900',
      rut: '11.111.111-1',
      estado_comercial: 'ganado',
    };
    const manualDocument = {
      id: 'rec-manual-doc',
      entity_id: 'ent-manual',
      notes: 'Interacción previa del usuario.',
      status: 'contactado',
    };
    localStorage.setItem('erp_entities', JSON.stringify([manualEntity]));
    localStorage.setItem('erp_documents', JSON.stringify([manualDocument]));

    const first = ensureDemoData();
    expect(first.errors).toEqual([]);
    expect(first.clientsCreated).toBe(20);
    expect(loadEntities()).toHaveLength(21);
    expect(loadEntities()).toContainEqual(manualEntity);
    expect(loadDocuments()).toContainEqual(manualDocument);
    expect(loadEntities().filter((entity) => entity.code === 'CLI-900')).toHaveLength(1);

    const beforeReload = snapshot();
    const second = ensureDemoData();
    expect(second.alreadyLoaded).toBe(true);
    expect(snapshot()).toEqual(beforeReload);
    expect(loadEntities()).toHaveLength(21);
    expect(loadDocuments()).toHaveLength(61);
  });

  it('muestra el Pipeline de USD 15.435 igual en Panel y Marketing con el dataset completo', async () => {
    await signIn('gerente');
    ensureDemoData();
    ensureSalesTeamDemoData();
    app = mount();

    const statValue = (label) =>
      [...document.querySelectorAll('.summary-cards .stat-card')]
        .find((card) => card.querySelector('.stat-label').textContent === label)
        ?.querySelector('.stat-value').textContent;

    app.navigate('dashboard');
    expect(statValue('Pipeline (USD)')).toBe('$15,435');
    expect(statValue('Cerrado ganado')).toBe('10');
    expect(statValue('Tasa de conversión')).toBe('55.6%');
    expect(statValue('Clientes')).toBe('18');
    expect(statValue('Interacciones')).toBe('66');

    app.navigate('marketing');
    expect(statValue('Pipeline (USD)')).toBe('$15,435');
    expect(statValue('Cerrado ganado')).toBe('10');
    expect(statValue('Tasa de conversión')).toBe('55.6%');

    const state = app.getState();
    const active = activeRecords(state.entities, state.documents);
    const stats = computeDashboardStats({
      entities: active.entities,
      documents: active.documents,
      config: loadModuleConfig(MODULE_CONFIG).config,
    });
    expect(stats.pipelineTotal).toBe(15435);
    expect(stats.wonAmount).toBe(15435);
    expect(state.dashboardChartData.salesByMonth.reduce((sum, row) => sum + row.ingresos, 0)).toBe(
      15435
    );
  });

  it('muestra los registros en la interfaz y deriva gráficos e indicadores de ellos', async () => {
    await signIn('gerente');
    ensureDemoData();
    app = mount();
    app.navigate('dashboard');

    const state = app.getState();
    const active = activeRecords(state.entities, state.documents);
    const stats = computeDashboardStats({
      entities: active.entities,
      documents: active.documents,
      config: loadModuleConfig(MODULE_CONFIG).config,
    });
    expect(stats.entityCount).toBe(18);
    expect(stats.documentCount).toBe(60);
    expect(state.dashboardChartData.salesByMonth.reduce((sum, row) => sum + row.ingresos, 0)).toBe(
      stats.wonAmount
    );
    expect(state.dashboardChartData.leadsByCampaign.reduce((sum, row) => sum + row.leads, 0)).toBe(
      active.entities.filter((entity) => entity.estado_comercial === 'prospecto').length
    );
    expect(state.dashboardChartData.ticketsByStatus.reduce((sum, row) => sum + row.total, 0)).toBe(
      8
    );
    expect(computeTicketStats({ documents: active.documents })).toEqual({
      abiertos: 3,
      enProceso: 3,
      resueltos: 2,
    });
    const performance = computeMarketingPerformance({
      entities: active.entities,
      documents: active.documents,
      campaigns: loadMarketingConfig().campaigns,
    });
    expect(performance.byCampaign).toHaveLength(5);
    expect(performance.byCampaign.slice(0, 4).every((group) => group.hasData)).toBe(true);
    expect(document.body.textContent).not.toContain('184500');
    expect(document.body.textContent).not.toContain('421');

    const leadsLabel = document
      .querySelector('canvas[data-chart="leads"]')
      ?.getAttribute('aria-label');
    expect(leadsLabel).toContain('Campaña Modernización ERP');
    const ticketsLabel = document
      .querySelector('canvas[data-chart="tickets"]')
      ?.getAttribute('aria-label');
    expect(ticketsLabel).toContain('Abierto: 3');

    app.navigate('manage');
    expect(document.body.textContent).toContain('Camila Rojas');
    expect(document.querySelectorAll('.client-management-row')).toHaveLength(18);

    app.navigate('catalog');
    expect(document.body.textContent).toContain('Auditoría de procesos');
    expect(document.body.textContent).toContain('Vigentes (7)');
    expect(document.body.textContent).toContain('Archivados (1)');

    app.navigate('marketing');
    document
      .querySelector('[data-action="marketing-section"][data-section="campaigns"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.body.textContent).toContain('Campaña Modernización ERP');

    app.navigate('postventa');
    expect(
      listTicketDocuments({ documents: state.documents, entities: state.entities })
    ).toHaveLength(8);
    expect(document.body.textContent).toContain('Cobro duplicado en la implementación ERP');
    expect(state.documents.filter((document) => document.ticket === true)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          asunto: 'Cobro duplicado en la implementación ERP',
          tipo_solicitud: 'reclamo',
          descripcion: expect.stringContaining('Implementación ERP (SERV-001)'),
        }),
      ])
    );

    const beforeReload = snapshot();
    app.destroy();
    app = mount();
    expect(snapshot()).toEqual(beforeReload);
    app.navigate('manage');
    expect(document.querySelectorAll('.client-management-row')).toHaveLength(18);
  });
});
