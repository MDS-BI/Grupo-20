import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { logout } from '../../src/auth.js';
import { DEFAULT_CONFIG, MODULE_CONFIG, setActiveConfig } from '../../src/module-config.js';
import {
  archiveCatalogService,
  createCatalogService,
  getPublicCatalogServices,
  listCatalogServices,
  restoreCatalogService,
  setStorageAuthEnforced,
  updateCatalogService,
} from '../../src/storage.js';
import { seedAuth, signIn } from '../helpers/auth-session.js';
import { MESSAGES } from '../../src/utils/messages.js';

const serviceData = {
  name: 'Auditoría comercial',
  description: 'Diagnóstico del embudo de ventas.',
  category: 'Consultoría',
  basePriceUsd: '1250.50',
  status: 'Activo',
};

describe('Persistencia del catálogo comercial', () => {
  beforeEach(() => {
    localStorage.clear();
    setActiveConfig(MODULE_CONFIG);
    seedAuth();
  });

  afterEach(() => {
    setStorageAuthEnforced(false);
    logout();
    setActiveConfig(DEFAULT_CONFIG);
    localStorage.clear();
  });

  it('crea, edita, archiva y restaura servicios sin eliminarlos', async () => {
    await signIn('gerente');
    setStorageAuthEnforced(true);

    const created = createCatalogService(serviceData);
    expect(created.code).toBe('SERV-005');
    expect(created.basePriceUsd).toBe(1250.5);
    expect(getPublicCatalogServices().map((service) => service.code)).toContain('SERV-005');

    const edited = updateCatalogService(created.id, { ...serviceData, basePriceUsd: '999.99' });
    expect(edited.code).toBe('SERV-005');
    expect(edited.basePriceUsd).toBe(999.99);

    const archived = archiveCatalogService(created.id);
    expect(archived.archivedAt).toBeTruthy();
    expect(getPublicCatalogServices().map((service) => service.code)).not.toContain('SERV-005');
    expect(listCatalogServices()).toHaveLength(5);

    const restored = restoreCatalogService(created.id);
    expect(restored.archivedAt).toBeNull();
    expect(getPublicCatalogServices().map((service) => service.code)).toContain('SERV-005');
  });

  it('niega la gestión a Ventas pero permite consultar y usar el catálogo público', async () => {
    await signIn('ventas');
    setStorageAuthEnforced(true);

    expect(() => createCatalogService(serviceData)).toThrow(MESSAGES.permissionDenied);
    expect(() => updateCatalogService('svc-001', serviceData)).toThrow(MESSAGES.permissionDenied);
    expect(() => archiveCatalogService('svc-001')).toThrow(MESSAGES.permissionDenied);
    expect(() => restoreCatalogService('svc-001')).toThrow(MESSAGES.permissionDenied);
    expect(listCatalogServices()).toHaveLength(4);
    expect(getPublicCatalogServices()).toHaveLength(3);
  });
});
