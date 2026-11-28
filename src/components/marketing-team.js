import { escapeHtml } from '../utils/sanitize.js';

function userOptions(users, selectedId) {
  return users
    .filter((user) => user.active !== false && ['n2_sales', 'n4_manager'].includes(user.rank))
    .map(
      (user) =>
        `<option value="${escapeHtml(user.id)}" ${user.id === selectedId ? 'selected' : ''}>${escapeHtml(user.name || user.username || user.usernameKey || user.id)}</option>`
    )
    .join('');
}

function teamOptions(teams, selectedId) {
  return teams
    .map(
      (team) =>
        `<option value="${escapeHtml(team.id)}" ${team.id === selectedId ? 'selected' : ''}>${escapeHtml(team.name)}</option>`
    )
    .join('');
}

function percentLabel(value) {
  return `${Number(value || 0).toFixed(2)}%`;
}

function progressBar(label, value) {
  const width = Math.min(100, Math.max(0, Number(value) || 0)).toFixed(2);
  return `<div class="progress-track" role="progressbar" aria-label="Cumplimiento de ${escapeHtml(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${width}"><div class="progress-fill" style="width:${width}%"></div></div>`;
}

export function renderMarketingTeamHtml({
  teams = [],
  metrics = { teams: [], totals: { realMonthly: 0, monthlyGoal: 0 } },
  editingTeamId = null,
  editingMemberId = null,
  teamFormValues = {},
  memberFormValues = {},
  users = [],
  activeExecutives = 0,
} = {}) {
  const metricsByTeam = new Map(metrics.teams.map((team) => [team.id, team]));
  const total = metrics.totals || { realMonthly: 0, monthlyGoal: 0, compliance: 0 };
  return `
    <section class="marketing-team marketing-panel">
      <h2>Equipos de ventas y logros</h2>
      <div class="team-totals">
        <div class="stat-card"><span class="stat-value">$${Number(total.realMonthly || 0).toFixed(2)}</span><span class="stat-label">Real mensual</span></div>
        <div class="stat-card"><span class="stat-value">$${Number(total.monthlyGoal || 0).toFixed(2)}</span><span class="stat-label">Objetivo mensual</span></div>
        <div class="stat-card"><span class="stat-value">${percentLabel(total.compliance)}</span><span class="stat-label">Porcentaje de cumplimiento</span></div>
        <div class="stat-card"><span class="stat-value">${Number(activeExecutives) || 0}</span><span class="stat-label">Ejecutivos activos</span></div>
      </div>
      <div class="team-overall-progress">${progressBar('todos los equipos', total.compliance)}</div>
      <form id="team-form" class="marketing-form" novalidate>
        <label>Nombre del equipo
          <input name="teamName" value="${escapeHtml(teamFormValues.name || '')}" required />
        </label>
        <button type="submit">${editingTeamId ? 'Guardar equipo' : 'Crear equipo'}</button>
        ${editingTeamId ? '<button type="button" data-action="cancel-team-edit">Cancelar</button>' : ''}
      </form>
      <form id="team-member-form" class="marketing-form" novalidate>
        <label>Equipo
          <select name="teamId" required><option value="">-- Selecciona --</option>${teamOptions(teams, memberFormValues.teamId)}</select>
        </label>
        ${
          users.length
            ? `<label>Vinculado a usuario
                <select name="userId" data-role="team-user-select"><option value="">-- Sin vincular --</option>${userOptions(users, memberFormValues.userId)}</select>
              </label>`
            : ''
        }
        <label>Nombre del integrante
          <input name="memberName" value="${escapeHtml(memberFormValues.name || '')}" required />
        </label>
        <label>Cargo
          <input name="memberRole" value="${escapeHtml(memberFormValues.role || '')}" required />
        </label>
        <label class="checkbox-field"><input type="checkbox" name="memberActive" ${memberFormValues.active === false ? '' : 'checked'} /> Activo</label>
        <button type="submit">${editingMemberId ? 'Guardar integrante' : 'Agregar integrante'}</button>
        ${editingMemberId ? '<button type="button" data-action="cancel-member-edit">Cancelar</button>' : ''}
      </form>
      ${
        teams.length
          ? `<ul class="team-list">${teams
              .map((team) => {
                const teamMetrics = metricsByTeam.get(team.id) || {
                  realMonthly: 0,
                  monthlyGoal: 0,
                  compliance: 0,
                  members: [],
                };
                const memberMetrics = new Map(
                  teamMetrics.members.map((member) => [member.id, member])
                );
                return `
              <li class="team-item">
                <div class="list-item-main">
                  <span class="list-item-title">${escapeHtml(team.name)}</span>
                  <span class="team-metric">Real $${Number(teamMetrics.realMonthly || 0).toFixed(2)} · Objetivo $${Number(teamMetrics.monthlyGoal || 0).toFixed(2)} · Cumplimiento ${percentLabel(teamMetrics.compliance)}</span>
                  ${progressBar(team.name, teamMetrics.compliance)}
                </div>
                <div class="list-item-actions">
                  <button type="button" data-action="edit-team" data-id="${escapeHtml(team.id)}">Editar</button>
                  <button type="button" data-action="delete-team" data-id="${escapeHtml(team.id)}">Eliminar</button>
                </div>
                ${
                  team.members.length
                    ? `<ul class="member-list">${team.members
                        .map((member) => {
                          const values = memberMetrics.get(member.id) || {};
                          return `
                        <li class="member-item">
                          <span>${escapeHtml(member.name)} · ${escapeHtml(member.role || 'Sin cargo')} · ${member.active === false ? 'Inactivo' : 'Activo'}</span>
                          <span>Real $${Number(values.realMonthly || 0).toFixed(2)} · Objetivo $${Number(values.monthlyGoal || 0).toFixed(2)} · Cumplimiento ${percentLabel(values.compliance)}</span>
                          ${progressBar(member.name, values.compliance)}
                          <button type="button" data-action="edit-member" data-team-id="${escapeHtml(team.id)}" data-id="${escapeHtml(member.id)}">Editar</button>
                          <button type="button" data-action="delete-member" data-team-id="${escapeHtml(team.id)}" data-id="${escapeHtml(member.id)}">Eliminar</button>
                        </li>`;
                        })
                        .join('')}</ul>`
                    : '<p class="empty-state">Este equipo aún no tiene integrantes.</p>'
                }
              </li>`;
              })
              .join('')}</ul>`
          : '<p class="empty-state">Aún no hay equipos de ventas registrados.</p>'
      }
    </section>`;
}
