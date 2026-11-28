import { escapeHtml } from '../utils/sanitize.js';

const LOGIN_ROLES = [
  ['user-gerente', 'Gerente'],
  ['user-marketing', 'Marketing'],
  ['user-ventas', 'Ventas'],
  ['user-atencion', 'Atención al Cliente'],
];

export function renderLoginHtml(users = [], error = '', options = {}) {
  const accentColor = options.config?.theme?.accentColor || '#1D4ED8';
  const message = error || 'Selecciona una opción para continuar.';
  const activeUsers = new Map(
    (Array.isArray(users) ? users : [])
      .filter((user) => user?.active === true)
      .map((user) => [user.id, user])
  );
  const buttons = LOGIN_ROLES.filter(([id]) => activeUsers.has(id))
    .map(
      ([id, label]) =>
        `<button type="button" data-action="login-user" data-user-id="${escapeHtml(id)}">${escapeHtml(label)}</button>`
    )
    .join('');
  return `
    <section class="login-card" style="--accent-color:${escapeHtml(accentColor)}">
      <section class="login-view">
        <h1>Iniciar sesión</h1>
        <p id="login-message" role="alert">${escapeHtml(message)}</p>
        <div class="login-grid" role="group">${buttons}</div>
      </section>
      <a class="portal-link" data-action="portal-link" href="?view=client-portal">Portal del Cliente</a>
    </section>
  `;
}
