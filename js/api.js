// ─── API Configuration ───────────────────────────────────────────────────────
const API = {
  baseURL: 'http://localhost:5225/api',

  async request(method, endpoint, body = null, params = null) {
    let url = `${this.baseURL}/${endpoint}`;
    if (params) {
      const qs = new URLSearchParams(params).toString();
      url += `?${qs}`;
    }
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    };
    if (body && method !== 'GET') opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);
    let data;
    try { data = await res.json(); } catch { data = null; }

    if (!res.ok) throw { status: res.status, message: data?.mensaje || `Error ${res.status}` };
    return data;
  },

  get: (e, p) => API.request('GET', e, null, p),
  post: (e, p) => API.request('POST', e, null, p),
  put: (e, p) => API.request('PUT', e, null, p),
  delete: (e) => API.request('DELETE', e),

  async ping() {
    try {
      await fetch(`${this.baseURL}/Pacientes`, { signal: AbortSignal.timeout(3000) });
      return true;
    } catch { return false; }
  }
};

// ─── Toast ────────────────────────────────────────────────────────────────────
function toast(msg, type = 'info', duration = 3500) {
  const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span style="font-size:16px">${icons[type]}</span><span style="flex:1">${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => { el.style.opacity='0'; el.style.transform='translateX(20px)'; el.style.transition='0.3s'; setTimeout(()=>el.remove(), 300); }, duration);
}

// ─── Modal helpers ────────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id)?.classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

function showModal(html) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'dynamic-modal';
  overlay.innerHTML = html;
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  return overlay;
}

function closeTopModal() { document.getElementById('dynamic-modal')?.remove(); }

// ─── Confirm dialog ───────────────────────────────────────────────────────────
function confirm(msg, onConfirm) {
  const m = showModal(`
    <div class="modal modal-sm">
      <div class="modal-header"><h3>Confirmar acción</h3></div>
      <div class="modal-body">
        <div class="confirm-icon">⚠️</div>
        <p class="confirm-text">${msg}</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-danger" id="confirm-ok">Eliminar</button>
      </div>
    </div>
  `);
  m.querySelector('#confirm-ok').addEventListener('click', () => { closeTopModal(); onConfirm(); });
}

// ─── Format helpers ───────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('es-BO', { day:'2-digit', month:'short', year:'numeric' }); } catch { return d; }
}

function fmtTime(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleString('es-BO', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }); } catch { return d; }
}

function badgeProcedimiento(estado) {
  const map = { Programado:'info', 'En curso':'warning', Completado:'success', Cancelado:'danger' };
  return `<span class="badge badge-${map[estado]||'neutral'}">${estado||'—'}</span>`;
}

function badgePrioridad(p) {
  if (!p) return '—';
  const n = parseInt(p);
  if (n <= 2) return `<span class="badge badge-danger">P${p}</span>`;
  if (n <= 4) return `<span class="badge badge-warning">P${p}</span>`;
  return `<span class="badge badge-neutral">P${p}</span>`;
}

function badgeEstadoLegal(e) {
  const map = { Pendiente:'warning', Legalizado:'success', Rechazado:'danger' };
  return `<span class="badge badge-${map[e]||'neutral'}">${e||'—'}</span>`;
}

// ─── Table search ─────────────────────────────────────────────────────────────
function initTableSearch(inputId, tableBodyId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase();
    document.querySelectorAll(`#${tableBodyId} tr`).forEach(row => {
      row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
}

// ─── Status check ─────────────────────────────────────────────────────────────
async function checkAPIStatus() {
  const dot = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  const alive = await API.ping();
  dot.className = `status-dot ${alive ? 'online' : 'offline'}`;
  text.textContent = alive ? 'Conectado' : 'Sin conexión';
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function navigateTo(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('active');

  const navItem = document.querySelector(`[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');

  const titles = {
    dashboard: 'Dashboard', pacientes: 'Pacientes', cirujanos: 'Cirujanos',
    salas: 'Salas Quirúrgicas', equipos: 'Equipos Médicos',
    procedimientos: 'Procedimientos', programacion: 'Programación de Cirugías',
    inventario: 'Inventario de Insumos', roles: 'Roles Quirúrgicos',
    timeline: 'Timeline de Incidencias', fallecimientos: 'Registros de Fallecimiento',
    mis: 'Sistema MIS', consultas: 'Consultas Genéricas'
  };

  document.getElementById('header-title').textContent = titles[pageId] || pageId;

  // Load page data
  const loaders = {
    dashboard: loadDashboard,
    pacientes: loadPacientes,
    cirujanos: loadCirujanos,
    salas: loadSalas,
    equipos: loadEquipos,
    procedimientos: loadProcedimientos,
    programacion: loadProgramacion,
    inventario: loadInventario,
    roles: loadRoles,
    timeline: loadTimeline,
    fallecimientos: loadFallecimientos,
    mis: loadMIS,
    consultas: loadConsultas
  };
  if (loaders[pageId]) loaders[pageId]();
}
