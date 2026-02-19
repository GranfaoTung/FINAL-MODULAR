/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - MAIN APP CONTROLLER
═══════════════════════════════════════════════════════════════ */

/**
 * Controlador principal de la aplicación
 * Inicializa módulos, maneja routing global y configuración
 */
const App = (() => {
  // Estado global de la app
  const state = {
    initialized: false,
    currentScreen: null,
    version: '12.5'
  };

  /**
   * Inicializa la aplicación
   * Punto de entrada principal
   */
  function init() {
    console.log(`🍯 PanAl v${state.version} iniciando...`);
    
    // Verificar soporte de features necesarios
    if (!checkBrowserSupport()) {
      alert('Tu navegador no es compatible con esta aplicación. Por favor usa Chrome, Firefox, Safari o Edge actualizado.');
      return;
    }
    
    // Inicializar módulos core
    initCoreModules();
    
    // Determinar estado inicial
    determineInitialState();
    
    // Setup event listeners globales
    setupGlobalEvents();
    
    state.initialized = true;
    console.log('✓ App inicializada correctamente');
  }

  /**
   * Verifica soporte del navegador
   * @returns {boolean}
   */
  function checkBrowserSupport() {
    const checks = [
      'querySelector' in document,
      'localStorage' in window,
      'Promise' in window,
      'fetch' in window,
      'CSS' in window && CSS.supports('display', 'grid')
    ];
    
    return checks.every(Boolean);
  }

  /**
   * Inicializa módulos core en orden
   */
  function initCoreModules() {
    // UI ya está disponible globalmente
    // DB se inicializa después de verificar config
    
    // Inicializar LoginScreen
    if (typeof LoginScreen !== 'undefined') {
      LoginScreen.init();
    }
  }

  /**
   * Determina qué pantalla mostrar al inicio
   */
  function determineInitialState() {
    // Verificar si hay configuración de Supabase
    if (DB.hasConfig()) {
      // Intentar conectar
      const connected = DB.init();
      
      if (connected) {
        // Hay config y se conectó, ir a login
        UI.showScreen('screen-login');
        state.currentScreen = 'login';
      } else {
        // Hay config pero falló conexión, ir a setup
        UI.showScreen('screen-setup');
        UI.showToast('Error de conexión. Verificá la configuración.', 'error');
        state.currentScreen = 'setup';
      }
    } else {
      // No hay config, primera vez
      UI.showScreen('screen-setup');
      state.currentScreen = 'setup';
    }
  }

  /**
   * Guarda configuración de Supabase
   */
  function saveConfig() {
    const urlInput = document.getElementById('cfg-url');
    const keyInput = document.getElementById('cfg-key');
    
    const url = urlInput?.value.trim();
    const key = keyInput?.value.trim();
    
    // Validaciones
    if (!url || !key) {
      UI.showToast('Completá URL y Key', 'error');
      return;
    }
    
    if (!url.startsWith('https://')) {
      UI.showToast('La URL debe comenzar con https://', 'error');
      return;
    }
    
    if (!url.includes('.supabase.co')) {
      UI.showToast('La URL no parece ser de Supabase', 'warning');
      // No bloqueamos, pero advertimos
    }
    
    UI.loading(true);
    
    // Guardar y probar conexión
    const saved = DB.save(url, key);
    
    if (!saved) {
      UI.loading(false);
      UI.showToast('Error al guardar configuración', 'error');
      return;
    }
    
    // Test de conexión
    testConnection().then(works => {
      UI.loading(false);
      
      if (works) {
        UI.closeModal('modal-config');
        UI.showToast('✓ Conectado a Supabase', 'success');
        
        // Limpiar inputs
        if (urlInput) urlInput.value = '';
        if (keyInput) keyInput.value = '';
        
        // Ir a login
        setTimeout(() => {
          UI.showScreen('screen-login');
          state.currentScreen = 'login';
          LoginScreen.reset();
        }, 500);
        
      } else {
        UI.showToast('No se pudo conectar. Verificá los datos.', 'error');
        // Mantener en setup para que corrija
      }
    });
  }

  /**
   * Test de conexión a Supabase
   * @returns {Promise<boolean>}
   */
  async function testConnection() {
    try {
      const { data, error } = await DB.get()
        .from('empleados')
        .select('count', { count: 'exact', head: true });
      
      return !error;
    } catch (err) {
      console.error('Error testeando conexión:', err);
      return false;
    }
  }

  /**
   * Cierra sesión y vuelve al login
   */
  function logout() {
    // Confirmar si hay operación pendiente
    if (state.currentScreen === 'empleado' && confirm('¿Estás seguro de salir?')) {
      performLogout();
    } else {
      performLogout();
    }
  }

  /**
   * Ejecuta el logout
   */
  function performLogout() {
    Auth.logout();
    LoginScreen.reset();
    
    // Limpiar datos sensibles de pantallas
    clearSensitiveData();
    
    UI.showScreen('screen-login');
    state.currentScreen = 'login';
    UI.showToast('Sesión cerrada', 'info');
    
    console.log('Usuario deslogueado');
  }

  /**
   * Limpia datos sensibles de las pantallas
   */
  function clearSensitiveData() {
    // Limpiar inputs de forms
    document.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach(input => {
      if (!input.id?.includes('cfg-')) { // No limpiar config
        input.value = '';
      }
    });
    
    // Limpiar resultados de liquidación
    const liqResult = document.getElementById('dueno-liq-resultados');
    if (liqResult) {
      liqResult.innerHTML = '<p class="empty-text">Selecciona un período y calcula para ver los resultados</p>';
    }
    
    // Destruir charts
    if (typeof DuenoScreen !== 'undefined') {
      // Los charts se recrean al cargar, no hay problema
    }
  }

  /**
   * Setup de event listeners globales
   */
  function setupGlobalEvents() {
    // Prevenir clicks accidentales en botones disabled
    document.addEventListener('click', (e) => {
      if (e.target.closest('.btn:disabled')) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
    
    // Manejar errores de red
    window.addEventListener('online', () => {
      UI.showToast('✓ Conexión restaurada', 'success');
    });
    
    window.addEventListener('offline', () => {
      UI.showToast('⚠️ Sin conexión a internet', 'warning');
    });
    
    // Prevenir cerrar con cambios sin guardar (opcional)
    window.addEventListener('beforeunload', (e) => {
      // Podemos agregar lógica si hay operaciones pendientes
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Escape cierra modales
      if (e.key === 'Escape') {
        const openModal = document.querySelector('.modal-overlay.active');
        if (openModal) {
          openModal.classList.remove('active');
          document.body.style.overflow = '';
        }
      }
    });
  }

  /**
   * Obtiene versión de la app
   * @returns {string}
   */
  function getVersion() {
    return state.version;
  }

  /**
   * Verifica si hay actualización disponible (placeholder)
   */
  async function checkForUpdates() {
    // En una implementación real, verificaría contra un servidor
    return { hasUpdate: false, version: state.version };
  }

  // API pública
  return {
    init,
    saveConfig,
    logout,
    getVersion,
    checkForUpdates
  };
})();

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', App.init);
} else {
  // DOM ya cargado
  App.init();
}

// Exponer globalmente para debugging (opcional)
window.PanAl = {
  App,
  DB,
  UI,
  Auth,
  version: '12.5'
};