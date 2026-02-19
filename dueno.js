/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - DUENO SCREEN CONTROLLER (COMPLETO)
═══════════════════════════════════════════════════════════════ */

const DuenoScreen = (() => {
  // Estado
  let user = null;
  let charts = {};
  let datosLiquidacion = null;
  
  const TABS = ['overview', 'aprobar', 'liquidacion', 'empleados', 'precios', 'produccion'];

  // ═══════════════════════════════════════════════════════════
  // INICIALIZACIÓN
  // ═══════════════════════════════════════════════════════════

  async function init(usuario) {
    user = usuario;
    
    UI.showScreen('screen-dueno');
    document.getElementById('dueno-nombre').textContent = user.nombre;
    UI.loading(true);
    
    try {
      const hoy = new Date();
      const lunes = new Date(hoy);
      lunes.setDate(hoy.getDate() - hoy.getDay() + 1);
      const sabado = new Date(lunes);
      sabado.setDate(lunes.getDate() + 5);
      
      document.getElementById('liq-desde').value = UI.formatDate(lunes);
      document.getElementById('liq-hasta').value = UI.formatDate(sabado);
      document.getElementById('prod-desde').value = UI.formatDate(new Date(hoy.getTime() - 7 * 24 * 60 * 60 * 1000));
      document.getElementById('prod-hasta').value = UI.formatDate(hoy);
      
      await cargarOverview();
      await cargarAprobaciones();
      await cargarEmpleados();
      await cargarPrecios();
      await cargarMovimientos();
      
    } catch (error) {
      console.error('Error inicializando DuenoScreen:', error);
      UI.showToast('Error al cargar datos', 'error');
    }
    
    UI.loading(false);
  }

  function tab(tabName, btn) {
    document.querySelectorAll('#screen-dueno .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    document.querySelectorAll('#screen-dueno .tab-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`dueno-tab-${tabName}`).classList.add('active');
    
    switch(tabName) {
      case 'overview': cargarOverview(); break;
      case 'aprobar': cargarAprobaciones(); break;
      case 'empleados': cargarEmpleados(); break;
      case 'precios': cargarPrecios(); break;
      case 'produccion': cargarProduccion(); break;
    }
  }

  // ═══════════════════════════════════════════════════════════
  // OVERVIEW
  // ═══════════════════════════════════════════════════════════

  async function cargarOverview() {
    try {
      const hoy = new Date();
      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      const hoyStr = hoy.toISOString().split('T')[0];
      
      const [
        { count: hoyCount },
        { count: mesCount },
        { count: pendCount },
        { count: empCount },
        { data: totalData }
      ] = await Promise.all([
        DB.get().from('carga_rollos').select('id', { count: 'exact', head: true })
          .gte('fecha_carga', hoyStr).eq('estado', 'aprobado'),
        DB.get().from('carga_rollos').select('id', { count: 'exact', head: true })
          .gte('fecha_carga', inicioMes.toISOString()).eq('estado', 'aprobado'),
        DB.get().from('carga_rollos').select('id', { count: 'exact', head: true })
          .eq('estado', 'pendiente'),
        DB.get().from('empleados').select('id', { count: 'exact', head: true })
          .eq('activo', 'SI'),
        DB.get().from('carga_rollos').select('*, precios(*)')
          .eq('estado', 'aprobado')
          .gte('fecha_carga', inicioMes.toISOString())
      ]);
      
      document.getElementById('dueno-hoy').textContent = hoyCount || 0;
      document.getElementById('dueno-mes').textContent = mesCount || 0;
      document.getElementById('dueno-pend').textContent = pendCount || 0;
      document.getElementById('dueno-emps').textContent = empCount || 0;
      
      const total = totalData?.reduce((sum, r) => sum + (r.precios?.precio_base || 0), 0) || 0;
      document.getElementById('dueno-total').textContent = UI.formatMoney(total);
      
      await cargarGraficosOverview(inicioMes);
      await cargarAlertas();
      
    } catch (error) {
      console.error('Error cargando overview:', error);
    }
  }

  async function cargarGraficosOverview(inicioMes) {
    try {
      const [{ data: porTam }, { data: porEmp }] = await Promise.all([
        DB.get().from('carga_rollos').select('precios(tamano)').eq('estado', 'aprobado').gte('fecha_carga', inicioMes.toISOString()),
        DB.get().from('carga_rollos').select('empleados!empleado_id(nombre)').eq('estado', 'aprobado').gte('fecha_carga', inicioMes.toISOString())
      ]);
      
      const tamCount = {};
      porTam?.forEach(r => {
        const t = r.precios?.tamano || 'Sin tamaño';
        tamCount[t] = (tamCount[t] || 0) + 1;
      });
      
      const empCount = {};
      porEmp?.forEach(r => {
        const n = r.empleados?.nombre || 'Desconocido';
        empCount[n] = (empCount[n] || 0) + 1;
      });
      
      const colors = ['#F4D03F', '#E8674A', '#58D68D', '#5DADE2', '#AF7AC5', '#F39C12', '#1ABC9C'];
      
      if (charts.tam) charts.tam.destroy();
      if (charts.emp) charts.emp.destroy();
      
      const ctxTam = document.getElementById('chart-tamanos')?.getContext('2d');
      if (ctxTam) {
        charts.tam = new Chart(ctxTam, {
          type: 'doughnut',
          data: {
            labels: Object.keys(tamCount),
            datasets: [{ data: Object.values(tamCount), backgroundColor: colors, borderWidth: 0 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: '#5D6D7E', font: { size: 11 } } } }
          }
        });
      }
      
      const ctxEmp = document.getElementById('chart-empleados')?.getContext('2d');
      if (ctxEmp) {
        charts.emp = new Chart(ctxEmp, {
          type: 'bar',
          data: {
            labels: Object.keys(empCount),
            datasets: [{ data: Object.values(empCount), backgroundColor: '#58D68D', borderRadius: 4 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: true, ticks: { color: '#5D6D7E', font: { size: 10 } }, grid: { color: 'rgba(0,0,0,0.05)' } },
              x: { ticks: { color: '#5D6D7E', font: { size: 9 } }, grid: { display: false } }
            }
          }
        });
      }
      
    } catch (error) {
      console.error('Error cargando gráficos:', error);
    }
  }

  async function cargarAlertas() {
    try {
      const ayer = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(nombre), precios(tamano)')
        .eq('estado', 'pendiente')
        .lt('fecha_carga', ayer)
        .order('fecha_carga', { ascending: true });
        
      if (error) throw error;
      
      const container = document.getElementById('dueno-alertas');
      
      if (!data || data.length === 0) {
        container.innerHTML = '<p style="color: var(--success);">✓ Sin alertas pendientes</p>';
        return;
      }
      
      container.innerHTML = `
        <div class="alert-box alert-box--warning">
          <div class="alert-title">⚠️ ${data.length} rollos sin aprobar hace más de 24h</div>
          ${data.map(r => `
            <div class="alert-item">
              <strong>${r.empleados?.nombre}</strong> — ${r.precios?.tamano} 
              <span class="text-muted">(${UI.timeAgo(r.fecha_carga)})</span>
            </div>
          `).join('')}
        </div>
      `;
      
    } catch (error) {
      console.error('Error cargando alertas:', error);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // APROBACIONES
  // ═══════════════════════════════════════════════════════════

  async function cargarAprobaciones() {
    const container = document.getElementById('dueno-lista-aprobaciones');
    container.innerHTML = '<p class="empty-text">Cargando...</p>';
    
    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(*), precios(*)')
        .eq('estado', 'pendiente')
        .order('fecha_carga', { ascending: false });
        
      if (error) throw error;
      
      UI.resetColors();
      
      if (!data || data.length === 0) {
        container.innerHTML = `
          <div class="card" style="text-align: center; padding: var(--space-xxl);">
            <div style="font-size: 3rem; margin-bottom: var(--space-md);">✅</div>
            <p class="empty-text">Sin pendientes de aprobación</p>
          </div>
        `;
        return;
      }
      
      container.innerHTML = data.map(rollo => {
        const colorClass = UI.getNextColorClass();
        
        return `
          <div class="card ${colorClass}">
            <div class="card-header">
              <span class="card-title">${rollo.empleados?.nombre}</span>
              <span class="chip chip--pendiente">PENDIENTE</span>
            </div>
            <div class="card-body">
              <p>📦 ${rollo.precios?.tamano || 'Rollo'} · ${UI.timeAgo(rollo.fecha_carga)}</p>
              <p class="text-muted">${rollo.empleados?.rol || 'Empleado'}</p>
            </div>
            <div class="card-actions">
              <button class="btn btn--success" onclick="DuenoScreen.aprobar('${rollo.id}')">✓ Aprobar</button>
              <button class="btn btn--danger" onclick="DuenoScreen.rechazar('${rollo.id}')">✗ Rechazar</button>
            </div>
          </div>
        `;
      }).join('');
      
    } catch (error) {
      console.error('Error cargando aprobaciones:', error);
      container.innerHTML = '<p class="empty-text">Error al cargar</p>';
    }
  }

  async function aprobar(id) {
    await cambiarEstado(id, 'aprobado', 'Aprobado');
  }

  async function rechazar(id) {
    await cambiarEstado(id, 'rechazado', 'Rechazado');
  }

  async function cambiarEstado(id, estado, mensaje) {
    UI.loading(true);
    
    try {
      const { error } = await DB.get()
        .from('carga_rollos')
        .update({
          estado: estado,
          aprobado_por: user.id,
          fecha_aprobacion: new Date().toISOString()
        })
        .eq('id', id);
        
      if (error) throw error;
      
      UI.showToast(`✓ ${mensaje}`, estado === 'aprobado' ? 'success' : 'error');
      await cargarAprobaciones();
      await cargarOverview();
      
    } catch (error) {
      console.error('Error cambiando estado:', error);
      UI.showToast('Error al actualizar', 'error');
    }
    
    UI.loading(false);
  }

  // ═══════════════════════════════════════════════════════════
  // LIQUIDACIÓN
  // ═══════════════════════════════════════════════════════════

  async function calcularLiquidacion() {
    const desde = document.getElementById('liq-desde')?.value;
    const hasta = document.getElementById('liq-hasta')?.value;
    
    if (!desde || !hasta) {
      UI.showToast('Selecciona fechas válidas', 'error');
      return;
    }
    
    if (desde > hasta) {
      UI.showToast('La fecha desde debe ser anterior', 'error');
      return;
    }
    
    UI.loading(true);
    
    try {
      const { data: cfg } = await DB.get()
        .from('configuracion_sistema')
        .select('valor')
        .eq('clave', 'PLUS_CAPATAZ')
        .single();
      
      const plusCapataz = parseFloat(cfg?.valor || 5000);
      
      const { data: rollos, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(*), precios(*)')
        .eq('estado', 'aprobado')
        .gte('fecha_aprobacion', `${desde}T00:00:00`)
        .lte('fecha_aprobacion', `${hasta}T23:59:59`);
        
      if (error) throw error;
      
      const container = document.getElementById('dueno-liq-resultados');
      
      if (!rollos || rollos.length === 0) {
        container.innerHTML = '<p class="empty-text">Sin rollos aprobados en este período</p>';
        UI.loading(false);
        return;
      }
      
      const porEmpleado = {};
      rollos.forEach(r => {
        const eid = r.empleado_id;
        if (!porEmpleado[eid]) {
          porEmpleado[eid] = { empleado: r.empleados, tamanos: {}, totalRollos: 0 };
        }
        
        const tid = r.tamano_id;
        if (!porEmpleado[eid].tamanos[tid]) {
          porEmpleado[eid].tamanos[tid] = { precio: r.precios, cantidad: 0 };
        }
        
        porEmpleado[eid].tamanos[tid].cantidad++;
        porEmpleado[eid].totalRollos++;
      });
      
      datosLiquidacion = Object.entries(porEmpleado).map(([eid, data]) => {
        let base = 0, bonus = 0, detalle = [];
        
        Object.values(data.tamanos).forEach(({ precio, cantidad }) => {
          const umbral = precio.umbral_bonus || 6;
          const cantBase = Math.min(cantidad, umbral);
          const cantBonus = Math.max(0, cantidad - umbral);
          
          const montoBase = cantBase * (precio.precio_base || 0);
          const montoBonus = cantBonus * (precio.precio_con_bonus || precio.precio_base || 0);
          
          base += montoBase;
          bonus += montoBonus;
          
          detalle.push({ tamano: precio.tamano, cantidad, cantBase, cantBonus, montoBase, montoBonus });
        });
        
        const plus = data.empleado.rol === 'CAPATAZ' ? plusCapataz : 0;
        const total = base + bonus + plus;
        
        return { eid, empleado: data.empleado, totalRollos: data.totalRollos, base, bonus, plus, total, detalle };
      });
      
      datosLiquidacion.sort((a, b) => b.total - a.total);
      
      const totalGeneral = datosLiquidacion.reduce((sum, l) => sum + l.total, 0);
      
      container.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Empleado</th>
                <th>Rollos</th>
                <th>Base</th>
                <th>Bonus</th>
                <th>Plus</th>
                <th>Total</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${datosLiquidacion.map(liq => `
                <tr>
                  <td>
                    <strong>${liq.empleado.nombre}</strong>
                    <div class="text-muted text-small">${liq.empleado.rol}</div>
                  </td>
                  <td>${liq.totalRollos}</td>
                  <td>${UI.formatMoney(liq.base)}</td>
                  <td>${liq.bonus > 0 ? UI.formatMoney(liq.bonus) : '—'}</td>
                  <td>${liq.plus > 0 ? UI.formatMoney(liq.plus) : '—'}</td>
                  <td class="text-success text-bold">${UI.formatMoney(liq.total)}</td>
                  <td>
                    <button class="btn btn--primary btn--sm" onclick="DuenoScreen.verDetalle('${liq.eid}')">Ver</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr style="background: rgba(244, 208, 63, 0.1);">
                <td colspan="5" style="text-align: right; font-weight: 700;">TOTAL GENERAL:</td>
                <td colspan="2" style="font-family: var(--font-display); font-size: 1.25rem; color: var(--accent-1); font-weight: 800;">
                  ${UI.formatMoney(totalGeneral)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
      
      if (typeof Reports !== 'undefined') {
        Reports.setLiquidacionData({ periodo: { desde, hasta }, liquidaciones: datosLiquidacion, totalGeneral });
      }
      
    } catch (error) {
      console.error('Error calculando liquidación:', error);
      UI.showToast('Error al calcular', 'error');
    }
    
    UI.loading(false);
  }

  function verDetalle(eid) {
    const liq = datosLiquidacion?.find(l => l.eid === eid);
    if (!liq) return;
    
    const content = document.getElementById('report-content');
    if (!content) return;
    
    content.innerHTML = `
      <div class="report-header">
        <img src="assets/logo.png" class="report-logo" onerror="this.style.display='none'">
        <h2>Liquidación Detallada</h2>
        <p>${liq.empleado.nombre} · ${liq.empleado.rol}</p>
        <p class="text-muted">${document.getElementById('liq-desde')?.value} al ${document.getElementById('liq-hasta')?.value}</p>
      </div>
      
      ${liq.detalle.map(d => `
        <div class="detalle-item">
          <div class="detalle-header">
            <strong>${d.tamano}</strong>
            <span>${d.cantidad} rollos</span>
          </div>
          ${d.cantBase > 0 ? `<div class="detalle-row"><span>${d.cantBase} × base</span><span>${UI.formatMoney(d.montoBase)}</span></div>` : ''}
          ${d.cantBonus > 0 ? `<div class="detalle-row text-success"><span>${d.cantBonus} × bonus</span><span>${UI.formatMoney(d.montoBonus)}</span></div>` : ''}
        </div>
      `).join('')}
      
      ${liq.plus > 0 ? `<div class="detalle-plus"><span>Plus Capataz</span><span>${UI.formatMoney(liq.plus)}</span></div>` : ''}
      
      <div class="detalle-total">
        <span>TOTAL A PAGAR</span>
        <span>${UI.formatMoney(liq.total)}</span>
      </div>
    `;
    
    UI.openModal('modal-report');
  }

  // ═══════════════════════════════════════════════════════════
  // EMPLEADOS
  // ═══════════════════════════════════════════════════════════

  async function cargarEmpleados() {
    try {
      const { data, error } = await DB.get()
        .from('empleados')
        .select('*')
        .order('nombre');
        
      if (error) throw error;
      
      const tbody = document.getElementById('dueno-tabla-empleados');
      if (!tbody) return;
      
      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Sin empleados</td></tr>';
        return;
      }
      
      tbody.innerHTML = data.map(emp => {
        const rolColors = {
          'EMPLEADO': { bg: 'rgba(74, 143, 232, 0.15)', color: '#5DADE2' },
          'CAPATAZ': { bg: 'rgba(155, 127, 232, 0.15)', color: '#AF7AC5' },
          'DUENO': { bg: 'rgba(232, 103, 74, 0.15)', color: '#E8674A' }
        };
        const rolStyle = rolColors[emp.rol] || rolColors['EMPLEADO'];
        
        return `
          <tr>
            <td>
              <strong>${emp.nombre}</strong>
              ${emp.telefono ? `<div class="text-small text-muted">📱 ${emp.telefono}</div>` : ''}
            </td>
            <td style="font-family: var(--font-display); font-weight: 700; letter-spacing: 2px;">${emp.pin}</td>
            <td><span class="chip" style="background: ${rolStyle.bg}; color: ${rolStyle.color};">${emp.rol}</span></td>
            <td><span class="chip chip--${emp.activo === 'SI' ? 'aprobado' : 'rechazado'}">${emp.activo === 'SI' ? 'Activo' : 'Inactivo'}</span></td>
            <td>
              <button class="btn btn--sm ${emp.activo === 'SI' ? 'btn--secondary' : 'btn--success'}" onclick="DuenoScreen.toggleEmpleado('${emp.id}', '${emp.activo}')">
                ${emp.activo === 'SI' ? 'Desactivar' : 'Activar'}
              </button>
            </td>
          </tr>
        `;
      }).join('');
      
      const opts = data.filter(e => e.activo === 'SI').map(e => `<option value="${e.id}">${e.nombre}</option>`).join('');
      ['modal-ad-empleado', 'modal-ret-empleado'].forEach(id => {
        const sel = document.getElementById(id);
        if (sel) sel.innerHTML = opts;
      });
      
    } catch (error) {
      console.error('Error cargando empleados:', error);
    }
  }

  async function toggleEmpleado(id, estadoActual) {
    const nuevoEstado = estadoActual === 'SI' ? 'NO' : 'SI';
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get()
        .from('empleados')
        .update({ activo: nuevoEstado })
        .eq('id', id);
        
      if (error) throw error;
      
      UI.showToast(`Empleado ${nuevoEstado === 'SI' ? 'activado' : 'desactivado'}`, 'success');
      await cargarEmpleados();
      
    } catch (error) {
      console.error('Error toggle empleado:', error);
      UI.showToast('Error al actualizar', 'error');
    }
    
    UI.loading(false);
  }

  async function crearEmpleado() {
    const nombre = document.getElementById('modal-emp-nombre')?.value.trim();
    const rol = document.getElementById('modal-emp-rol')?.value || 'EMPLEADO';
    const telefono = document.getElementById('modal-emp-tel')?.value.trim();
    
    if (!nombre) {
      UI.showToast('Nombre es requerido', 'error');
      return;
    }
    
    let pin, unico = false;
    while (!unico) {
      pin = Math.floor(1000 + Math.random() * 9000).toString();
      const { data } = await DB.get().from('empleados').select('id').eq('pin', pin).single();
      unico = !data;
    }
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('empleados').insert({
        nombre, pin, rol, activo: 'SI', telefono: telefono || null, fecha_alta: new Date().toISOString()
      });
      
      if (error) throw error;
      
      UI.showToast(`✓ Creado. PIN: ${pin}`, 'success');
      UI.closeModal('modal-nuevo-empleado');
      document.getElementById('modal-emp-nombre').value = '';
      document.getElementById('modal-emp-tel').value = '';
      await cargarEmpleados();
      
    } catch (error) {
      console.error('Error creando empleado:', error);
      UI.showToast('Error al crear', 'error');
    }
    
    UI.loading(false);
  }

  // ═══════════════════════════════════════════════════════════
  // PRECIOS
  // ═══════════════════════════════════════════════════════════

  async function cargarPrecios() {
    try {
      const { data, error } = await DB.get().from('precios').select('*').order('tamano');
      if (error) throw error;
      
      const tbody = document.getElementById('dueno-tabla-precios');
      if (!tbody) return;
      
      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Sin precios configurados</td></tr>';
        return;
      }
      
      tbody.innerHTML = data.map(p => `
        <tr>
          <td><strong>${p.tamano}</strong></td>
          <td>${UI.formatMoney(p.precio_base)}</td>
          <td>${p.umbral_bonus} rollos</td>
          <td>${p.bonus_porcentaje}%</td>
          <td class="text-success text-bold">${UI.formatMoney(p.precio_con_bonus)}</td>
        </tr>
      `).join('');
      
    } catch (error) {
      console.error('Error cargando precios:', error);
    }
  }

  async function guardarPrecio() {
    const tamano = document.getElementById('modal-precio-tamano')?.value.trim();
    const base = parseFloat(document.getElementById('modal-precio-base')?.value);
    const umbral = parseInt(document.getElementById('modal-precio-umbral')?.value) || 6;
    const bonus = parseFloat(document.getElementById('modal-precio-bonus')?.value) || 17;
    
    if (!tamano || !base || base <= 0) {
      UI.showToast('Tamaño y precio base son requeridos', 'error');
      return;
    }
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('precios').insert({
        tamano, precio_base: base, umbral_bonus: umbral, bonus_porcentaje: bonus,
        precio_con_bonus: base * (1 + bonus / 100)
      });
      
      if (error) throw error;
      
      UI.showToast('✓ Precio guardado', 'success');
      UI.closeModal('modal-nuevo-precio');
      document.getElementById('modal-precio-tamano').value = '';
      document.getElementById('modal-precio-base').value = '';
      await cargarPrecios();
      
    } catch (error) {
      console.error('Error guardando precio:', error);
      UI.showToast('Error al guardar', 'error');
    }
    
    UI.loading(false);
  }

  // ═══════════════════════════════════════════════════════════
  // MOVIMIENTOS (ADELANTOS/RETENCIONES)
  // ═══════════════════════════════════════════════════════════

  async function cargarMovimientos() {
    try {
      const [{ data: adelantos }, { data: retenciones }] = await Promise.all([
        DB.get().from('adelantos').select('*, empleados!empleado_id(nombre)').order('fecha', { ascending: false }).limit(20),
        DB.get().from('retenciones').select('*, empleados!empleado_id(nombre)').order('fecha', { ascending: false }).limit(20)
      ]);
      
      const tbody = document.getElementById('dueno-movimientos');
      if (!tbody) return;
      
      const movimientos = [
        ...(adelantos || []).map(a => ({ ...a, tipo: 'ADELANTO' })),
        ...(retenciones || []).map(r => ({ ...r, tipo: 'RETENCION' }))
      ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 20);
      
      const totalAdelantos = (adelantos || []).reduce((sum, a) => sum + (a.monto || 0), 0);
      document.getElementById('dueno-adelantos').textContent = UI.formatMoney(totalAdelantos);
      
      if (movimientos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Sin movimientos</td></tr>';
        return;
      }
      
      tbody.innerHTML = movimientos.map(m => `
        <tr>
          <td>${m.empleados?.nombre || 'Desconocido'}</td>
          <td><span class="chip chip--${m.tipo === 'ADELANTO' ? 'aprobado' : 'rechazado'}">${m.tipo === 'ADELANTO' ? '➕ Adelanto' : '➖ Retención'}</span></td>
          <td class="${m.tipo === 'ADELANTO' ? 'text-success' : 'text-danger'} text-bold">${m.tipo === 'ADELANTO' ? '+' : '-'}${UI.formatMoney(m.monto)}</td>
          <td>${new Date(m.fecha).toLocaleDateString('es-AR')}</td>
        </tr>
      `).join('');
      
    } catch (error) {
      console.error('Error cargando movimientos:', error);
    }
  }

  async function guardarAdelanto() {
    const empId = document.getElementById('modal-ad-empleado')?.value;
    const monto = parseFloat(document.getElementById('modal-ad-monto')?.value);
    const descripcion = document.getElementById('modal-ad-desc')?.value.trim() || 'Adelanto';
    
    if (!empId || !monto || monto <= 0) {
      UI.showToast('Empleado y monto son requeridos', 'error');
      return;
    }
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('adelantos').insert({
        empleado_id: empId, monto, descripcion, fecha: new Date().toISOString(), registrado_por: user.id
      });
      
      if (error) throw error;
      
      UI.showToast('✓ Adelanto registrado', 'success');
      UI.closeModal('modal-adelanto');
      document.getElementById('modal-ad-monto').value = '';
      document.getElementById('modal-ad-desc').value = '';
      await cargarMovimientos();
      
    } catch (error) {
      console.error('Error guardando adelanto:', error);
      UI.showToast('Error al guardar', 'error');
    }
    
    UI.loading(false);
  }

  async function guardarRetencion() {
    const empId = document.getElementById('modal-ret-empleado')?.value;
    const monto = parseFloat(document.getElementById('modal-ret-monto')?.value);
    const motivo = document.getElementById('modal-ret-motivo')?.value.trim();
    
    if (!empId || !monto || monto <= 0 || !motivo) {
      UI.showToast('Todos los campos son requeridos', 'error');
      return;
    }
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('retenciones').insert({
        empleado_id: empId, monto, motivo, fecha: new Date().toISOString(), registrado_por: user.id
      });
      
      if (error) throw error;
      
      UI.showToast('✓ Retención registrada', 'success');
      UI.closeModal('modal-retencion');
      document.getElementById('modal-ret-monto').value = '';
      document.getElementById('modal-ret-motivo').value = '';
      await cargarMovimientos();
      
    } catch (error) {
      console.error('Error guardando retención:', error);
      UI.showToast('Error al guardar', 'error');
    }
    
    UI.loading(false);
  }

  // ═══════════════════════════════════════════════════════════
  // PRODUCCIÓN
  // ═══════════════════════════════════════════════════════════

  async function cargarProduccion() {
    const desde = document.getElementById('prod-desde')?.value;
    const hasta = document.getElementById('prod-hasta')?.value;
    
    if (!desde || !hasta) return;
    
    UI.loading(true);
    
    try {
      const [{ data: evolucion }, { data: ranking }] = await Promise.all([
        DB.get().from('carga_rollos').select('fecha_carga').eq('estado', 'aprobado').gte('fecha_carga', desde).lte('fecha_carga', hasta),
        DB.get().from('carga_rollos').select('empleados!empleado_id(nombre)').eq('estado', 'aprobado').gte('fecha_carga', desde).lte('fecha_carga', hasta)
      ]);
      
      const porDia = {};
      evolucion?.forEach(r => {
        const dia = r.fecha_carga.split('T')[0];
        porDia[dia] = (porDia[dia] || 0) + 1;
      });
      
      const porEmp = {};
      ranking?.forEach(r => {
        const nom = r.empleados?.nombre || 'Desconocido';
        porEmp[nom] = (porEmp[nom] || 0) + 1;
      });
      
      const rankingOrdenado = Object.entries(porEmp).sort((a, b) => b[1] - a[1]).slice(0, 15);
      
      if (charts.evol) charts.evol.destroy();
      if (charts.rank) charts.rank.destroy();
      
      const ctxEvol = document.getElementById('chart-evolucion')?.getContext('2d');
      if (ctxEvol) {
        const diasOrdenados = Object.keys(porDia).sort();
        charts.evol = new Chart(ctxEvol, {
          type: 'line',
          data: {
            labels: diasOrdenados.map(d => { const [y, m, day] = d.split('-'); return `${day}/${m}`; }),
            datasets: [{ label: 'Rollos', data: diasOrdenados.map(d => porDia[d]), borderColor: '#F4D03F', backgroundColor: 'rgba(244, 208, 63, 0.1)', fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: '#F4D03F' }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { color: '#5D6D7E', font: { size: 10 } }, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { ticks: { color: '#5D6D7E', font: { size: 9 } }, grid: { display: false } } } }
        });
      }
      
      const ctxRank = document.getElementById('chart-ranking')?.getContext('2d');
      if (ctxRank) {
        charts.rank = new Chart(ctxRank, {
          type: 'bar',
          data: { labels: rankingOrdenado.map(x => x[0]), datasets: [{ data: rankingOrdenado.map(x => x[1]), backgroundColor: '#58D68D', borderRadius: 4 }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { color: '#5D6D7E', font: { size: 10 } }, grid: { color: 'rgba(0,0,0,0.05)' } }, y: { ticks: { color: '#5D6D7E', font: { size: 10 } }, grid: { display: false } } } }
        });
      }
      
    } catch (error) {
      console.error('Error cargando producción:', error);
    }
    
    UI.loading(false);
  }

  // ═══════════════════════════════════════════════════════════
  // API PÚBLICA
  // ═══════════════════════════════════════════════════════════

  return {
    init, tab, aprobar, rechazar, calcularLiquidacion, verDetalle,
    cargarEmpleados, toggleEmpleado, crearEmpleado,
    cargarPrecios, guardarPrecio,
    cargarMovimientos, guardarAdelanto, guardarRetencion,
    cargarProduccion
  };

})();