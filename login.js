/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - LOGIN SCREEN CONTROLLER
═══════════════════════════════════════════════════════════════ */

/**
 * Controlador de la pantalla de login
 * Maneja el teclado numérico y la validación de PIN
 */
const LoginScreen = (() => {
  // Estado del PIN
  let pinBuffer = '';
  const MAX_PIN_LENGTH = 4;
  
  // Referencias a elementos DOM
  let dotsContainer = null;
  let numpad = null;
  let errorDisplay = null;

  /**
   * Inicializa la pantalla de login
   */
  function init() {
    // Guardar referencias
    dotsContainer = document.getElementById('pin-dots');
    numpad = document.getElementById('numpad');
    errorDisplay = document.getElementById('login-error');
    
    // Limpiar estado
    reset();
    
    // Event listeners
    if (numpad) {
      numpad.addEventListener('click', handleNumpadClick);
    }
    
    // Soporte para teclado físico
    document.addEventListener('keydown', handleKeyDown);
    
    console.log('LoginScreen inicializado');
  }

  /**
   * Maneja clicks en el teclado numérico
   * @param {MouseEvent} e 
   */
  function handleNumpadClick(e) {
    const key = e.target.closest('[data-val]');
    if (!key) return;
    
    const value = key.dataset.val;
    processInput(value);
  }

  /**
   * Maneja teclado físico
   * @param {KeyboardEvent} e 
   */
  function handleKeyDown(e) {
    // Solo si estamos en la pantalla de login
    if (!document.getElementById('screen-login')?.classList.contains('active')) {
      return;
    }
    
    const key = e.key;
    
    // Números
    if (/^[0-9]$/.test(key)) {
      e.preventDefault();
      processInput(key);
    }
    // Backspace
    else if (key === 'Backspace') {
      e.preventDefault();
      processInput('del');
    }
    // Enter
    else if (key === 'Enter' && pinBuffer.length === MAX_PIN_LENGTH) {
      e.preventDefault();
      attemptLogin();
    }
  }

  /**
   * Procesa un input (número o comando)
   * @param {string} value 
   */
  function processInput(value) {
    // Limpiar error previo
    if (errorDisplay) {
      errorDisplay.textContent = '';
    }
    
    switch (value) {
      case 'del':
        // Borrar último dígito
        pinBuffer = pinBuffer.slice(0, -1);
        updateDots();
        break;
        
      case 'cfg':
        // Abrir configuración
        UI.openModal('modal-config');
        break;
        
      default:
        // Agregar dígito si hay espacio
        if (pinBuffer.length < MAX_PIN_LENGTH && /^[0-9]$/.test(value)) {
          pinBuffer += value;
          updateDots();
          
          // Auto-login al completar
          if (pinBuffer.length === MAX_PIN_LENGTH) {
            setTimeout(attemptLogin, 150);
          }
        }
    }
  }

  /**
   * Actualiza la visualización de los puntos del PIN
   */
  function updateDots() {
    if (!dotsContainer) return;
    
    const dots = dotsContainer.querySelectorAll('.pin-dot');
    dots.forEach((dot, index) => {
      dot.classList.toggle('active', index < pinBuffer.length);
    });
  }

  /**
   * Intenta el login con el PIN ingresado
   */
  async function attemptLogin() {
    if (pinBuffer.length !== MAX_PIN_LENGTH) return;
    
    UI.loading(true);
    
    const result = await Auth.login(pinBuffer);
    
    UI.loading(false);
    
    if (!result.ok) {
      // Mostrar error
      if (errorDisplay) {
        errorDisplay.textContent = result.msg || 'PIN incorrecto';
      }
      
      // Animación de error
      dotsContainer?.classList.add('error-shake');
      setTimeout(() => {
        dotsContainer?.classList.remove('error-shake');
      }, 500);
      
      // Resetear después de un momento
      setTimeout(reset, 1000);
      return;
    }
    
    // Login exitoso
    const user = result.user;
    const role = user.rol?.toUpperCase();
    
    console.log(`Login exitoso: ${user.nombre} (${role})`);
    
    // Resetear para la próxima vez
    reset();
    
    // Redirigir según rol
    switch (role) {
      case 'EMPLEADO':
        EmpleadoScreen.init(user);
        break;
        
      case 'CAPATAZ':
        CapatazScreen.init(user);
        break;
        
      case 'DUENO':
        DuenoScreen.init(user);
        break;
        
      default:
        console.error('Rol no reconocido:', role);
        if (errorDisplay) {
          errorDisplay.textContent = 'Rol no válido';
        }
    }
  }

  /**
   * Resetea el estado del PIN
   */
  function reset() {
    pinBuffer = '';
    updateDots();
    if (errorDisplay) {
      errorDisplay.textContent = '';
    }
  }

  /**
   * Limpia listeners (para cleanup si es necesario)
   */
  function destroy() {
    document.removeEventListener('keydown', handleKeyDown);
  }

  // API pública
  return {
    init,
    reset,
    destroy
  };
})();