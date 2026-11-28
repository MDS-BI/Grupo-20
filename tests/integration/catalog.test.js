import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initApp } from '../../src/app.js';
import { getPublicCatalogServices, loadCatalogServices } from '../../src/storage.js';
import { seedAuth, signIn } from '../helpers/auth-session.js';

let app = null;

function setSearch(search = '') {
  window.history.replaceState({}, '', `${window.location.pathname}${search}`);
}

function mount({ enableAuth = false } = {}) {
  setSearch('?view=catalog');
  document.body.innerHTML = '<div id="app"></div>';
  app = initApp({
    mountElement: document.getElementById('app'),
    enableAuth,
  });
  return app;
}

function setField(name, value) {
  const field = document.querySelector(`#catalog-form [name="${name}"]`);
  expect(field, `No se encontró el campo ${name}`).toBeTruthy();
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function submit() {
  document
    .querySelector('#catalog-form')
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function fillService({ name, price = '1000', category = 'Consultoría' }) {
  setField('name', name);
  setField('description', 'Descripción de prueba.');
  setField('category', category);
  setField('basePriceUsd', price);
  setField('status', 'Activo');
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  app?.destroy();
  app = null;
  setSearch('');
  localStorage.clear();
});

describe('Vista Catálogo comercial', () => {
  it('permite a Gerencia crear servicios con precio y código automático', () => {
    mount();

    expect(document.querySelector('#catalog-heading').textContent).toBe('Catálogo comercial');
    expect(
      [...document.querySelectorAll('[data-action="catalog-status-filter"]')].map((tab) =>
        tab.textContent.trim()
      )
    ).toEqual(['Vigentes (4)', 'Archivados (0)']);

    fillService({ name: 'Auditoría comercial', price: '1250.50' });
    submit();

    const created = loadCatalogServices().find((service) => service.name === 'Auditoría comercial');
    expect(created).toMatchObject({
      code: 'SERV-005',
      category: 'Consultoría',
      basePriceUsd: 1250.5,
      status: 'Activo',
      archivedAt: null,
    });
    expect(document.querySelector('.client-management-table').textContent).toContain(
      'Auditoría comercial'
    );
  });

  it('muestra el error exacto cuando el precio base es negativo', () => {
    mount();
    fillService({ name: 'Servicio inválido', price: '-1' });
    submit();

    expect(document.querySelector('#catalog-error-basePriceUsd').textContent).toBe(
      'El precio base debe ser un número mayor o igual a cero.'
    );
    expect(loadCatalogServices()).toHaveLength(4);
  });

  it('archiva y restaura sin borrar el servicio', () => {
    mount();

    document.querySelector('[data-action="archive-catalog-service"][data-id="svc-001"]').click();
    expect(
      loadCatalogServices().find((service) => service.id === 'svc-001').archivedAt
    ).toBeTruthy();
    expect(getPublicCatalogServices().map((service) => service.code)).not.toContain('SERV-001');

    document.querySelector('[data-action="catalog-status-filter"][data-status="archived"]').click();
    expect(document.querySelector('.client-management-table').textContent).toContain('Archivado');

    document.querySelector('[data-action="restore-catalog-service"][data-id="svc-001"]').click();
    expect(loadCatalogServices()).toHaveLength(4);
    expect(getPublicCatalogServices().map((service) => service.code)).toContain('SERV-001');
  });

  it('muestra el catálogo a Ventas sin controles de edición', async () => {
    seedAuth();
    await signIn('ventas');
    mount({ enableAuth: true });

    expect(document.querySelector('#catalog-heading').textContent).toBe('Catálogo comercial');
    expect(document.querySelector('.client-management-table').textContent).toContain('SERV-001');
    expect(document.querySelector('#catalog-form')).toBeNull();
    expect(document.querySelector('[data-action="edit-catalog-service"]')).toBeNull();
    expect(document.querySelector('[data-action="archive-catalog-service"]')).toBeNull();
    expect(document.querySelector('[data-action="restore-catalog-service"]')).toBeNull();
  });
});
