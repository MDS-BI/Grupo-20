import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initApp } from '../../src/app.js';
import { listUsers, logout } from '../../src/auth.js';
import { ensureDemoData } from '../../src/demo-data.js';
import { DEFAULT_CONFIG, MODULE_CONFIG, setActiveConfig } from '../../src/module-config.js';
import {
  loadMarketingConfig,
  saveMarketingConfig,
  setStorageAuthEnforced,
} from '../../src/storage.js';
import { MESSAGES } from '../../src/utils/messages.js';
import { seedAuth, signIn } from '../helpers/auth-session.js';

let app;

function mount() {
  document.body.innerHTML = '<div id="app"></div>';
  app = initApp({
    mountElement: document.getElementById('app'),
    rawConfig: MODULE_CONFIG,
    enableAuth: true,
  });
  return app;
}

function click(selector) {
  const element = document.querySelector(selector);
  expect(element, `No se encontró ${selector}`).toBeTruthy();
  element.click();
}

function submit(selector, values = {}) {
  const form = document.querySelector(selector);
  expect(form, `No se encontró ${selector}`).toBeTruthy();
  for (const [name, value] of Object.entries(values)) {
    form.elements.namedItem(name).value = value;
  }
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function snapshot() {
  return localStorage.getItem('erp_marketing_config');
}

function expectDenied(operation) {
  let thrown = null;
  try {
    operation();
  } catch (error) {
    thrown = error;
  }
  expect(thrown?.message).toBe(MESSAGES.permissionDenied);
}

function campaignFixture(id, createdByUserId = null) {
  return {
    id,
    name: `Campaña ${id}`,
    stage: 'prospecto',
    startDate: '2026-11-01',
    endDate: '2026-12-31',
    status: 'activa',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    action: 'create_document',
    ...(createdByUserId ? { createdByUserId } : {}),
  };
}

function openCampaigns() {
  app.navigate('marketing');
  click('[data-action="marketing-section"][data-section="campaigns"]');
}

beforeEach(() => {
  localStorage.clear();
  setStorageAuthEnforced(false);
  setActiveConfig(MODULE_CONFIG);
  seedAuth();
  ensureDemoData();
});

afterEach(() => {
  app?.destroy();
  app = null;
  logout();
  setStorageAuthEnforced(false);
  setActiveConfig(DEFAULT_CONFIG);
  localStorage.clear();
});

describe('Permisos de Marketing sobre la configuración (FR-094 a FR-096)', () => {
  it('lee equipos sin controles de gestión y rechaza cambios directos o desde la interfaz', async () => {
    const before = snapshot();
    await signIn('marketing');
    mount();
    app.navigate('marketing');

    expect(document.querySelector('.team-totals')).toBeTruthy();
    expect(document.querySelector('#team-form')).toBeNull();
    expect(document.querySelector('#team-member-form')).toBeNull();
    expect(document.querySelector('[data-action="delete-team"]')).toBeNull();

    expectDenied(() =>
      saveMarketingConfig({
        ...loadMarketingConfig(),
        salesTeams: [{ id: 'team-intruso', name: 'Intruso', members: [] }],
      })
    );
    expect(snapshot()).toBe(before);

    const injected = document.createElement('form');
    injected.id = 'team-form';
    injected.innerHTML = '<input name="teamName" value="Equipo intruso" />';
    document.querySelector('.marketing-view').appendChild(injected);
    injected.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(document.querySelector('#route-notice').textContent).toBe(MESSAGES.permissionDenied);
    expect(app.getState().marketingConfig.salesTeams).toEqual(JSON.parse(before).salesTeams || []);
    expect(snapshot()).toBe(before);
  });

  it('crea, edita y detiene solo campañas propias sin alterar campañas ficticias', async () => {
    const marketing = listUsers().find((user) => user.usernameKey === 'marketing');
    const foreign = campaignFixture('camp-n3-ajena', 'user-otro');
    saveMarketingConfig({
      ...loadMarketingConfig(),
      campaigns: [...loadMarketingConfig().campaigns, foreign],
    });
    const before = snapshot();
    const demoCampaign = JSON.parse(before).campaigns.find((item) => item.id === 'camp-demo-01');
    expect(demoCampaign).toBeTruthy();
    expect(demoCampaign.createdByUserId).toBeUndefined();
    expect(demoCampaign.ownerId).toBeUndefined();

    await signIn('marketing');
    mount();
    openCampaigns();

    expect(
      document.querySelector(`[data-action="edit-campaign"][data-id="${foreign.id}"]`)
    ).toBeNull();
    expect(
      document.querySelector(`[data-action="stop-campaign"][data-id="${foreign.id}"]`)
    ).toBeNull();
    expect(
      document.querySelector(`[data-action="stop-campaign"][data-id="${demoCampaign.id}"]`)
    ).toBeNull();

    submit('#campaign-form', {
      name: 'Campaña propia N3',
      stage: 'prospecto',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
    });
    const created = loadMarketingConfig().campaigns.find(
      (item) => item.name === 'Campaña propia N3'
    );
    expect(created.createdByUserId).toBe(marketing.id);

    click(`[data-action="edit-campaign"][data-id="${created.id}"]`);
    submit('#campaign-form', { name: 'Campaña propia editada' });
    const edited = loadMarketingConfig().campaigns.find((item) => item.id === created.id);
    expect(edited.name).toBe('Campaña propia editada');
    expect(edited.createdByUserId).toBe(marketing.id);
    expect(edited.createdAt).toBe(created.createdAt);

    click(`[data-action="stop-campaign"][data-id="${created.id}"]`);
    expect(loadMarketingConfig().campaigns.find((item) => item.id === created.id).status).toBe(
      'detenida'
    );

    const current = loadMarketingConfig();
    expectDenied(() =>
      saveMarketingConfig({
        ...current,
        campaigns: current.campaigns.map((item) =>
          item.id === foreign.id ? { ...item, status: 'detenida' } : item
        ),
      })
    );
    expectDenied(() =>
      saveMarketingConfig({
        ...current,
        campaigns: current.campaigns.map((item) =>
          item.id === edited.id ? { ...item, createdByUserId: foreign.createdByUserId } : item
        ),
      })
    );

    const after = loadMarketingConfig();
    expect(after.campaigns).toHaveLength(current.campaigns.length);
    expect(after.campaigns.find((item) => item.id === foreign.id).status).toBe('activa');
    expect(after.campaigns.find((item) => item.id === demoCampaign.id)).toEqual(demoCampaign);
    expect(after.campaigns.find((item) => item.id === edited.id).createdByUserId).toBe(
      marketing.id
    );
  });

  it('rechaza cambios de Marketing aunque la petición llegue directamente a storage.js', async () => {
    const before = snapshot();
    await signIn('marketing');
    const current = loadMarketingConfig();
    const proposed = {
      ...current,
      salesTeams: [{ id: 'team-directo', name: 'Equipo directo', members: [] }],
      campaigns: current.campaigns.map((campaign) => ({ ...campaign, ownerId: 'user-marketing' })),
    };

    expectDenied(() => saveMarketingConfig(proposed));
    expect(snapshot()).toBe(before);
  });
});

describe('Permisos del Gerente sobre la configuración (FR-094 a FR-096)', () => {
  it('gestiona equipos, detiene campañas ajenas y conserva propietario y auditoría', async () => {
    await signIn('gerente');
    mount();
    app.navigate('marketing');

    submit('#team-form', { teamName: 'Equipo Norte' });
    const team = loadMarketingConfig().salesTeams.find((item) => item.name === 'Equipo Norte');
    expect(team).toBeTruthy();
    expect(document.querySelector('.team-list').textContent).toContain('Equipo Norte');

    openCampaigns();
    const demoCampaign = loadMarketingConfig().campaigns.find((item) => item.id === 'camp-demo-01');
    const original = { ...demoCampaign };
    click(`[data-action="stop-campaign"][data-id="${demoCampaign.id}"]`);

    const stopped = loadMarketingConfig().campaigns.find((item) => item.id === demoCampaign.id);
    expect(stopped.status).toBe('detenida');
    expect(stopped.createdAt).toBe(original.createdAt);
    expect(stopped.createdByUserId).toBeUndefined();
    expect(stopped.ownerId).toBeUndefined();
    expect(loadMarketingConfig().campaigns).toHaveLength(JSON.parse(snapshot()).campaigns.length);

    const current = loadMarketingConfig();
    expectDenied(() =>
      saveMarketingConfig({
        ...current,
        campaigns: current.campaigns.map((item) =>
          item.id === demoCampaign.id ? { ...item, ownerId: 'user-gerente' } : item
        ),
      })
    );
    expectDenied(() =>
      saveMarketingConfig({
        ...current,
        campaigns: current.campaigns.map((item) =>
          item.id === demoCampaign.id ? { ...item, name: 'Campaña manipulada' } : item
        ),
      })
    );
    expect(loadMarketingConfig().campaigns.find((item) => item.id === demoCampaign.id)).toEqual(
      stopped
    );
  });

  it('crea y edita una campaña propia con createdByUserId del gerente', async () => {
    const manager = listUsers().find((user) => user.usernameKey === 'gerente');
    await signIn('gerente');
    mount();
    openCampaigns();

    submit('#campaign-form', {
      name: 'Campaña propia N4',
      stage: 'prospecto',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
    });
    const created = loadMarketingConfig().campaigns.find(
      (item) => item.name === 'Campaña propia N4'
    );
    expect(created.createdByUserId).toBe(manager.id);

    click(`[data-action="edit-campaign"][data-id="${created.id}"]`);
    submit('#campaign-form', { name: 'Campaña propia N4 editada' });
    const edited = loadMarketingConfig().campaigns.find((item) => item.id === created.id);
    expect(edited.name).toBe('Campaña propia N4 editada');
    expect(edited.createdByUserId).toBe(manager.id);
  });
});

describe('Otros rangos', () => {
  it('niega a Ventas cualquier escritura de configuración de Marketing', async () => {
    const before = snapshot();
    await signIn('ventas');
    const current = loadMarketingConfig();

    expectDenied(() => saveMarketingConfig({ ...current, faq: [] }));
    expectDenied(() =>
      saveMarketingConfig({ ...current, salesTeams: [{ id: 'x', name: 'X', members: [] }] })
    );
    expectDenied(() => saveMarketingConfig({ ...current, campaigns: [] }));
    expect(snapshot()).toBe(before);
  });
});
