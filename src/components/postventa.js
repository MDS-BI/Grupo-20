import { escapeHtml } from '../utils/sanitize.js';
import {
  DEFAULT_POSTVENTA_CONFIG,
  computeTicketStats,
  isTicket,
  ticketRequestTypeLabel,
} from '../utils/postventa.js';
import { ticketOptionsHtml } from './ticket-form.js';

const cardNodes = new WeakMap();

function postventaRoot() {
  return document.getElementById('app') || document.body;
}

function capturePostventaCards() {
  if (typeof document === 'undefined') return;
  const root = postventaRoot();
  const cards = root.querySelector('.postventa-cards');
  if (cards) cardNodes.set(root, cards);
}

function restorePostventaCards() {
  if (typeof document === 'undefined') return;
  const root = postventaRoot();
  const cards = root.querySelector('.postventa-cards');
  if (!cards) return;
  const cached = cardNodes.get(root);
  if (!cached) {
    cardNodes.set(root, cards);
    return;
  }
  if (cached === cards) return;
  cached.innerHTML = cards.innerHTML;
  cards.replaceWith(cached);
}

function beforePostventaAction(event) {
  if (typeof window !== 'undefined' && window.history) {
    const opensTicket = event.target?.closest?.('[data-action="ticket-form"]');
    if (opensTicket && postventaRoot().querySelector('.postventa-view')) {
      window.history.replaceState({}, '', `${window.location.pathname}?view=postventa`);
    }
  }
  capturePostventaCards();
}

if (typeof document !== 'undefined') {
  for (const type of ['click', 'submit', 'change']) {
    document.addEventListener(type, beforePostventaAction, true);
    document.addEventListener(type, restorePostventaCards);
  }
}

function formatTicketDate(value) {
  const text = String(value || '').trim();
  return text ? escapeHtml(text.slice(0, 10)) : '—';
}

function ticketResponsible(ticket, client, users) {
  const assigned = ticket.ownerId || client?.ejecutivo_asignado || '';
  if (!assigned || assigned === 'Sin asignar') return 'Sin asignar';
  const user = users.find((item) => item.id === assigned || item.username === assigned);
  return escapeHtml(user?.username || assigned);
}

export function renderTicketDetailHtml(
  ticket,
  { config = null, clients = [], users = [], canTransition = false, formErrors = {} } = {}
) {
  const postventa = config?.postventa || DEFAULT_POSTVENTA_CONFIG;
  const client = clients.find((item) => item.entity_id === ticket.entity_id);
  const fields = [
    ['ID del ticket', escapeHtml(ticket.id || '')],
    ['Cliente', escapeHtml(client?.name || ticket.entity_id || '—')],
    ['Fecha de creación', formatTicketDate(ticket.createdAt || ticket.startDate)],
    ['Tipo de solicitud', escapeHtml(ticketRequestTypeLabel(ticket.tipo_solicitud, config) || '—')],
    ['Asunto', escapeHtml(ticket.asunto || '—')],
    ['Descripción del problema', escapeHtml(ticket.descripcion || ticket.notes || '—')],
    [
      'Prioridad',
      escapeHtml(
        postventa.priorityOptions.find((option) => option.value === ticket.prioridad)?.label ||
          ticket.prioridad ||
          '—'
      ),
    ],
    ['Estado', escapeHtml(ticket.status || '—')],
    ['Responsable', ticketResponsible(ticket, client, users)],
    ['Notas de resolución', escapeHtml(ticket.nota_resolucion || '—')],
  ];
  const fieldsHtml = fields
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join('');
  const errorHtml = formErrors._form
    ? `<p id="ticket-detail-error" class="form-error" role="alert">${escapeHtml(formErrors._form)}</p>`
    : '';
  const transitionHtml = canTransition
    ? `<form id="ticket-detail-form" class="ticket-detail-form">
        <h3>Actualizar ticket</h3>
        <div class="form-field">
          <label for="ticket-detail-status">Estado</label>
          <select id="ticket-detail-status" name="status">
            ${ticketOptionsHtml(
              postventa.states.map((state) => ({ value: state, label: state })),
              ticket.status,
              ''
            )}
          </select>
        </div>
        <div class="form-field">
          <label for="ticket-detail-note">Nota de resolución</label>
          <textarea id="ticket-detail-note" name="nota_resolucion" rows="3">${escapeHtml(ticket.nota_resolucion || '')}</textarea>
          <p class="field-hint">Obligatoria cuando el estado es Resuelto.</p>
        </div>
        <div class="form-actions">
          <button type="submit" class="primary">Guardar cambios</button>
        </div>
      </form>`
    : '';

  return `<article id="ticket-detail" class="ticket-detail" data-ticket-id="${escapeHtml(ticket.id || '')}">
    <header class="ticket-detail-header">
      <h2>Detalle del ticket</h2>
      <button type="button" class="action-button" data-action="close-ticket-detail">Volver a tickets</button>
    </header>
    <dl class="ticket-detail-fields">${fieldsHtml}</dl>
    ${errorHtml}
    ${transitionHtml}
  </article>`;
}

export function renderPostventaHtml(config, options = {}) {
  const {
    tickets = [],
    clients = [],
    canCreate = true,
    canTransition = true,
    ticketFormOpen = false,
    ticketFormHtml = '',
    selectedTicket = null,
    users = [],
    formErrors = {},
  } = options;
  const postventa = config?.postventa || DEFAULT_POSTVENTA_CONFIG;
  const visibleTickets = (Array.isArray(tickets) ? tickets : []).filter(isTicket);
  const stats = computeTicketStats({ documents: visibleTickets, config: postventa });
  const rows = visibleTickets.length
    ? visibleTickets
        .map((ticket) => {
          const client = clients.find((item) => item.entity_id === ticket.entity_id);
          const statusControl = canTransition
            ? `<select data-action="ticket-status-change" data-ticket-id="${escapeHtml(ticket.id)}" aria-label="Estado del ticket">
                ${ticketOptionsHtml(
                  postventa.states.map((state) => ({ value: state, label: state })),
                  ticket.status,
                  ''
                )}
              </select>
              <input data-ticket-note="${escapeHtml(ticket.id)}" type="text" value="${escapeHtml(ticket.nota_resolucion || '')}" placeholder="Nota de resolución" />`
            : `<span>${escapeHtml(ticket.status)}</span>`;
          return `<tr data-ticket-id="${escapeHtml(ticket.id)}">
            <td>${escapeHtml(client?.name || ticket.entity_id || '')}</td>
            <td>${escapeHtml(ticket.asunto || '')}</td>
            <td>${escapeHtml(postventa.categoryOptions.find((option) => option.value === ticket.categoria)?.label || ticket.categoria || '')}</td>
            <td>${escapeHtml(postventa.priorityOptions.find((option) => option.value === ticket.prioridad)?.label || ticket.prioridad || '')}</td>
            <td>${statusControl}</td>
            <td><button type="button" class="action-button" data-action="view-ticket" data-ticket-id="${escapeHtml(ticket.id)}">Ver ticket</button></td>
          </tr>`;
        })
        .join('')
    : '<tr><td colspan="6">No hay tickets registrados.</td></tr>';

  return `<h1>Postventa</h1>
    <section class="postventa-view">
      ${
        canCreate && !ticketFormOpen
          ? '<button type="button" class="primary" data-action="ticket-form">Abrir ticket</button>'
          : ''
      }
      <div class="postventa-cards">
        <article class="stat-card"><span class="stat-label">Tickets abiertos</span><span class="stat-value">${stats.abiertos}</span></article>
        <article class="stat-card"><span class="stat-label">En proceso</span><span class="stat-value">${stats.enProceso}</span></article>
        <article class="stat-card"><span class="stat-label">Resueltos</span><span class="stat-value">${stats.resueltos}</span></article>
      </div>
      ${
        ticketFormOpen
          ? ticketFormHtml
          : selectedTicket && isTicket(selectedTicket)
            ? renderTicketDetailHtml(selectedTicket, {
                config,
                clients,
                users,
                canTransition,
                formErrors,
              })
            : `<table class="client-management-table">
        <thead><tr><th>Cliente</th><th>Asunto</th><th>Categoría</th><th>Prioridad</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
      }
    </section>`;
}
