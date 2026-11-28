import { MESSAGES } from './messages.js';

export const CATALOG_STORAGE_KEY = 'erp_catalog_services';

export const CATALOG_STATUS = Object.freeze({
  active: 'Activo',
  inactive: 'Inactivo',
});

export const CATALOG_STATUSES = Object.freeze([CATALOG_STATUS.active, CATALOG_STATUS.inactive]);

export const DEFAULT_CATALOG_CONFIG = Object.freeze({
  categories: ['Consultoría', 'Implementación', 'Capacitación', 'Soporte'],
  codePrefix: 'SERV-',
  codePad: 3,
  start: 1,
});

export const DEFAULT_CATALOG_SERVICES = Object.freeze([
  {
    id: 'svc-001',
    code: 'SERV-001',
    name: 'Implementación ERP',
    description: 'Despliegue guiado del ERP y configuración inicial.',
    category: 'Implementación',
    basePriceUsd: 1500,
    status: CATALOG_STATUS.active,
    archivedAt: null,
  },
  {
    id: 'svc-002',
    code: 'SERV-002',
    name: 'Consultoría comercial',
    description: 'Diagnóstico y recomendaciones para el proceso comercial.',
    category: 'Consultoría',
    basePriceUsd: 950,
    status: CATALOG_STATUS.active,
    archivedAt: null,
  },
  {
    id: 'svc-003',
    code: 'SERV-003',
    name: 'Capacitación de usuarios',
    description: 'Formación práctica para los equipos de ventas y atención.',
    category: 'Capacitación',
    basePriceUsd: 600,
    status: CATALOG_STATUS.active,
    archivedAt: null,
  },
  {
    id: 'svc-004',
    code: 'SERV-004',
    name: 'Soporte prioritario',
    description: 'Atención preferente posterior a la puesta en marcha.',
    category: 'Soporte',
    basePriceUsd: 1200,
    status: CATALOG_STATUS.inactive,
    archivedAt: null,
  },
]);

function isNonEmptyString(value) {
  return typeof value === 'string' && Boolean(value.trim());
}

export function normalizeCatalogConfig(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const categories = Array.isArray(source.categories)
    ? source.categories.filter(isNonEmptyString).map((category) => category.trim())
    : DEFAULT_CATALOG_CONFIG.categories;
  return {
    categories: categories.length ? categories : [...DEFAULT_CATALOG_CONFIG.categories],
    codePrefix: isNonEmptyString(source.codePrefix)
      ? source.codePrefix
      : DEFAULT_CATALOG_CONFIG.codePrefix,
    codePad: Number.isFinite(Number(source.codePad))
      ? Number(source.codePad)
      : DEFAULT_CATALOG_CONFIG.codePad,
    start: Number.isFinite(Number(source.start))
      ? Number(source.start)
      : DEFAULT_CATALOG_CONFIG.start,
  };
}

export function validateCatalogConfig(raw, errors = []) {
  if (raw === undefined || raw === null) return errors;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push('catalog debe ser un objeto.');
    return errors;
  }
  if (
    raw.categories !== undefined &&
    (!Array.isArray(raw.categories) || !raw.categories.every(isNonEmptyString))
  ) {
    errors.push('catalog.categories debe ser una lista de categorías no vacías.');
  }
  if (raw.codePrefix !== undefined && !isNonEmptyString(raw.codePrefix)) {
    errors.push('catalog.codePrefix debe ser una cadena no vacía.');
  }
  return errors;
}

export function isArchivedCatalogService(service) {
  return Boolean(service?.archivedAt);
}

export function isActiveCatalogService(service) {
  return !isArchivedCatalogService(service) && service?.status === CATALOG_STATUS.active;
}

export function activeCatalogServices(services = []) {
  return services.filter(isActiveCatalogService);
}

function normalizeCode(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function generateCatalogCode(services = [], config = DEFAULT_CATALOG_CONFIG) {
  const settings = normalizeCatalogConfig(config);
  let sequence = Number(settings.start) || 1;
  let code = `${settings.codePrefix}${String(sequence).padStart(settings.codePad, '0')}`;
  while (services.some((service) => normalizeCode(service?.code) === normalizeCode(code))) {
    sequence += 1;
    code = `${settings.codePrefix}${String(sequence).padStart(settings.codePad, '0')}`;
  }
  return code;
}

export function validateCatalogService(values, services = [], { editingId = null } = {}) {
  const errors = {};
  if (!isNonEmptyString(values?.name)) errors.name = MESSAGES.required;
  if (!isNonEmptyString(values?.description)) errors.description = MESSAGES.required;
  if (!isNonEmptyString(values?.category)) errors.category = MESSAGES.required;
  const price = Number(values?.basePriceUsd);
  if (
    values?.basePriceUsd === undefined ||
    values?.basePriceUsd === null ||
    values?.basePriceUsd === '' ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    errors.basePriceUsd = 'El precio base debe ser un número mayor o igual a cero.';
  }
  if (!CATALOG_STATUSES.includes(values?.status)) errors.status = MESSAGES.required;
  const code = normalizeCode(values?.code);
  if (!code) {
    errors.code = MESSAGES.required;
  } else if (
    services.some(
      (service) => service.id !== editingId && normalizeCode(service?.code) === normalizeCode(code)
    )
  ) {
    errors.code = 'El código ya está registrado.';
  }
  return errors;
}

export function normalizeCatalogService(value) {
  if (!value || typeof value !== 'object') return null;
  return {
    id: String(value.id || ''),
    code: String(value.code || ''),
    name: String(value.name || ''),
    description: String(value.description || ''),
    category: String(value.category || ''),
    basePriceUsd: Number(value.basePriceUsd),
    status: CATALOG_STATUSES.includes(value.status) ? value.status : CATALOG_STATUS.inactive,
    archivedAt: value.archivedAt || null,
    createdAt: value.createdAt || '',
    updatedAt: value.updatedAt || '',
  };
}

export function findActiveCatalogService(services = [], code = '') {
  return (
    activeCatalogServices(services).find(
      (service) => normalizeCode(service.code) === normalizeCode(code)
    ) || null
  );
}

export function formatCatalogPrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price)) return 'US$ 0.00';
  return `US$ ${price.toFixed(2)}`;
}
