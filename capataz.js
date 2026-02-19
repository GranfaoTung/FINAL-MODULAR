/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - CAPATAZ SCREEN CONTROLLER
═══════════════════════════════════════════════════════════════ */

/**
 * Controlador del panel de capataz
 * Maneja aprobaciones, asignaciones manuales y creación de empleados
 */
const CapatazScreen = (() => {
  // Estado
  let user = null;
  let filtroActual = 'pendiente';
  let todosLosRollos = [];
  
  // Tabs disponibles
  const TABS = ['aprobar', 'asignar', 'empleados'];

  /**
   * Inicializa el panel de capataz
   * @param {Object} usuario 
   */
  async function init(usuario) {
    user = usuario;
    
    UI.showScreen('screen-capataz');
    document.getElementById('cap-nombre').textContent = user.nombre;
    UI.loading(true);
    
    try {
      // Cargar datos iniciales del tab activo
      await cargarAprobaciones();
      
    } catch (error) {
      console.error('Error inicializando CapatazScreen:', error);
      UI.showToast('Error al cargar datos', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Cambia entre tabs
   * @param {string} tabName 
   * @param {HTMLElement} btn 
   */
  function tab(tabName, btn) {
    // Actualizar botones
    document.querySelectorAll('#screen-capataz .tab-btn').forEach(b => {
      b.classList.remove('active');
    });
    btn.classList.add('active');
    
    // Mostrar panel correspondiente
    document.querySelectorAll('#screen-capataz .tab-panel').forEach(p => {
      p.classList.remove('active');
    });
    document.getElementById(`cap-tab-${tabName}`).classList.add('active');
    
    // Cargar datos específicos del tab
    switch(tabName) {
      case 'aprobar':
        cargarAprobaciones();
        break;
      case 'asignar':
        cargarDatosAsignar();
        break;
      case 'empleados':
        cargarEmpleadosRecientes();
        break;
    }
  }

  /**
   * Cambia el filtro de aprobaciones
   * @param {string} estado 
   * @param {HTMLElement} btn 
   */
  function filtro(estado, btn) {
    filtroActual = estado;
    
    // Actualizar estilos de botones
    const botones = {
      pendiente: document.getElementById('cap-f-pend'),
      aprobado: document.getElementById('cap-f-apro'),
      rechazado: document.getElementById('cap-f-rech')
    };
    
    // Resetear todos
    Object.values(botones).forEach(b => {
      if (b) {
        b.classList.remove('active');
        b.style.background = '';
        b.style.color = '';
      }
    });
    
    // Activar seleccionado
    if (botones[estado]) {
      botones[estado].classList.add('active');
      const colores = {
        pendiente: { bg: 'rgba(243, 156, 18, 0.15)', color: '#D68910' },
        aprobado: { bg: 'rgba(39, 174, 96, 0.15)', color: '#27AE60' },
        rechazado: { bg: 'rgba(231, 76, 60, 0.15)', color: '#C0392B' }
      };
      botones[estado].style.background = colores[estado].bg;
      botones[estado].style.color = colores[estado].color;
    }
    
    renderListaAprobaciones();
  }

  /**
   * Carga los rollos según el filtro
   */
  async function cargarAprobaciones() {
    const container = document.getElementById('cap-lista');
    container.innerHTML = '<p class="empty-text">Cargando...</p>';
    
    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(nombre, rol), precios(tamano), aprobador:aprobado_por(nombre)')
        .order('fecha_carga', { ascending: false })
        .limit(100);
        
      if (error) throw error;
      
      todosLosRollos = data || [];
      renderListaAprobaciones();
      
    } catch (error) {
      console.error('Error cargando aprobaciones:', error);
      document.getElementById('cap-lista').innerHTML = 
        '<p class="empty-text">Error al cargar datos</p>';
    }
  }

  /**
   * Renderiza la lista filtrada
   */
  function renderListaAprobaciones() {
    const container = document.getElementById('cap-lista');
    UI.resetColors();
    
    // Filtrar según estado
    let items = todosLosRollos.filter(r => r.estado === filtroActual);
    
    // Capataz no puede ver sus propias cargas pendientes
    if (filtroActual === 'pendiente') {
      items = items.filter(r => r.empleado_id !== user.id);
    }
    
    if (items.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align: center; padding: var(--space-xxl);">
          <div style="font-size: 3rem; margin-bottom: var(--space-md);">📭</div>
          <p class="empty-text">Sin rollos ${filtroActual}s</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = items.map(rollo => {
      const puedeAprobar = filtroActual === 'pendiente' && 
                          rollo.empleado_id !== user.id;
      const colorClass = UI.getNextColorClass();
      
      return `
        <div class="card ${colorClass}">
          <div class="card-header">
            <span class="card-title">${rollo.empleados?.nombre || 'Desconocido'}</span>
            <span class="chip chip--${rollo.estado}">${rollo.estado}</span>
          </div>
          <div class="card-body">
            <p>📦 ${rollo.precios?.tamano || 'Rollo'} · ${UI.timeAgo(rollo.fecha_carga)}</p>
            ${rollo.aprobador ? `<p>Por: ${rollo.aprobador.nombre}</p>` : ''}
          </div>
          ${puedeAprobar ? `
            <div class="card-actions">
              <button class="btn btn--success" onclick="CapatazScreen.cambiarEstado('${rollo.id}', 'aprobado')">
                ✓ Aprobar
              </button>
              <button class="btn btn--danger" onclick="CapatazScreen.cambiarEstado('${rollo.id}', 'rechazado')">
                ✗ Rechazar
              </button>
            </div>
          ` : filtroActual === 'pendiente' ? `
            <p class="text-muted" style="text-align: center; font-size: 0.875rem;">
              ⛔ No podés aprobar tu propia carga
            </p>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  /**
   * Aprueba o rechaza un rollo
   * @param {string} id 
   * @param {string} estado 
   */
  async function cambiarEstado(id, estado) {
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
      
      UI.showToast(estado === 'aprobado' ? '✓ Aprobado' : '✗ Rechazado', 
                   estado === 'aprobado' ? 'success' : 'error');
      
      // Recargar lista
      await cargarAprobaciones();
      
    } catch (error) {
      console.error('Error cambiando estado:', error);
      UI.showToast('Error al actualizar', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Carga selects para asignación manual
   */
  async function cargarDatosAsignar() {
    try {
      const [{ data: empleados }, { data: tallas }] = await Promise.all([
        DB.get().from('empleados').select('id,nombre').eq('activo', 'SI').order('nombre'),
        DB.get().from('precios').select('id,tamano').order('tamano')
      ]);
      
      const selEmp = document.getElementById('cap-sel-empleado');
      const selTam = document.getElementById('modal-asignar-emp');
      const selTamano = document.getElementById('cap-sel-tamano');
      const selTamanoModal = document.getElementById('modal-asignar-tam');
      
      const optsEmp = empleados?.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('') || '';
      const optsTam = tallas?.map(t => `<option value="${t.id}">${t.tamano}</option>`).join('') || '';
      
      if (selEmp) selEmp.innerHTML = optsEmp;
      if (selTam) selTam.innerHTML = optsEmp;
      if (selTamano) selTamano.innerHTML = optsTam;
      if (selTamanoModal) selTamanoModal.innerHTML = optsTam;
      
      await cargarUltimasAsignaciones();
      
    } catch (error) {
      console.error('Error cargando datos:', error);
    }
  }

  /**
   * Asigna rollos manualmente (desde el tab)
   */
  async function asignar() {
    const empId = document.getElementById('cap-sel-empleado')?.value;
    const tamId = document.getElementById('cap-sel-tamano')?.value;
    const cantidad = parseInt(document.getElementById('cap-cantidad')?.value) || 1;
    
    await asignarRollos(empId, tamId, cantidad);
  }

  /**
   * Asigna rollos desde el modal
   */
  async function asignarModal() {
    const empId = document.getElementById('modal-asignar-emp')?.value;
    const tamId = document.getElementById('modal-asignar-tam')?.value;
    const cantidad = parseInt(document.getElementById('modal-asignar-cant')?.value) || 1;
    
    await asignarRollos(empId, tamId, cantidad);
    UI.closeModal('modal-asignar');
  }

  /**
   * Función core de asignación
   */
  async function asignarRollos(empId, tamId, cantidad) {
    if (!empId || !tamId) {
      UI.showToast('Seleccioná empleado y tamaño', 'error');
      return;
    }
    
    if (cantidad < 1 || cantidad > 50) {
      UI.showToast('Cantidad entre 1 y 50', 'error');
      return;
    }
    
    UI.loading(true);
    
    try {
      const rollos = Array.from({ length: cantidad }, () => ({
        empleado_id: empId,
        tamano_id: tamId,
        tipo_rollo: 1,
        estado: 'aprobado',
        aprobado_por: user.id,
        fecha_aprobacion: new Date().toISOString(),
        fecha_carga: new Date().toISOString()
      }));
      
      const { error } = await DB.get().from('carga_rollos').insert(rollos);
      
      if (error) throw error;
      
      UI.showToast(`✓ ${cantidad} rollos asignados`, 'success');
      
      // Limpiar form
      document.getElementById('cap-cantidad').value = '1';
      
      await cargarUltimasAsignaciones();
      
    } catch (error) {
      console.error('Error asignando:', error);
      UI.showToast('Error al asignar', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Carga últimas asignaciones del capataz
   */
  async function cargarUltimasAsignaciones() {
    const container = document.getElementById('cap-ultimas');
    if (!container) return;
    
    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(nombre), precios(tamano)')
        .eq('aprobado_por', user.id)
        .order('fecha_carga', { ascending: false })
        .limit(10);
        
      if (error) throw error;
      
      if (!data || data.length === 0) {
        container.innerHTML = '<p class="empty-text">Sin asignaciones recientes</p>';
        return;
      }
      
      container.innerHTML = data.map(item => `
        <div class="historial-item">
          <div class="historial-info">
            <div class="historial-tamano">${item.precios?.tamano} → ${item.empleados?.nombre}</div>
            <div class="historial-fecha">${UI.timeAgo(item.fecha_carga)}</div>
          </div>
          <span class="chip chip--aprobado">✓</span>
        </div>
      `).join('');
      
    } catch (error) {
      container.innerHTML = '<p class="empty-text">Error al cargar</p>';
    }
  }

  /**
   * Crea nuevo empleado
   */
  async function crearEmpleado() {
    const nombre = document.getElementById('cap-new-nombre')?.value.trim();
    const telefono = document.getElementById('cap-new-tel')?.value.trim();
    
    if (!nombre) {
      UI.showToast('Ingresá el nombre', 'error');
      return;
    }
    
    // Generar PIN único
    let pin;
    let unico = false;
    
    while (!unico) {
      pin = Math.floor(1000 + Math.random() * 9000).toString();
      const { data } = await DB.get()
        .from('empleados')
        .select('id')
        .eq('pin', pin)
        .single();
      unico = !data;
    }
    
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('empleados').insert({
        nombre: nombre,
        pin: pin,
        rol: 'EMPLEADO',
        activo: 'SI',
        telefono: telefono || null,
        fecha_alta: new Date().toISOString()
      });
      
      if (error) throw error;
      
      // Mostrar resultado
      document.getElementById('cap-pin-num').textContent = pin;
      document.getElementById('cap-pin-result').style.display = 'block';
      
      // Limpiar form
      document.getElementById('cap-new-nombre').value = '';
      document.getElementById('cap-new-tel').value = '';
      
      UI.showToast('✓ Empleado creado', 'success');
      await cargarEmpleadosRecientes();
      
    } catch (error) {
      console.error('Error creando empleado:', error);
      UI.showToast('Error al crear empleado', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Carga empleados recientes
   */
  async function cargarEmpleadosRecientes() {
    const container = document.getElementById('cap-emp-lista');
    if (!container) return;
    
    try {
      const { data, error } = await DB.get()
        .from('empleados')
        .select('*')
        .order('fecha_alta', { ascending: false })
        .limit(10);
        
      if (error) throw error;
      
      if (!data || data.length === 0) {
        container.innerHTML = '<p class="empty-text">Sin empleados</p>';
        return;
      }
      
      const rolColors = {
        'EMPLEADO': 'var(--accent-4)',
        'CAPATAZ': 'var(--accent-5)',
        'DUENO': 'var(--accent-2)'
      };
      
      container.innerHTML = data.map(emp => `
        <div class="empleado-item">
          <div class="empleado-avatar" style="background: ${rolColors[emp.rol] || 'var(--accent-1)'}">
            ${emp.nombre.charAt(0)}
          </div>
          <div class="empleado-info">
            <div class="empleado-nombre">${emp.nombre}</div>
            <div class="empleado-meta">PIN: <strong>${emp.pin}</strong> · ${emp.rol}</div>
          </div>
        </div>
      `).join('');
      
    } catch (error) {
      container.innerHTML = '<p class="empty-text">Error al cargar</p>';
    }
  }

  // API pública
  return {
    init,
    tab,
    filtro,
    cambiarEstado,
    asignar,
    asignarModal,
    crearEmpleado
  };
})();