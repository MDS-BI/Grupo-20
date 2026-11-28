import { escapeHtml } from '../utils/sanitize.js';
import {
  CATALOG_STATUSES,
  DEFAULT_CATALOG_CONFIG,
  formatCatalogPrice,
  isArchivedCatalogService,
  normalizeCatalogConfig,
} from '../utils/catalog.js';

function fieldValue(values, key) {
  const value = values?.[key];
  return value === undefined || value === null ? '' : value;
}

function renderError(name, errors) {
  return errors?.[name]
    ? `<p id="catalog-error-${escapeHtml(name)}" class="field-error" role="alert">${escapeHtml(errors[name])}</p>`
    : '';
}

function renderField({ name, label, type = 'text', values, errors, ...attrs }) {
  const id = `catalog-field-${name}`;
  const error = errors?.[name];
  const attributes = Object.entries(attrs)
    .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
    .join(' ');
  return `<div class="form-field${error ? ' has-error' : ''}">
    <label for="${escapeHtml(id)}">${escapeHtml(label)} *</label>
    <input id="${escapeHtml(id)}" name="${escapeHtml(name)}" type="${escapeHtml(type)}" value="${escapeHtml(fieldValue(values, name))}" ${attributes} required />
    ${renderError(name, errors)}
  </div>`;
}

function categoryOptions(values, config) {
  const settings = normalizeCatalogConfig(config?.catalog || DEFAULT_CATALOG_CONFIG);
  const current = fieldValue(values, 'category');
  const categories =
    current && !settings.categories.includes(current)
      ? [current, ...settings.categories]
      : settings.categories;
  return categories
    .map(
      (category) =>
        `<option value="${escapeHtml(category)}"${category === current ? ' selected' : ''}>${escapeHtml(category)}</option>`
    )
    .join('');
}

function statusOptions(values) {
  const current = fieldValue(values, 'status') || CATALOG_STATUSES[0];
  return CATALOG_STATUSES.map(
    (status) =>
      `<option value="${escapeHtml(status)}"${status === current ? ' selected' : ''}>${escapeHtml(status)}</option>`
  ).join('');
}

export function renderCatalogTableHtml(
  services = [],
  { canManage = false, editingId = null } = {}
) {
  if (!services.length) {
    return '<p class="empty-state">No hay servicios en este estado.</p>';
  }
  const rows = services
    .map((service) => {
      const archived = isArchivedCatalogService(service);
      const statusLabel = archived ? 'Archivado' : service.status;
      const statusClass = archived ? 'status-badge archived' : 'status-badge';
      const actions = canManage
        ? `<td class="client-actions-cell">
            <button type="button" class="action-button" data-action="edit-catalog-service" data-id="${escapeHtml(service.id)}">Editar</button>
            <button type="button" class="action-button ${archived ? '' : 'danger'}" data-action="${archived ? 'restore-catalog-service' : 'archive-catalog-service'}" data-id="${escapeHtml(service.id)}">${archived ? 'Restaurar' : 'Archivar'}</button>
          </td>`
        : '';
      return `<tr${editingId === service.id ? ' class="is-editing"' : ''}>
        <td>${escapeHtml(service.code)}</td>
        <td>${escapeHtml(service.name)}</td>
        <td>${escapeHtml(service.description)}</td>
        <td>${escapeHtml(service.category)}</td>
        <td>${escapeHtml(formatCatalogPrice(service.basePriceUsd))}</td>
        <td><span class="${statusClass}">${escapeHtml(statusLabel)}</span></td>
        ${actions}
      </tr>`;
    })
    .join('');
  return `<div class="client-table-wrapper">
    <table class="client-management-table">
      <thead><tr>
        <th>Código</th><th>Nombre</th><th>Descripción</th><th>Categoría</th><th>Precio base (USD)</th><th>Estado</th>${canManage ? '<th>Acciones</th>' : ''}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

export function renderCatalogFormHtml({ config, values = {}, errors = {}, editingId = null } = {}) {
  const code = editingId ? fieldValue(values, 'code') : 'Se genera automáticamente';
  return `<section class="client-form-section">
    <h2>${editingId ? 'Editar servicio' : 'Nuevo servicio'}</h2>
    <form id="catalog-form" class="catalog-form" novalidate aria-label="Formulario de servicio del catálogo">
      <div class="form-field">
        <label for="catalog-field-code">Código</label>
        <input id="catalog-field-code" type="text" value="${escapeHtml(code)}" disabled />
        <p id="catalog-code-hint" class="field-hint">El código se genera automáticamente y no se puede repetir.</p>
      </div>
      ${renderField({ name: 'name', label: 'Nombre', values, errors, placeholder: 'Ej: Implementación ERP' })}
      <div class="form-field${errors?.description ? ' has-error' : ''}">
        <label for="catalog-field-description">Descripción *</label>
        <textarea id="catalog-field-description" name="description" required>${escapeHtml(fieldValue(values, 'description'))}</textarea>
        ${renderError('description', errors)}
      </div>
      <div class="form-field${errors?.category ? ' has-error' : ''}">
        <label for="catalog-field-category">Categoría *</label>
        <select id="catalog-field-category" name="category" required>${categoryOptions(values, config)}</select>
        ${renderError('category', errors)}
      </div>
      ${renderField({ name: 'basePriceUsd', label: 'Precio base (USD)', type: 'number', values, errors, min: '0', step: '0.01', placeholder: '0.00' })}
      <div class="form-field${errors?.status ? ' has-error' : ''}">
        <label for="catalog-field-status">Estado *</label>
        <select id="catalog-field-status" name="status" required>${statusOptions(values)}</select>
        ${renderError('status', errors)}
      </div>
      ${errors?._form ? `<p id="catalog-form-error" class="form-error" role="alert">${escapeHtml(errors._form)}</p>` : ''}
      <div class="form-actions">
        <button type="submit">Guardar servicio</button>
        ${editingId ? '<button type="button" data-action="cancel-catalog-form">Cancelar</button>' : ''}
      </div>
    </form>
  </section>`;
}

export function renderCatalogHtml({
  services = [],
  statusFilter = 'active',
  canManage = false,
  editing = null,
  values = {},
  errors = {},
  config,
} = {}) {
  const archived = statusFilter === 'archived';
  const visible = archived
    ? services.filter(isArchivedCatalogService)
    : services.filter((service) => !isArchivedCatalogService(service));
  return `<section class="catalog-view" aria-labelledby="catalog-heading">
    <h1 id="catalog-heading">Catálogo comercial</h1>
    ${canManage ? '' : '<p class="field-hint">Solo consulta: los precios los administra Gerencia.</p>'}
    <div class="tabs" role="tablist" aria-label="Estado del catálogo">
      <button type="button" role="tab" data-action="catalog-status-filter" data-status="active" class="tab-button${archived ? '' : ' active'}" aria-selected="${!archived}">Vigentes (${services.filter((service) => !isArchivedCatalogService(service)).length})</button>
      <button type="button" role="tab" data-action="catalog-status-filter" data-status="archived" class="tab-button${archived ? ' active' : ''}" aria-selected="${archived}">Archivados (${services.filter(isArchivedCatalogService).length})</button>
    </div>
    <div class="client-management">
      ${renderCatalogTableHtml(visible, { canManage, editingId: editing?.id || null })}
    </div>
    ${canManage ? renderCatalogFormHtml({ config, values, errors, editingId: editing?.id || null }) : ''}
  </section>`;
}
