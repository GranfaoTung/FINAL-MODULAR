/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - EMPLEADO SCREEN CONTROLLER
═══════════════════════════════════════════════════════════════ */

/**
 * Controlador de la pantalla de empleado
 * Maneja carga de rollos, bloqueos temporales e historial
 */
const EmpleadoScreen = (() => {
  // Estado
  let user = null;
  let tallas = [];
  let bloqueos = {}; // { tamanoId: minutosRestantes }
  let refreshInterval = null;
  
  // Referencias DOM
  let gridContainer = null;
  let historialContainer = null;

  /**
   * Inicializa la pantalla de empleado
   * @param {Object} usuario - Datos del usuario logueado
   */
  async function init(usuario) {
    user = usuario;
    
    // Guardar referencias
    gridContainer = document.getElementById('rollos-grid');
    historialContainer = document.getElementById('emp-historial');
    
    // UI inicial
    UI.showScreen('screen-empleado');
    document.getElementById('emp-nombre').textContent = user.nombre;
    UI.loading(true);
    
    try {
      // Cargar datos iniciales
      await cargarTallas();
      await cargarBloqueos();
      renderGrid();
      await cargarStats();
      await cargarHistorial();
      
      // Iniciar auto-refresh cada 5 minutos
      iniciarRefresh();
      
    } catch (error) {
      console.error('Error inicializando EmpleadoScreen:', error);
      UI.showToast('Error al cargar datos', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Carga las tallas/precios disponibles
   */
  async function cargarTallas() {
    const { data, error } = await DB.get()
      .from('precios')
      .select('*')
      .order('tamano');
      
    if (error) throw error;
    tallas = data || [];
  }

  /**
   * Verifica bloqueos activos para cada tamaño
   */
  async function cargarBloqueos() {
    bloqueos = {};
    
    const promises = tallas.map(async (t) => {
      try {
        const { data } = await DB.get().rpc('tiempo_restante_rollo', {
          p_empleado_id: user.id,
          p_tamano_id: t.id
        });
        return { id: t.id, minutos: data || 0 };
      } catch (err) {
        console.warn(`Error verificando bloqueo para talla ${t.id}:`, err);
        return { id: t.id, minutos: 0 };
      }
    });
    
    const resultados = await Promise.all(promises);
    resultados.forEach(r => {
      if (r.minutos > 0) {
        bloqueos[r.id] = r.minutos;
      }
    });
  }

  /**
   * Renderiza el grid de rollos disponibles
   */
  function renderGrid() {
    if (!gridContainer) return;
    
    gridContainer.innerHTML = '';
    UI.resetColors();
    
    tallas.forEach((talla, index) => {
      const bloqueado = bloqueos[talla.id] > 0;
      const colorClass = UI.getNextColorClass();
      
      const card = document.createElement('div');
      card.className = `card ${colorClass} rollo-card`;
      card.style.cursor = bloqueado ? 'not-allowed' : 'pointer';
      
      if (bloqueado) {
        // Tarjeta bloqueada - mostrar countdown
        card.innerHTML = `
          <div class="rollo-bloqueado">
            <div class="rollo-timer" id="timer-${talla.id}">${bloqueos[talla.id]}</div>
            <div class="rollo-timer-label">min restantes</div>
            <div class="rollo-tamano">${talla.tamano}</div>
          </div>
        `;
        card.onclick = () => verificarBloqueo(talla.id);
        
      } else {
        // Tarjeta disponible
        card.innerHTML = `
          <div class="rollo-disponible">
            <div class="rollo-icon">📦</div>
            <div class="rollo-tamano">${talla.tamano}</div>
            <div class="rollo-hint">Tocar para cargar</div>
          </div>
        `;
        card.onclick = () => confirmarCarga(talla.id, talla.tamano);
      }
      
      gridContainer.appendChild(card);
    });
  }

  /**
   * Verifica si un bloqueo sigue activo (al hacer click en bloqueado)
   * @param {string} tamanoId 
   */
  async function verificarBloqueo(tamanoId) {
    UI.loading(true);
    
    try {
      const { data } = await DB.get().rpc('tiempo_restante_rollo', {
        p_empleado_id: user.id,
        p_tamano_id: tamanoId
      });
      
      const minutos = data || 0;
      
      if (minutos > 0) {
        bloqueos[tamanoId] = minutos;
        UI.showToast(`Esperá ${minutos} minutos para este tamaño`, 'info');
        
        // Actualizar timer visual
        const timerEl = document.getElementById(`timer-${tamanoId}`);
        if (timerEl) timerEl.textContent = minutos;
        
      } else {
        // Se liberó
        delete bloqueos[tamanoId];
        renderGrid();
        UI.showToast('✓ Tamaño disponible', 'success');
      }
      
    } catch (error) {
      UI.showToast('Error al verificar', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Confirma antes de cargar un rollo
   * @param {string} tamanoId 
   * @param {string} tamanoNombre 
   */
  function confirmarCarga(tamanoId, tamanoNombre) {
    // Usar confirm nativo o modal personalizado
    if (confirm(`¿Cargar rollo ${tamanoNombre}?`)) {
      registrarCarga(tamanoId);
    }
  }

  /**
   * Registra la carga de un rollo
   * @param {string} tamanoId 
   */
  async function registrarCarga(tamanoId) {
    UI.loading(true);
    
    try {
      const { error } = await DB.get().from('carga_rollos').insert({
        empleado_id: user.id,
        tamano_id: tamanoId,
        tipo_rollo: 1,
        estado: 'pendiente',
        fecha_carga: new Date().toISOString()
      });
      
      if (error) throw error;
      
      UI.showToast('✓ Rollo registrado', 'success');
      
      // Aplicar bloqueo de 90 minutos (para empleados)
      bloqueos[tamanoId] = 90;
      renderGrid();
      
      // Actualizar stats e historial
      await cargarStats();
      await cargarHistorial();
      
    } catch (error) {
      console.error('Error registrando carga:', error);
      UI.showToast('Error al registrar', 'error');
    }
    
    UI.loading(false);
  }

  /**
   * Carga estadísticas del empleado
   */
  async function cargarStats() {
    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('estado')
        .eq('empleado_id', user.id);
        
      if (error) throw error;
      
      const pendientes = data?.filter(r => r.estado === 'pendiente').length || 0;
      const aprobados = data?.filter(r => r.estado === 'aprobado').length || 0;
      const rechazados = data?.filter(r => r.estado === 'rechazado').length || 0;
      
      document.getElementById('emp-pendientes').textContent = pendientes;
      document.getElementById('emp-aprobados').textContent = aprobados;
      document.getElementById('emp-rechazados').textContent = rechazados;
      
    } catch (error) {
      console.error('Error cargando stats:', error);
    }
  }

  /**
   * Carga historial reciente de cargas
   */
  async function cargarHistorial() {
    if (!historialContainer) return;
    
    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, precios(tamano)')
        .eq('empleado_id', user.id)
        .order('fecha_carga', { ascending: false })
        .limit(15);
        
      if (error) throw error;
      
      if (!data || data.length === 0) {
        historialContainer.innerHTML = '<p class="empty-text">Sin cargas recientes</p>';
        return;
      }
      
      const icons = {
        pendiente: '⏳',
        aprobado: '✓',
        rechazado: '✗'
      };
      
      historialContainer.innerHTML = data.map(item => `
        <div class="historial-item">
          <div class="historial-info">
            <div class="historial-tamano">${item.precios?.tamano || 'Rollo'}</div>
            <div class="historial-fecha">${UI.formatDateTime(item.fecha_carga)}</div>
          </div>
          <span class="chip chip--${item.estado}">
            ${icons[item.estado]} ${item.estado}
          </span>
        </div>
      `).join('');
      
    } catch (error) {
      console.error('Error cargando historial:', error);
      historialContainer.innerHTML = '<p class="empty-text">Error al cargar</p>';
    }
  }

  /**
   * Inicia el auto-refresh de datos
   */
  function iniciarRefresh() {
    // Limpiar intervalo anterior si existe
    if (refreshInterval) {
      clearInterval(refreshInterval);
    }
    
    // Refresh cada 5 minutos
    refreshInterval = setInterval(async () => {
      if (!document.getElementById('screen-empleado')?.classList.contains('active')) {
        return; // No refrescar si no estamos en esta pantalla
      }
      
      await cargarStats();
      await cargarHistorial();
      
      // Verificar si algún bloqueo se liberó
      const antes = Object.keys(bloqueos).length;
      await cargarBloqueos();
      const despues = Object.keys(bloqueos).length;
      
      if (antes !== despues) {
        renderGrid();
      }
      
    }, 5 * 60 * 1000); // 5 minutos
    
    // También iniciar countdown visual
    iniciarCountdownVisual();
  }

  /**
   * Actualiza los timers visuales cada minuto
   */
  function iniciarCountdownVisual() {
    setInterval(() => {
      Object.entries(bloqueos).forEach(([id, minutos]) => {
        if (minutos > 0) {
          bloqueos[id] = minutos - 1;
          const el = document.getElementById(`timer-${id}`);
          if (el) el.textContent = bloqueos[id];
          
          // Si llegó a 0, recargar
          if (bloqueos[id] <= 0) {
            delete bloqueos[id];
            renderGrid();
          }
        }
      });
    }, 60000); // 1 minuto
  }

  /**
   * Limpia recursos al salir
   */
  function destroy() {
    if (refreshInterval) {
      clearInterval(refreshInterval);
      refreshInterval = null;
    }
  }

  // API pública
  return {
    init,
    destroy
  };
})();