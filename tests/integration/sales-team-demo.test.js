import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initApp } from '../../src/app.js';
import { ensureSeedUsers, listExecutiveUsers, listUsers } from '../../src/auth.js';
import { ensureDemoData, ensureSalesTeamDemoData } from '../../src/demo-data.js';
import { DEFAULT_CONFIG, MODULE_CONFIG, setActiveConfig } from '../../src/module-config.js';
import { loadDocuments, loadEntities, loadMarketingConfig } from '../../src/storage.js';
import { computeSalesTeamMetrics } from '../../src/utils/sales-team-metrics.js';
import { signIn } from '../helpers/auth-session.js';

const NOW = new Date(2026, 10, 28, 12, 0, 0);
const MONTH_PREFIX = '2026-11';
const DEMO_TEAM_NAMES = ['Equipo 1', 'Equipo 2'];
const DEMO_MEMBER_NAMES = [
  'Ana Torres',
  'Bruno Soto',
  'Clara Medina',
  'Diego Ruiz',
  'Elena Fuentes',
  'Fernando Ortiz',
];
const STORAGE_KEYS = ['erp_users', 'erp_marketing_config', 'erp_entities', 'erp_documents'];

let app;

function mount() {
  document.body.innerHTML = '<div id="app"></div>';
  app = initApp(document.getElementById('app'), { rawConfig: MODULE_CONFIG, enableAuth: true });
  app.navigate('marketing');
  document.querySelector('[data-action="marketing-section"][data-section="team"]').click();
}

function snapshot() {
  return STORAGE_KEYS.map((key) => localStorage.getItem(key));
}

function statValue(label) {
  const card = [...document.querySelectorAll('.team-totals .stat-card')].find(
    (candidate) => candidate.querySelector('.stat-label')?.textContent === label
  );
  expect(card, `No se encontró la tarjeta ${label}`).toBeTruthy();
  return card.querySelector('.stat-value').textContent;
}

function teamItem(name) {
  return [...document.querySelectorAll('.team-item')].find(
    (item) => item.querySelector('.list-item-title')?.textContent === name
  );
}

describe('Equipos de ventas de demostración y logros derivados', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    localStorage.clear();
    setActiveConfig(DEFAULT_CONFIG);
    ensureSeedUsers();
    ensureDemoData();
    expect(ensureSalesTeamDemoData().errors).toEqual([]);
    await signIn('gerente');
    mount();
  });

  afterEach(() => {
    app?.destroy();
    app = null;
    vi.useRealTimers();
    localStorage.clear();
  });

  it('muestra dos equipos con tres integrantes vinculados a usuarios, clientes e interacciones', () => {
    const teams = loadMarketingConfig().salesTeams.filter((team) =>
      DEMO_TEAM_NAMES.includes(team.name)
    );
    const users = listUsers();
    const entities = loadEntities().filter((entity) => !entity.archivedAt);
    const documents = loadDocuments();

    expect(teams.map((team) => team.name)).toEqual(DEMO_TEAM_NAMES);
    expect(
      [...document.querySelectorAll('.team-item .list-item-title')].map((el) => el.textContent)
    ).toEqual(DEMO_TEAM_NAMES);
    expect(document.querySelectorAll('.team-item')).toHaveLength(2);
    expect(document.querySelectorAll('.member-item')).toHaveLength(6);

    for (const team of teams) {
      expect(team.members).toHaveLength(3);
      const item = teamItem(team.name);
      expect(item).toBeTruthy();
      for (const member of team.members) {
        expect(DEMO_MEMBER_NAMES).toContain(member.name);
        expect(member.role).toBeTruthy();
        expect(typeof member.active).toBe('boolean');
        const rendered = [...item.querySelectorAll('.member-item')].find((element) =>
          element.textContent.includes(member.name)
        );
        expect(rendered.textContent).toContain(
          `${member.name} · ${member.role} · ${member.active ? 'Activo' : 'Inactivo'}`
        );

        const user = users.find((candidate) => candidate.id === member.userId);
        expect(user).toMatchObject({ active: true, rank: 'n2_sales' });
        const client = entities.find((entity) => entity.ejecutivo_asignado === user.id);
        expect(client).toBeTruthy();
        const sale = documents.find(
          (document) =>
            document.assignedUserIdAtSale === user.id &&
            document.status === 'cerrado ganado' &&
            String(document.startDate).startsWith(MONTH_PREFIX)
        );
        expect(sale).toBeTruthy();
        expect(sale.entity_id).toBe(client.entity_id);
        expect(
          documents.some(
            (document) => document.entity_id === client.entity_id && document.id !== sale.id
          )
        ).toBe(true);
      }
    }

    const userOptions = [
      ...document.querySelectorAll('#team-member-form [name="userId"] option'),
    ].map((option) => option.textContent.trim());
    expect(userOptions).toEqual(expect.arrayContaining(DEMO_MEMBER_NAMES));
  });

  it('deriva real, objetivo, cumplimiento, ejecutivos activos y barras desde los registros', () => {
    const teams = loadMarketingConfig().salesTeams;
    const metrics = computeSalesTeamMetrics({
      teams,
      entities: loadEntities().filter((entity) => !entity.archivedAt),
      documents: loadDocuments(),
      now: NOW,
    });

    expect(statValue('Real mensual')).toBe(`$${metrics.totals.realMonthly.toFixed(2)}`);
    expect(statValue('Objetivo mensual')).toBe(`$${metrics.totals.monthlyGoal.toFixed(2)}`);
    expect(statValue('Porcentaje de cumplimiento')).toBe(
      `${metrics.totals.compliance.toFixed(2)}%`
    );
    expect(statValue('Ejecutivos activos')).toBe(String(listExecutiveUsers().length));
    expect(metrics.totals.realMonthly).toBeGreaterThan(0);
    expect(metrics.totals.monthlyGoal).toBeGreaterThan(0);
    expect(metrics.totals.compliance).toBeGreaterThan(0);

    expect(document.querySelectorAll('.progress-track')).toHaveLength(9);
    const overall = document.querySelector(
      '.team-overall-progress [aria-label="Cumplimiento de todos los equipos"]'
    );
    expect(overall.getAttribute('aria-valuenow')).toBe(metrics.totals.compliance.toFixed(2));
    for (const team of metrics.teams) {
      const bar = document.querySelector(`[aria-label="Cumplimiento de ${team.name}"]`);
      expect(bar.getAttribute('aria-valuenow')).toBe(team.compliance.toFixed(2));
      expect(teamItem(team.name).querySelector('.team-metric').textContent).toContain(
        `Cumplimiento ${team.compliance.toFixed(2)}%`
      );
    }
  });

  it('no duplica equipos, usuarios, clientes ni ventas al repetir la carga', () => {
    const before = snapshot();
    const result = ensureSalesTeamDemoData();
    expect(result).toMatchObject({
      usersCreated: 0,
      teamsCreated: 0,
      clientsAssigned: 0,
      salesCreated: 0,
      errors: [],
    });
    expect(snapshot()).toEqual(before);
    expect(document.querySelectorAll('.team-item')).toHaveLength(2);
    expect(document.querySelectorAll('.member-item')).toHaveLength(6);
  });
});
