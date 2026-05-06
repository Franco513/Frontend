// ═══════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const [pacientes, cirujanos, procedimientos, salas, insumos] = await Promise.allSettled([
      API.get('Pacientes'), API.get('Cirujanos'), API.get('ProcedimientosQuirurgicos'),
      API.get('SalasQuirurgicas'), API.get('InventarioInsumos')
    ]);

    const get = r => r.status === 'fulfilled' ? r.value : [];

    const pac = get(pacientes), cir = get(cirujanos), proc = get(procedimientos),
          sal = get(salas), ins = get(insumos);

    document.getElementById('dash-stat-pacientes').textContent = pac.length;
    document.getElementById('dash-stat-cirujanos').textContent = cir.length;
    document.getElementById('dash-stat-procedimientos').textContent = proc.length;
    document.getElementById('dash-stat-salas').textContent = sal.filter(s => s.disponible).length + '/' + sal.length;

    const alertas = ins.filter(i => i.alerta === 'Reponer').length;
    document.getElementById('dash-stat-alertas').textContent = alertas;
    if (alertas > 0) document.getElementById('badge-inventario').textContent = alertas;

    // Procedimientos recientes
    const tbody = document.getElementById('dash-proc-list');
    const colors = { Programado:'#00c8ff', 'En curso':'#ffd166', Completado:'#06d6a0', Cancelado:'#ff4d6d' };
    tbody.innerHTML = proc.slice(0, 8).map(p => `
      <div class="proc-item">
        <div class="proc-dot" style="background:${colors[p.estadoProcedimiento]||'#4a6a85'}"></div>
        <div class="proc-info">
          <div class="proc-name">${p.nombrePaciente || '—'}</div>
          <div class="proc-meta">${p.codigo} · ${fmtTime(p.horaInicio)}</div>
        </div>
        ${badgeProcedimiento(p.estadoProcedimiento)}
      </div>
    `).join('') || '<p style="color:var(--text-muted);font-size:12px">Sin procedimientos</p>';

    // Salas
    const salasList = document.getElementById('dash-salas-list');
    salasList.innerHTML = sal.slice(0, 8).map(s => `
      <div class="proc-item">
        <div class="proc-dot" style="background:${s.disponible ? '#06d6a0' : '#ff4d6d'}"></div>
        <div class="proc-info">
          <div class="proc-name">${s.numeroSala}</div>
          <div class="proc-meta">${s.nivelEsterilidad} · ${fmtDate(s.ultimaLimpieza)}</div>
        </div>
        <span class="badge ${s.disponible ? 'badge-success' : 'badge-danger'}">${s.disponible ? 'Libre' : 'Ocupada'}</span>
      </div>
    `).join('') || '<p style="color:var(--text-muted);font-size:12px">Sin salas</p>';

    // Estado procedimientos chart-like
    const estados = {};
    proc.forEach(p => { estados[p.estadoProcedimiento] = (estados[p.estadoProcedimiento]||0)+1; });
    const estadosEl = document.getElementById('dash-estados');
    estadosEl.innerHTML = Object.entries(estados).map(([e,c]) => {
      const pct = proc.length ? Math.round(c/proc.length*100) : 0;
      return `
      <div style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <span style="font-size:12px">${e}</span>
          <span style="font-size:12px;font-family:var(--font-mono);color:var(--text-muted)">${c} (${pct}%)</span>
        </div>
        <div class="stock-bar">
          <div class="stock-bar-fill" style="width:${pct}%;background:${colors[e]||'var(--accent)'}"></div>
        </div>
      </div>`;
    }).join('') || '<p style="color:var(--text-muted);font-size:12px">Sin datos</p>';

  } catch (e) { console.error(e); }
}

// ═══════════════════════════════════════════════════════════
// PACIENTES
// ═══════════════════════════════════════════════════════════
async function loadPacientes() {
  const tbody = document.getElementById('pacientes-tbody');
  tbody.innerHTML = loadingRow(6);
  try {
    const data = await API.get('Pacientes');
    tbody.innerHTML = data.length ? data.map(p => `
      <tr>
        <td><span class="cell-code">${p.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${p.nombre}</td>
        <td>${p.edad || '—'}</td>
        <td><span class="badge badge-info">${p.grupoSanguineo || '—'}</span></td>
        <td>${p.diagnosticoPre || '—'}</td>
        <td>${p.alergias || 'Ninguna'}</td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="editPaciente('${p.codigo}')">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="deletePaciente('${p.codigo}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(7, 'Sin pacientes registrados');
    initTableSearch('search-pacientes', 'pacientes-tbody');
  } catch (e) { tbody.innerHTML = errorRow(7, e.message); }
}

function showModalPaciente(p = null) {
  const isEdit = !!p;
  showModal(`
    <div class="modal">
      <div class="modal-header">
        <span style="font-size:20px">${isEdit ? '✏️' : '➕'}</span>
        <h3>${isEdit ? 'Editar Paciente' : 'Nuevo Paciente'}</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group">
            <label>Código *</label>
            <input id="m-pac-codigo" value="${p?.codigo||''}" ${isEdit?'readonly':''} placeholder="PAC-001">
          </div>
          <div class="form-group">
            <label>Nombre completo *</label>
            <input id="m-pac-nombre" value="${p?.nombre||''}" placeholder="Juan Pérez López">
          </div>
          <div class="form-group">
            <label>Edad</label>
            <input id="m-pac-edad" type="number" value="${p?.edad||''}" placeholder="25">
          </div>
          <div class="form-group">
            <label>Grupo Sanguíneo</label>
            <select id="m-pac-sangre">
              ${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option ${p?.grupoSanguineo===g?'selected':''}>${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group span-full">
            <label>Diagnóstico Pre-quirúrgico</label>
            <textarea id="m-pac-diag" placeholder="Descripción del diagnóstico...">${p?.diagnosticoPre||''}</textarea>
          </div>
          <div class="form-group span-full">
            <label>Alergias</label>
            <input id="m-pac-alergias" value="${p?.alergias||''}" placeholder="Penicilina, látex...">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="savePaciente(${isEdit})">
          ${isEdit ? '💾 Guardar cambios' : '➕ Crear paciente'}
        </button>
      </div>
    </div>
  `);
}

async function savePaciente(isEdit) {
  const params = {
    codigo: document.getElementById('m-pac-codigo').value.trim(),
    nombre: document.getElementById('m-pac-nombre').value.trim(),
    edad: document.getElementById('m-pac-edad').value,
    grupoSanguineo: document.getElementById('m-pac-sangre').value,
    diagnosticoPre: document.getElementById('m-pac-diag').value.trim(),
    alergias: document.getElementById('m-pac-alergias').value.trim()
  };
  if (!params.codigo || !params.nombre) { toast('Código y nombre son obligatorios', 'error'); return; }
  try {
    if (isEdit) {
      await API.put(`Pacientes/${params.codigo}`, params);
      toast('Paciente actualizado', 'success');
    } else {
      await API.post('Pacientes', params);
      toast('Paciente creado exitosamente', 'success');
    }
    closeTopModal();
    loadPacientes();
  } catch (e) { toast(e.message || 'Error al guardar', 'error'); }
}

async function editPaciente(codigo) {
  try {
    const p = await API.get(`Pacientes/${codigo}`);
    showModalPaciente(p);
  } catch (e) { toast(e.message, 'error'); }
}

function deletePaciente(codigo) {
  confirm(`¿Eliminar al paciente <strong>${codigo}</strong>?`, async () => {
    try {
      await API.delete(`Pacientes/${codigo}`);
      toast('Paciente eliminado', 'success');
      loadPacientes();
    } catch (e) { toast(e.message, 'error'); }
  });
}

// ═══════════════════════════════════════════════════════════
// CIRUJANOS
// ═══════════════════════════════════════════════════════════
async function loadCirujanos() {
  const tbody = document.getElementById('cirujanos-tbody');
  tbody.innerHTML = loadingRow(5);
  try {
    const data = await API.get('Cirujanos');
    tbody.innerHTML = data.length ? data.map(c => `
      <tr>
        <td><span class="cell-code">${c.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${c.nombre}</td>
        <td><span class="badge badge-mint">${c.especialidad || '—'}</span></td>
        <td style="font-family:var(--font-mono)">${c.anosExperiencia ?? '—'} años</td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="editCirujano('${c.codigo}')">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="deleteCirujano('${c.codigo}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(5, 'Sin cirujanos registrados');
    initTableSearch('search-cirujanos', 'cirujanos-tbody');
  } catch (e) { tbody.innerHTML = errorRow(5, e.message); }
}

function showModalCirujano(c = null) {
  const isEdit = !!c;
  showModal(`
    <div class="modal">
      <div class="modal-header">
        <span style="font-size:20px">🩺</span>
        <h3>${isEdit ? 'Editar Cirujano' : 'Nuevo Cirujano'}</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group">
            <label>Código *</label>
            <input id="m-cir-codigo" value="${c?.codigo||''}" ${isEdit?'readonly':''} placeholder="CIR-001">
          </div>
          <div class="form-group">
            <label>Nombre completo *</label>
            <input id="m-cir-nombre" value="${c?.nombre||''}" placeholder="Dr. Ana García">
          </div>
          <div class="form-group">
            <label>Especialidad</label>
            <input id="m-cir-especialidad" value="${c?.especialidad||''}" placeholder="Cardiología">
          </div>
          <div class="form-group">
            <label>Años de experiencia</label>
            <input id="m-cir-exp" type="number" value="${c?.anosExperiencia||''}" placeholder="10">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveCirujano(${isEdit})">
          ${isEdit ? '💾 Guardar' : '➕ Crear'}
        </button>
      </div>
    </div>
  `);
}

async function saveCirujano(isEdit) {
  const params = {
    codigo: document.getElementById('m-cir-codigo').value.trim(),
    nombre: document.getElementById('m-cir-nombre').value.trim(),
    especialidad: document.getElementById('m-cir-especialidad').value.trim(),
    anosExperiencia: document.getElementById('m-cir-exp').value
  };
  if (!params.codigo || !params.nombre) { toast('Código y nombre son obligatorios', 'error'); return; }
  try {
    if (isEdit) { await API.put(`Cirujanos/${params.codigo}`, params); toast('Cirujano actualizado', 'success'); }
    else { await API.post('Cirujanos', params); toast('Cirujano creado', 'success'); }
    closeTopModal(); loadCirujanos();
  } catch (e) { toast(e.message, 'error'); }
}

async function editCirujano(codigo) {
  try { const c = await API.get(`Cirujanos/${codigo}`); showModalCirujano(c); } catch (e) { toast(e.message,'error'); }
}

function deleteCirujano(codigo) {
  confirm(`¿Eliminar al cirujano <strong>${codigo}</strong>?`, async () => {
    try { await API.delete(`Cirujanos/${codigo}`); toast('Cirujano eliminado','success'); loadCirujanos(); } catch(e){toast(e.message,'error');}
  });
}

// ═══════════════════════════════════════════════════════════
// SALAS
// ═══════════════════════════════════════════════════════════
async function loadSalas() {
  const tbody = document.getElementById('salas-tbody');
  tbody.innerHTML = loadingRow(6);
  try {
    const data = await API.get('SalasQuirurgicas');
    tbody.innerHTML = data.length ? data.map(s => `
      <tr>
        <td><span class="cell-code">${s.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${s.numeroSala}</td>
        <td><span class="badge badge-info">${s.nivelEsterilidad || '—'}</span></td>
        <td><span class="badge ${s.disponible ? 'badge-success' : 'badge-danger'}">${s.disponible ? '✓ Disponible' : '✗ Ocupada'}</span></td>
        <td style="font-family:var(--font-mono);font-size:12px">${fmtDate(s.ultimaLimpieza)}</td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="editSala('${s.codigo}')">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="deleteSala('${s.codigo}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(6);
    initTableSearch('search-salas', 'salas-tbody');
  } catch (e) { tbody.innerHTML = errorRow(6, e.message); }
}

function showModalSala(s = null) {
  const isEdit = !!s;
  showModal(`
    <div class="modal">
      <div class="modal-header">
        <span style="font-size:20px">🏥</span>
        <h3>${isEdit ? 'Editar Sala' : 'Nueva Sala Quirúrgica'}</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group">
            <label>Código *</label>
            <input id="m-sal-codigo" value="${s?.codigo||''}" ${isEdit?'readonly':''} placeholder="SAL-001">
          </div>
          <div class="form-group">
            <label>Número de Sala *</label>
            <input id="m-sal-numero" value="${s?.numeroSala||''}" placeholder="Quirófano 1">
          </div>
          <div class="form-group">
            <label>Nivel de Esterilidad</label>
            <select id="m-sal-esterilidad">
              ${['Alto','Medio','Bajo'].map(n=>`<option ${s?.nivelEsterilidad===n?'selected':''}>${n}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Disponible</label>
            <select id="m-sal-disponible">
              <option value="true" ${s?.disponible===true?'selected':''}>Sí</option>
              <option value="false" ${s?.disponible===false?'selected':''}>No</option>
            </select>
          </div>
          <div class="form-group span-full">
            <label>Última Limpieza</label>
            <input id="m-sal-limpieza" type="datetime-local" value="${s?.ultimaLimpieza?s.ultimaLimpieza.slice(0,16):''}">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveSala(${isEdit})">
          ${isEdit ? '💾 Guardar' : '➕ Crear'}
        </button>
      </div>
    </div>
  `);
}

async function saveSala(isEdit) {
  const params = {
    codigo: document.getElementById('m-sal-codigo').value.trim(),
    numeroSala: document.getElementById('m-sal-numero').value.trim(),
    nivelEsterilidad: document.getElementById('m-sal-esterilidad').value,
    disponible: document.getElementById('m-sal-disponible').value === 'true',
    ultimaLimpieza: document.getElementById('m-sal-limpieza').value || null
  };
  if (!params.codigo || !params.numeroSala) { toast('Código y número de sala obligatorios', 'error'); return; }
  try {
    if (isEdit) { await API.put(`SalasQuirurgicas/${params.codigo}`, params); toast('Sala actualizada','success'); }
    else { await API.post('SalasQuirurgicas', params); toast('Sala creada','success'); }
    closeTopModal(); loadSalas();
  } catch(e) { toast(e.message,'error'); }
}

async function editSala(codigo) {
  try { const s = await API.get(`SalasQuirurgicas/${codigo}`); showModalSala(s); } catch(e){toast(e.message,'error');}
}
function deleteSala(codigo) {
  confirm(`¿Eliminar la sala <strong>${codigo}</strong>?`, async ()=>{
    try { await API.delete(`SalasQuirurgicas/${codigo}`); toast('Sala eliminada','success'); loadSalas(); } catch(e){toast(e.message,'error');}
  });
}

// ═══════════════════════════════════════════════════════════
// EQUIPOS
// ═══════════════════════════════════════════════════════════
async function loadEquipos() {
  const tbody = document.getElementById('equipos-tbody');
  tbody.innerHTML = loadingRow(6);
  try {
    const data = await API.get('EquiposMedicos');
    tbody.innerHTML = data.length ? data.map(e => `
      <tr>
        <td><span class="cell-code">${e.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${e.nombre}</td>
        <td>${e.fabricante || '—'}</td>
        <td><span class="badge ${e.estadoOperativo==='Operativo'?'badge-success':'badge-danger'}">${e.estadoOperativo||'—'}</span></td>
        <td style="font-family:var(--font-mono);font-size:12px">${fmtDate(e.ultimoMantenimiento)}</td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="editEquipo('${e.codigo}')">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="deleteEquipo('${e.codigo}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(6);
    initTableSearch('search-equipos', 'equipos-tbody');
  } catch(e) { tbody.innerHTML = errorRow(6, e.message); }
}

function showModalEquipo(eq = null) {
  const isEdit = !!eq;
  showModal(`
    <div class="modal">
      <div class="modal-header">
        <span style="font-size:20px">🔧</span>
        <h3>${isEdit?'Editar Equipo':'Nuevo Equipo Médico'}</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-eq-codigo" value="${eq?.codigo||''}" ${isEdit?'readonly':''} placeholder="EQ-001"></div>
          <div class="form-group"><label>Nombre *</label><input id="m-eq-nombre" value="${eq?.nombre||''}" placeholder="Monitor cardíaco"></div>
          <div class="form-group"><label>Fabricante</label><input id="m-eq-fab" value="${eq?.fabricante||''}" placeholder="Philips"></div>
          <div class="form-group"><label>Estado Operativo</label>
            <select id="m-eq-estado">
              ${['Operativo','En mantenimiento','Fuera de servicio'].map(o=>`<option ${eq?.estadoOperativo===o?'selected':''}>${o}</option>`).join('')}
            </select>
          </div>
          <div class="form-group span-full"><label>Último Mantenimiento</label>
            <input id="m-eq-mantenimiento" type="date" value="${eq?.ultimoMantenimiento?eq.ultimoMantenimiento.slice(0,10):''}">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveEquipo(${isEdit})">${isEdit?'💾 Guardar':'➕ Crear'}</button>
      </div>
    </div>
  `);
}

async function saveEquipo(isEdit) {
  const params = {
    codigo: document.getElementById('m-eq-codigo').value.trim(),
    nombre: document.getElementById('m-eq-nombre').value.trim(),
    fabricante: document.getElementById('m-eq-fab').value.trim(),
    estadoOperativo: document.getElementById('m-eq-estado').value,
    ultimoMantenimiento: document.getElementById('m-eq-mantenimiento').value||null
  };
  if (!params.codigo||!params.nombre){toast('Código y nombre obligatorios','error');return;}
  try {
    if(isEdit){await API.put(`EquiposMedicos/${params.codigo}`,params);toast('Equipo actualizado','success');}
    else{await API.post('EquiposMedicos',params);toast('Equipo creado','success');}
    closeTopModal();loadEquipos();
  }catch(e){toast(e.message,'error');}
}
async function editEquipo(c){try{const e=await API.get(`EquiposMedicos/${c}`);showModalEquipo(e);}catch(e){toast(e.message,'error');}}
function deleteEquipo(c){confirm(`¿Eliminar equipo <strong>${c}</strong>?`,async()=>{try{await API.delete(`EquiposMedicos/${c}`);toast('Eliminado','success');loadEquipos();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// PROCEDIMIENTOS
// ═══════════════════════════════════════════════════════════
async function loadProcedimientos() {
  const tbody = document.getElementById('proc-tbody');
  tbody.innerHTML = loadingRow(8);
  try {
    const data = await API.get('ProcedimientosQuirurgicos');
    tbody.innerHTML = data.length ? data.map(p => `
      <tr>
        <td><span class="cell-code">${p.codigo}</span></td>
        <td>${p.nombrePaciente||'—'}</td>
        <td>${p.numeroSala||'—'}</td>
        <td style="font-family:var(--font-mono);font-size:11px">${fmtTime(p.horaInicio)}</td>
        <td style="font-family:var(--font-mono);font-size:11px">${fmtTime(p.horaFin)}</td>
        <td>${badgeProcedimiento(p.estadoProcedimiento)}</td>
        <td>${badgePrioridad(p.prioridad)}</td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="editProcedimiento('${p.codigo}')">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="deleteProcedimiento('${p.codigo}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(8);
    initTableSearch('search-proc', 'proc-tbody');
  } catch(e) { tbody.innerHTML = errorRow(8, e.message); }
}

async function showModalProcedimiento(proc = null) {
  const isEdit = !!proc;
  let pacientes = [], salas = [];
  try { [pacientes, salas] = await Promise.all([API.get('Pacientes'), API.get('SalasQuirurgicas')]); } catch{}

  showModal(`
    <div class="modal modal-lg">
      <div class="modal-header">
        <span style="font-size:20px">🔬</span>
        <h3>${isEdit?'Editar Procedimiento':'Nuevo Procedimiento Quirúrgico'}</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-pr-codigo" value="${proc?.codigo||''}" ${isEdit?'readonly':''} placeholder="PROC-001"></div>
          <div class="form-group"><label>Paciente *</label>
            <select id="m-pr-paciente">
              <option value="">-- Seleccionar --</option>
              ${pacientes.map(p=>`<option value="${p.codigo}" ${proc?.codigoPaciente===p.codigo?'selected':''}>${p.codigo} - ${p.nombre}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Sala *</label>
            <select id="m-pr-sala">
              <option value="">-- Seleccionar --</option>
              ${salas.map(s=>`<option value="${s.codigo}" ${proc?.codigoSala===s.codigo?'selected':''}>${s.codigo} - ${s.numeroSala}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Prioridad (1-10)</label>
            <input id="m-pr-prioridad" type="number" min="1" max="10" value="${proc?.prioridad||5}">
          </div>
          <div class="form-group"><label>Hora Inicio</label>
            <input id="m-pr-inicio" type="datetime-local" value="${proc?.horaInicio?proc.horaInicio.slice(0,16):''}">
          </div>
          <div class="form-group"><label>Hora Fin</label>
            <input id="m-pr-fin" type="datetime-local" value="${proc?.horaFin?proc.horaFin.slice(0,16):''}">
          </div>
          <div class="form-group span-full"><label>Estado</label>
            <select id="m-pr-estado">
              ${['Programado','En curso','Completado','Cancelado'].map(e=>`<option ${proc?.estadoProcedimiento===e?'selected':''}>${e}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveProcedimiento(${isEdit})">${isEdit?'💾 Guardar':'➕ Crear'}</button>
      </div>
    </div>
  `);
}

async function saveProcedimiento(isEdit) {
  const params = {
    codigo: document.getElementById('m-pr-codigo').value.trim(),
    codigoPaciente: document.getElementById('m-pr-paciente').value,
    codigoSala: document.getElementById('m-pr-sala').value,
    prioridad: document.getElementById('m-pr-prioridad').value,
    horaInicio: document.getElementById('m-pr-inicio').value||null,
    horaFin: document.getElementById('m-pr-fin').value||null,
    estadoProcedimiento: document.getElementById('m-pr-estado').value
  };
  if(!params.codigo){toast('Código obligatorio','error');return;}
  try {
    if(isEdit){await API.put(`ProcedimientosQuirurgicos/${params.codigo}`,params);toast('Procedimiento actualizado','success');}
    else{await API.post('ProcedimientosQuirurgicos',params);toast('Procedimiento creado','success');}
    closeTopModal();loadProcedimientos();
  }catch(e){toast(e.message,'error');}
}
async function editProcedimiento(c){try{const p=await API.get(`ProcedimientosQuirurgicos/${c}`);showModalProcedimiento(p);}catch(e){toast(e.message,'error');}}
function deleteProcedimiento(c){confirm(`¿Eliminar procedimiento <strong>${c}</strong>?`,async()=>{try{await API.delete(`ProcedimientosQuirurgicos/${c}`);toast('Eliminado','success');loadProcedimientos();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// PROGRAMACION
// ═══════════════════════════════════════════════════════════
async function loadProgramacion() {
  const tbody = document.getElementById('prog-tbody');
  tbody.innerHTML = loadingRow(9);
  try {
    const data = await API.get('ProgramacionCirugia');
    tbody.innerHTML = data.length ? data.map(p => {
      const estMap = {Solicitada:'info',Aprobada:'success',Rechazada:'danger'};
      return `
      <tr>
        <td><span class="cell-code">${p.codigo}</span></td>
        <td>${p.nombrePaciente||'—'}</td>
        <td>${p.nombreCirujano||'—'}</td>
        <td>${p.numeroSala||'—'}</td>
        <td>${p.tipoCirugia||'—'}</td>
        <td style="font-family:var(--font-mono);font-size:11px">${fmtTime(p.horaInicioEstimada)}</td>
        <td>${badgePrioridad(p.prioridad)}</td>
        <td><span class="badge badge-${estMap[p.estadoProgramacion]||'neutral'}">${p.estadoProgramacion||'—'}</span></td>
        <td>
          <div class="action-cell">
            ${p.estadoProgramacion==='Solicitada'?`
              <button class="btn btn-secondary btn-sm" onclick="cambiarEstadoProg('${p.codigo}','Aprobada')" title="Aprobar">✅</button>
              <button class="btn btn-danger btn-sm" onclick="cambiarEstadoProg('${p.codigo}','Rechazada')" title="Rechazar">❌</button>
            `:''}
            <button class="btn btn-danger btn-sm" onclick="deleteProgramacion('${p.codigo}')">🗑</button>
          </div>
        </td>
      </tr>`;
    }).join('') : emptyRow(9);
    initTableSearch('search-prog','prog-tbody');
  } catch(e) { tbody.innerHTML = errorRow(9, e.message); }
}

async function cambiarEstadoProg(codigo, nuevoEstado) {
  try {
    await API.put(`ProgramacionCirugia/${codigo}/estado`, { estadoProgramacion: nuevoEstado });
    toast(`Cirugía ${nuevoEstado.toLowerCase()}`, nuevoEstado==='Aprobada'?'success':'warning');
    loadProgramacion();
  } catch(e) { toast(e.message,'error'); }
}

async function showModalProgramacion() {
  let pacientes=[], salas=[], cirujanos=[];
  try { [pacientes,salas,cirujanos] = await Promise.all([API.get('Pacientes'),API.get('SalasQuirurgicas'),API.get('Cirujanos')]); } catch{}
  showModal(`
    <div class="modal modal-lg">
      <div class="modal-header">
        <span style="font-size:20px">📅</span>
        <h3>Solicitar Cirugía</h3>
        <button class="close-btn" onclick="closeTopModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-pg-codigo" placeholder="PROG-001"></div>
          <div class="form-group"><label>Tipo de Cirugía</label><input id="m-pg-tipo" placeholder="Apendicectomía"></div>
          <div class="form-group"><label>Paciente *</label>
            <select id="m-pg-paciente"><option value="">-- Seleccionar --</option>${pacientes.map(p=>`<option value="${p.codigo}">${p.codigo} - ${p.nombre}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Cirujano Solicitante *</label>
            <select id="m-pg-cirujano"><option value="">-- Seleccionar --</option>${cirujanos.map(c=>`<option value="${c.codigo}">${c.codigo} - ${c.nombre}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Sala</label>
            <select id="m-pg-sala"><option value="">-- Seleccionar --</option>${salas.map(s=>`<option value="${s.codigo}">${s.codigo} - ${s.numeroSala}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Prioridad (1-10)</label><input id="m-pg-prioridad" type="number" min="1" max="10" value="5"></div>
          <div class="form-group"><label>Hora Inicio Estimada</label><input id="m-pg-inicio" type="datetime-local"></div>
          <div class="form-group"><label>Hora Fin Estimada</label><input id="m-pg-fin" type="datetime-local"></div>
          <div class="form-group span-full"><label>Observaciones</label><textarea id="m-pg-obs" placeholder="Notas adicionales..."></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveProgramacion()">📅 Solicitar</button>
      </div>
    </div>
  `);
}

async function saveProgramacion() {
  const params = {
    codigo: document.getElementById('m-pg-codigo').value.trim(),
    tipoCirugia: document.getElementById('m-pg-tipo').value.trim(),
    codigoPaciente: document.getElementById('m-pg-paciente').value,
    codigoCirujanoSolicitante: document.getElementById('m-pg-cirujano').value,
    codigoSala: document.getElementById('m-pg-sala').value,
    prioridad: document.getElementById('m-pg-prioridad').value,
    horaInicioEstimada: document.getElementById('m-pg-inicio').value||null,
    horaFinEstimada: document.getElementById('m-pg-fin').value||null,
    observaciones: document.getElementById('m-pg-obs').value.trim()
  };
  if(!params.codigo){toast('Código obligatorio','error');return;}
  try { await API.post('ProgramacionCirugia',params); toast('Cirugía solicitada','success'); closeTopModal(); loadProgramacion(); }
  catch(e){toast(e.message,'error');}
}
function deleteProgramacion(c){confirm(`¿Eliminar programación <strong>${c}</strong>?`,async()=>{try{await API.delete(`ProgramacionCirugia/${c}`);toast('Eliminada','success');loadProgramacion();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// INVENTARIO
// ═══════════════════════════════════════════════════════════
async function loadInventario() {
  const tbody = document.getElementById('inv-tbody');
  tbody.innerHTML = loadingRow(7);
  try {
    const data = await API.get('InventarioInsumos');
    tbody.innerHTML = data.length ? data.map(i => {
      const pct = i.cantidadMinima > 0 ? Math.min(Math.round((i.cantidadActual/i.cantidadMinima)*100),100) : 100;
      const color = pct < 50 ? 'var(--danger)' : pct < 80 ? 'var(--warning)' : 'var(--success)';
      return `
      <tr>
        <td><span class="cell-code">${i.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${i.nombre}</td>
        <td style="font-family:var(--font-mono)">${i.cantidadActual} ${i.unidadMedida||''}</td>
        <td style="font-family:var(--font-mono)">${i.cantidadMinima} ${i.unidadMedida||''}</td>
        <td style="min-width:100px">
          <div style="font-family:var(--font-mono);font-size:11px;margin-bottom:3px">${pct}%</div>
          <div class="stock-bar"><div class="stock-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        </td>
        <td><span class="badge ${i.alerta==='Reponer'?'badge-danger':'badge-success'}">${i.alerta}</span></td>
        <td>
          <div class="action-cell">
            <button class="btn btn-secondary btn-sm" onclick="registrarConsumo('${i.codigo}')">📦 Consumo</button>
            <button class="btn btn-danger btn-sm" onclick="deleteInsumo('${i.codigo}')">🗑</button>
          </div>
        </td>
      </tr>`;
    }).join('') : emptyRow(7);
    initTableSearch('search-inv','inv-tbody');

    const alertas = data.filter(i=>i.alerta==='Reponer').length;
    const banner = document.getElementById('inv-alert-banner');
    if(alertas>0){
      banner.innerHTML = `⚠️ ${alertas} insumo(s) requieren reposición urgente`;
      banner.style.display = 'flex';
    } else { banner.style.display = 'none'; }
  } catch(e) { tbody.innerHTML = errorRow(7, e.message); }
}

function registrarConsumo(codigo) {
  showModal(`
    <div class="modal modal-sm">
      <div class="modal-header"><span style="font-size:20px">📦</span><h3>Registrar Consumo</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="form-group" style="margin-bottom:12px">
          <label>Insumo</label>
          <input value="${codigo}" readonly style="opacity:0.7">
        </div>
        <div class="form-group">
          <label>Cantidad consumida</label>
          <input id="m-cons-cantidad" type="number" min="1" placeholder="10">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveConsumo('${codigo}')">📦 Registrar</button>
      </div>
    </div>
  `);
}

async function saveConsumo(codigo) {
  const cantidad = document.getElementById('m-cons-cantidad').value;
  if(!cantidad||cantidad<1){toast('Cantidad inválida','error');return;}
  try {
    await API.post('InventarioInsumos/consumo', { codigoInsumo: codigo, cantidad: parseInt(cantidad) });
    toast('Consumo registrado','success'); closeTopModal(); loadInventario();
  } catch(e){toast(e.message,'error');}
}

async function showModalInsumo() {
  showModal(`
    <div class="modal">
      <div class="modal-header"><span style="font-size:20px">🧪</span><h3>Nuevo Insumo</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-ins-codigo" placeholder="INS-001"></div>
          <div class="form-group"><label>Nombre *</label><input id="m-ins-nombre" placeholder="Guantes látex"></div>
          <div class="form-group"><label>Unidad Medida</label><input id="m-ins-um" placeholder="unidad"></div>
          <div class="form-group"><label>Cantidad Actual</label><input id="m-ins-actual" type="number" value="0"></div>
          <div class="form-group"><label>Cantidad Mínima</label><input id="m-ins-min" type="number" value="10"></div>
          <div class="form-group"><label>Cantidad Necesaria</label><input id="m-ins-nec" type="number" value="0"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveInsumo()">➕ Crear</button>
      </div>
    </div>
  `);
}

async function saveInsumo() {
  const params = {
    codigo: document.getElementById('m-ins-codigo').value.trim(),
    nombre: document.getElementById('m-ins-nombre').value.trim(),
    unidadMedida: document.getElementById('m-ins-um').value.trim(),
    cantidadActual: parseInt(document.getElementById('m-ins-actual').value),
    cantidadMinima: parseInt(document.getElementById('m-ins-min').value),
    cantidadNecesaria: parseInt(document.getElementById('m-ins-nec').value)
  };
  if(!params.codigo||!params.nombre){toast('Código y nombre obligatorios','error');return;}
  try { await API.post('InventarioInsumos',params); toast('Insumo creado','success'); closeTopModal(); loadInventario(); }
  catch(e){toast(e.message,'error');}
}
function deleteInsumo(c){confirm(`¿Eliminar insumo <strong>${c}</strong>?`,async()=>{try{await API.delete(`InventarioInsumos/${c}`);toast('Eliminado','success');loadInventario();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// ROLES QUIRÚRGICOS
// ═══════════════════════════════════════════════════════════
async function loadRoles() {
  const tbody = document.getElementById('roles-tbody');
  tbody.innerHTML = loadingRow(5);
  try {
    const data = await API.get('RolesQuirurgicos');
    tbody.innerHTML = data.length ? data.map(r => `
      <tr>
        <td><span class="cell-code">${r.codigo}</span></td>
        <td><span class="cell-code">${r.codigoProcedimiento}</span></td>
        <td>${r.nombreCirujano||'—'} <span style="font-size:11px;color:var(--text-muted)">(${r.codigoCirujano})</span></td>
        <td><span class="badge badge-info">${r.rol||'—'}</span></td>
        <td><button class="btn btn-danger btn-sm" onclick="deleteRol('${r.codigo}')">🗑</button></td>
      </tr>
    `).join('') : emptyRow(5);
    initTableSearch('search-roles','roles-tbody');
  } catch(e) { tbody.innerHTML = errorRow(5, e.message); }
}

async function showModalRol() {
  let procedimientos=[], cirujanos=[];
  try { [procedimientos,cirujanos] = await Promise.all([API.get('ProcedimientosQuirurgicos'),API.get('Cirujanos')]); } catch{}
  showModal(`
    <div class="modal">
      <div class="modal-header"><span style="font-size:20px">👥</span><h3>Asignar Rol Quirúrgico</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-rol-codigo" placeholder="ROL-001"></div>
          <div class="form-group"><label>Rol *</label>
            <select id="m-rol-rol">
              ${['Cirujano Principal','Primer Ayudante','Segundo Ayudante','Anestesiólogo','Instrumentista','Circulante'].map(r=>`<option>${r}</option>`).join('')}
            </select>
          </div>
          <div class="form-group span-full"><label>Procedimiento</label>
            <select id="m-rol-proc"><option value="">-- Seleccionar --</option>${procedimientos.map(p=>`<option value="${p.codigo}">${p.codigo} - ${p.nombrePaciente}</option>`).join('')}</select>
          </div>
          <div class="form-group span-full"><label>Cirujano</label>
            <select id="m-rol-cir"><option value="">-- Seleccionar --</option>${cirujanos.map(c=>`<option value="${c.codigo}">${c.codigo} - ${c.nombre}</option>`).join('')}</select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveRol()">➕ Asignar</button>
      </div>
    </div>
  `);
}

async function saveRol() {
  const params = {
    codigo: document.getElementById('m-rol-codigo').value.trim(),
    rol: document.getElementById('m-rol-rol').value,
    codigoProcedimiento: document.getElementById('m-rol-proc').value,
    codigoCirujano: document.getElementById('m-rol-cir').value
  };
  if(!params.codigo){toast('Código obligatorio','error');return;}
  try { await API.post('RolesQuirurgicos',params); toast('Rol asignado','success'); closeTopModal(); loadRoles(); }
  catch(e){toast(e.message,'error');}
}
function deleteRol(c){confirm(`¿Eliminar rol <strong>${c}</strong>?`,async()=>{try{await API.delete(`RolesQuirurgicos/${c}`);toast('Eliminado','success');loadRoles();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// TIMELINE
// ═══════════════════════════════════════════════════════════
async function loadTimeline() {
  const container = document.getElementById('timeline-list');
  container.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted)"><span class="loading-spinner"></span> Cargando...</div>`;
  try {
    const data = await API.get('TimelineIncidencias');
    const icons = { Inicio:'🟢', Fin:'🔴', Incidencia:'⚠️', Nota:'📝' };
    const colors = { Inicio:'var(--success)', Fin:'var(--danger)', Incidencia:'var(--warning)', Nota:'var(--accent)' };
    container.innerHTML = data.length ? data.map(t => `
      <div class="timeline-item">
        <div class="timeline-dot" style="background:${colors[t.tipo]||'var(--bg-elevated)'}20;border-color:${colors[t.tipo]||'var(--border)'}">
          <span>${icons[t.tipo]||'📌'}</span>
        </div>
        <div class="timeline-content">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            <span class="timeline-title">${t.tipo} — <span class="cell-code">${t.codigoProcedimiento}</span></span>
          </div>
          <div class="timeline-meta">${fmtTime(t.timestamp)} · ${t.usuarioRegistra||'—'}</div>
          <div class="timeline-desc">${t.descripcion||''}</div>
        </div>
        <div style="display:flex;gap:5px">
          <button class="btn btn-danger btn-sm" onclick="deleteTimeline('${t.codigo}')">🗑</button>
        </div>
      </div>
    `).join('') : `<div class="empty-state"><div class="empty-icon">📋</div><p>Sin eventos en el timeline</p></div>`;
  } catch(e) { container.innerHTML = `<p style="color:var(--danger);padding:20px">${e.message}</p>`; }
}

async function showModalTimeline() {
  let procedimientos=[];
  try { procedimientos = await API.get('ProcedimientosQuirurgicos'); } catch{}
  showModal(`
    <div class="modal">
      <div class="modal-header"><span style="font-size:20px">📋</span><h3>Nueva Incidencia</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-tl-codigo" placeholder="TL-001"></div>
          <div class="form-group"><label>Tipo</label>
            <select id="m-tl-tipo">
              <option>Inicio</option><option>Fin</option><option>Incidencia</option><option>Nota</option>
            </select>
          </div>
          <div class="form-group span-full"><label>Procedimiento</label>
            <select id="m-tl-proc"><option value="">-- Seleccionar --</option>${procedimientos.map(p=>`<option value="${p.codigo}">${p.codigo} - ${p.nombrePaciente}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Timestamp</label><input id="m-tl-ts" type="datetime-local"></div>
          <div class="form-group"><label>Usuario que registra</label><input id="m-tl-user" placeholder="Dr. García"></div>
          <div class="form-group span-full"><label>Descripción</label><textarea id="m-tl-desc" placeholder="Descripción del evento..."></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveTimeline()">➕ Registrar</button>
      </div>
    </div>
  `);
}

async function saveTimeline() {
  const params = {
    codigo: document.getElementById('m-tl-codigo').value.trim(),
    tipo: document.getElementById('m-tl-tipo').value,
    codigoProcedimiento: document.getElementById('m-tl-proc').value,
    timestamp: document.getElementById('m-tl-ts').value||null,
    usuarioRegistra: document.getElementById('m-tl-user').value.trim(),
    descripcion: document.getElementById('m-tl-desc').value.trim()
  };
  if(!params.codigo){toast('Código obligatorio','error');return;}
  try { await API.post('TimelineIncidencias',params); toast('Incidencia registrada','success'); closeTopModal(); loadTimeline(); }
  catch(e){toast(e.message,'error');}
}
function deleteTimeline(c){confirm(`¿Eliminar evento <strong>${c}</strong>?`,async()=>{try{await API.delete(`TimelineIncidencias/${c}`);toast('Eliminado','success');loadTimeline();}catch(e){toast(e.message,'error');}});}

// ═══════════════════════════════════════════════════════════
// FALLECIMIENTOS
// ═══════════════════════════════════════════════════════════
async function loadFallecimientos() {
  const tbody = document.getElementById('fall-tbody');
  tbody.innerHTML = loadingRow(7);
  try {
    const data = await API.get('RegistrosFallecimiento');
    tbody.innerHTML = data.length ? data.map(r => `
      <tr>
        <td><span class="cell-code">${r.codigo}</span></td>
        <td style="font-weight:500;color:var(--text-primary)">${r.nombrePaciente||'—'}</td>
        <td><span class="cell-code">${r.codigoProcedimiento}</span></td>
        <td style="font-family:var(--font-mono);font-size:11px">${fmtTime(r.fechaHoraFallecimiento)}</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis">${r.causaFallecimiento||'—'}</td>
        <td>${badgeEstadoLegal(r.estadoLegal)}</td>
        <td>
          <div class="action-cell">
            ${r.estadoLegal==='Pendiente'?`<button class="btn btn-secondary btn-sm" onclick="legalizarFallecimiento('${r.codigo}')">📄 Legalizar</button>`:''}
          </div>
        </td>
      </tr>
    `).join('') : emptyRow(7, 'Sin registros de fallecimiento');
    initTableSearch('search-fall','fall-tbody');
  } catch(e) { tbody.innerHTML = errorRow(7, e.message); }
}

async function showModalFallecimiento() {
  let procedimientos=[];
  try { procedimientos = await API.get('ProcedimientosQuirurgicos'); } catch{}
  showModal(`
    <div class="modal">
      <div class="modal-header"><span style="font-size:20px">📋</span><h3>Registrar Fallecimiento</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="alert-banner alert-danger" style="margin-bottom:16px">⚠️ Este registro es de carácter legal. Verifique todos los datos antes de guardar.</div>
        <div class="form-grid">
          <div class="form-group"><label>Código *</label><input id="m-fl-codigo" placeholder="FALL-001"></div>
          <div class="form-group"><label>Procedimiento *</label>
            <select id="m-fl-proc"><option value="">-- Seleccionar --</option>${procedimientos.map(p=>`<option value="${p.codigo}">${p.codigo} - ${p.nombrePaciente}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Fecha y Hora</label><input id="m-fl-fecha" type="datetime-local"></div>
          <div class="form-group"><label>Usuario que registra</label><input id="m-fl-user" placeholder="Dr. Médico"></div>
          <div class="form-group span-full"><label>Causa de Fallecimiento</label><textarea id="m-fl-causa" placeholder="Causa médica..."></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-danger" onclick="saveFallecimiento()">📋 Registrar</button>
      </div>
    </div>
  `);
}

async function saveFallecimiento() {
  const params = {
    codigo: document.getElementById('m-fl-codigo').value.trim(),
    codigoProcedimiento: document.getElementById('m-fl-proc').value,
    fechaHoraFallecimiento: document.getElementById('m-fl-fecha').value||null,
    usuarioRegistra: document.getElementById('m-fl-user').value.trim(),
    causaFallecimiento: document.getElementById('m-fl-causa').value.trim()
  };
  if(!params.codigo){toast('Código obligatorio','error');return;}
  try { await API.post('RegistrosFallecimiento',params); toast('Registro creado','success'); closeTopModal(); loadFallecimientos(); }
  catch(e){toast(e.message,'error');}
}

function legalizarFallecimiento(codigo) {
  showModal(`
    <div class="modal modal-sm">
      <div class="modal-header"><span style="font-size:20px">📄</span><h3>Legalizar Fallecimiento</h3><button class="close-btn" onclick="closeTopModal()">✕</button></div>
      <div class="modal-body">
        <div class="form-group"><label>Número de Acta Legal *</label><input id="m-leg-acta" placeholder="ACTA-2026-001"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeTopModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="saveLegalizacion('${codigo}')">📄 Confirmar</button>
      </div>
    </div>
  `);
}

async function saveLegalizacion(codigo) {
  const acta = document.getElementById('m-leg-acta').value.trim();
  if(!acta){toast('Número de acta obligatorio','error');return;}
  try {
    await API.post(`RegistrosFallecimiento/${codigo}/legalizacion`, { numeroActaLegal: acta });
    toast('Fallecimiento legalizado','success'); closeTopModal(); loadFallecimientos();
  } catch(e){toast(e.message,'error');}
}

// ═══════════════════════════════════════════════════════════
// MIS
// ═══════════════════════════════════════════════════════════
async function loadMIS() {
  switchMISTab('uc01');
}

async function switchMISTab(tab) {
  document.querySelectorAll('#page-mis .tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`)?.classList.add('active');

  const container = document.getElementById('mis-content');
  container.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted)"><span class="loading-spinner"></span> Cargando consulta...</div>`;

  const endpoints = {
    uc01: { url: 'Mis/uc01-cirugia-electiva-programada', title: 'UC01 — Cirugía Electiva Programada' },
    uc02: { url: 'Mis/uc02-entradas-a-quirofano', title: 'UC02 — Entradas a Quirófano' },
    uc03: { url: 'Mis/uc03-asignacion-roles', title: 'UC03 — Asignación de Roles' },
    uc04: { url: 'Mis/uc04-uso-equipos', title: 'UC04 — Uso de Equipos' },
    uc05: { url: 'Mis/uc05-timeline-cirugia', title: 'UC05 — Timeline de Cirugía' },
    uc06: { url: 'Mis/uc06-salida-de-quirofano', title: 'UC06 — Salida de Quirófano' },
    uc07: { url: 'Mis/uc07-duracion-procedimientos', title: 'UC07 — Duración de Procedimientos' },
    uc08: { url: 'Mis/uc08-uso-insumos-cirugia', title: 'UC08 — Uso de Insumos' },
    uc09: { url: 'Mis/uc09-fallecimiento-en-quirofano', title: 'UC09 — Fallecimiento en Quirófano' },
    uc10: { url: 'Mis/uc10-cirugias-completadas', title: 'UC10 — Cirugías Completadas' }
  };

  const cfg = endpoints[tab];
  if(!cfg){ container.innerHTML = '<p style="color:var(--text-muted);padding:20px">Tab no disponible</p>'; return; }

  try {
    const data = await API.get(cfg.url);
    container.innerHTML = renderGenericTable(data, cfg.title);
  } catch(e) {
    container.innerHTML = `<div class="alert-banner alert-danger">${e.message || 'Error al cargar consulta'}</div>`;
  }
}

// ═══════════════════════════════════════════════════════════
// CONSULTAS GENÉRICAS
// ═══════════════════════════════════════════════════════════
async function loadConsultas() {
  // load default CG01
  runConsulta('cg01-listado-procedimientos-paciente-sala');
}

async function runConsulta(cg) {
  document.querySelectorAll('#page-consultas .tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-cg="${cg}"]`)?.classList.add('active');

  const container = document.getElementById('cg-content');
  container.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted)"><span class="loading-spinner"></span> Ejecutando consulta...</div>`;

  try {
    const data = await API.get(`ConsultasGenericas/${cg}`);
    const titles = {
      'cg01-listado-procedimientos-paciente-sala': 'CG01 — Procedimientos por Paciente y Sala',
      'cg02-count-procedimientos-por-estado': 'CG02 — Conteo por Estado',
      'cg03-promedio-experiencia-por-especialidad': 'CG03 — Promedio Experiencia por Especialidad',
      'cg04-salas-disponibles': 'CG04 — Salas Disponibles',
      'cg05-insumos-bajo-stock': 'CG05 — Insumos Bajo Stock',
      'cg06-cirujanos-por-especialidad': 'CG06 — Cirujanos por Especialidad',
      'cg07-procedimientos-por-sala': 'CG07 — Procedimientos por Sala',
      'cg08-fallecidos-mes': 'CG08 — Fallecidos este Mes'
    };
    container.innerHTML = renderGenericTable(data, titles[cg]||cg);
  } catch(e) {
    container.innerHTML = `<div class="alert-banner alert-danger">${e.message || 'Error al ejecutar consulta'}</div>`;
  }
}

// ─── Render generic table ─────────────────────────────────────────────────────
function renderGenericTable(data, title = '') {
  if (!data || !data.length) return `<div class="empty-state"><div class="empty-icon">📊</div><p>Sin resultados</p></div>`;
  const cols = Object.keys(data[0]);
  return `
    <div class="table-card">
      <div class="table-header">
        <h3>${title}</h3>
        <span style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted)">${data.length} registros</span>
      </div>
      <table class="data-table">
        <thead><tr>${cols.map(c=>`<th>${formatHeader(c)}</th>`).join('')}</tr></thead>
        <tbody>${data.map(row=>`<tr>${cols.map(c=>`<td>${formatCell(row[c])}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function formatHeader(key) {
  return key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase());
}

function formatCell(v) {
  if(v===null||v===undefined) return '<span style="color:var(--text-dim)">—</span>';
  if(typeof v === 'boolean') return v ? '<span class="badge badge-success">Sí</span>' : '<span class="badge badge-neutral">No</span>';
  if(typeof v === 'string' && v.match(/^\d{4}-\d{2}-\d{2}/)) return fmtTime(v);
  return v;
}

// ─── Table helpers ─────────────────────────────────────────────────────────────
function loadingRow(cols) {
  return `<tr class="loading-row"><td colspan="${cols}"><span class="loading-spinner"></span> Cargando...</td></tr>`;
}

function emptyRow(cols, msg='Sin registros') {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:40px;color:var(--text-muted)">${msg}</td></tr>`;
}

function errorRow(cols, msg='Error al cargar') {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:40px;color:var(--danger)">⚠️ ${msg}</td></tr>`;
}
