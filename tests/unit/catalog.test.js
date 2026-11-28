import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATALOG_CONFIG,
  DEFAULT_CATALOG_SERVICES,
  activeCatalogServices,
  findActiveCatalogService,
  formatCatalogPrice,
  generateCatalogCode,
  normalizeCatalogConfig,
  validateCatalogService,
} from '../../src/utils/catalog.js';
import { MESSAGES } from '../../src/utils/messages.js';

describe('Utilidades del catálogo comercial', () => {
  it('genera códigos consecutivos únicos respetando configuración', () => {
    expect(generateCatalogCode([])).toBe('SERV-001');
    expect(generateCatalogCode(DEFAULT_CATALOG_SERVICES)).toBe('SERV-005');
    expect(
      generateCatalogCode([{ code: 'srv-0001' }], {
        codePrefix: 'SRV-',
        codePad: 4,
        start: 1,
      })
    ).toBe('SRV-0002');
  });

  it('solo expone servicios activos no archivados al portal', () => {
    const services = [
      ...DEFAULT_CATALOG_SERVICES,
      {
        ...DEFAULT_CATALOG_SERVICES[1],
        id: 'svc-archivado',
        code: 'SERV-900',
        archivedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    expect(activeCatalogServices(services).map((service) => service.code)).toEqual([
      'SERV-001',
      'SERV-002',
      'SERV-003',
    ]);
    expect(findActiveCatalogService(services, 'SERV-004')).toBeNull();
    expect(findActiveCatalogService(services, 'SERV-001').name).toBe('Implementación ERP');
  });

  it('valida campos obligatorios, precio y código duplicado', () => {
    const valid = {
      name: 'Auditoría',
      description: 'Revisión comercial.',
      category: 'Consultoría',
      basePriceUsd: 0,
      status: 'Activo',
      code: 'SERV-010',
    };
    expect(validateCatalogService(valid, [])).toEqual({});
    expect(validateCatalogService({ ...valid, basePriceUsd: -1 }, []).basePriceUsd).toBe(
      'El precio base debe ser un número mayor o igual a cero.'
    );
    expect(validateCatalogService({ ...valid, name: '' }, []).name).toBe(MESSAGES.required);
    expect(
      validateCatalogService({ ...valid, code: 'SERV-001' }, DEFAULT_CATALOG_SERVICES).code
    ).toBe('El código ya está registrado.');
  });

  it('normaliza la configuración y el formato de precio', () => {
    expect(normalizeCatalogConfig({ categories: [' Venta '], codePad: '2' })).toEqual({
      categories: ['Venta'],
      codePrefix: 'SERV-',
      codePad: 2,
      start: 1,
    });
    expect(normalizeCatalogConfig(null)).toEqual(DEFAULT_CATALOG_CONFIG);
    expect(formatCatalogPrice(950)).toBe('US$ 950.00');
    expect(formatCatalogPrice('abc')).toBe('US$ 0.00');
  });
});
