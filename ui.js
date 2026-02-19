/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - UI UTILITIES
═══════════════════════════════════════════════════════════════ */

/**
 * Módulo de utilidades de interfaz
 * Maneja navegación, modales, notificaciones y formateo
 */
const UI = (() => {
  // Estado interno
  let toastTimer = null;
  let colorIndex = 0;
  
  // Lista de clases de color para tarjetas (nunca se repiten)
  const COLOR_CLASSES = [
    'card--color-1',
    'card--color-2', 
    'card--color-3',
    'card--color-4',
    'card--color-5',
    'card--color-6',
    'card--color-7',
    'card--color-8',
    'card--color-9',
    'card--color-10'
  ];

  /* ─── NAVEGACIÓN ─────────────────────────────────────────── */

  /**
   * Muestra una pantalla y oculta las demás
   * @param {string} id - ID de la pantalla a mostrar
   */
  function showScreen(id) {
    // Ocultar todas las pantallas
    document.querySelectorAll('.screen').forEach(screen => {
      screen.classList.remove('active');
    });
    
    // Mostrar la solicitada
    const target = document.getElementById(id);
    if (target) {
      target.classList.add('active');
      // Scroll al top
      window.scrollTo(0, 0);
    }
  }

  /* ─── MODALES ────────────────────────────────────────────── */

  /**
   * Abre un modal
   * @param {string} id - ID del modal
   */
  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.add('active');
      // Prevenir scroll del body
      document.body.style.overflow = 'hidden';
    }
  }

  /**
   * Cierra un modal
   * @param {string} id - ID del modal
   */
  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.remove('active');
      // Restaurar scroll
      document.body.style.overflow = '';
    }
  }

  /**
   * Cierra todos los modales
   */
  function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.classList.remove('active');
    });
    document.body.style.overflow = '';
  }

  /* ─── NOTIFICACIONES ─────────────────────────────────────── */

  /**
   * Muestra un toast
   * @param {string} message - Mensaje a mostrar
   * @param {string} type - Tipo: 'info' | 'success' | 'error' | 'warning'
   */
  function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    
    // Limpiar timer anterior
    clearTimeout(toastTimer);
    
    // Configurar contenido y estilo
    toast.textContent = message;
    toast.className = `toast toast--${type}`;
    
    // Mostrar
    requestAnimationFrame(() => {
      toast.classList.add('show');
    });
    
    // Auto-ocultar
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  /* ─── LOADING ────────────────────────────────────────────── */

  /**
   * Muestra u oculta el indicador de carga
   * @param {boolean} show - true para mostrar, false para ocultar
   */
  function loading(show) {
    const loader = document.getElementById('loading');
    if (loader) {
      loader.classList.toggle('active', show);
    }
  }

  /**
   * Wrapper para funciones async con loading automático
   * @param {Function} fn - Función a ejecutar
   * @param {...any} args - Argumentos de la función
   */
  async function withLoading(fn, ...args) {
    loading(true);
    try {
      return await fn(...args);
    } finally {
      loading(false);
    }
  }

  /* ─── COLORES DE TARJETAS ────────────────────────────────── */

  /**
   * Obtiene la siguiente clase de color única
   * @returns {string} Clase CSS para color de tarjeta
   */
  function getNextColorClass() {
    const cls = COLOR_CLASSES[colorIndex % COLOR_CLASSES.length];
    colorIndex++;
    return cls;
  }

  /**
   * Reinicia el contador de colores
   */
  function resetColors() {
    colorIndex = 0;
  }

  /**
   * Obtiene color específico por índice
   * @param {number} index - Índice del color (0-9)
   */
  function getColorClass(index) {
    return COLOR_CLASSES[index % COLOR_CLASSES.length];
  }

  /* ─── FORMATEO ───────────────────────────────────────────── */

  /**
   * Formatea número como moneda argentina
   * @param {number} n - Número a formatear
   * @returns {string}
   */
  function formatMoney(n) {
    if (n === null || n === undefined || isNaN(n)) return '$0';
    return '$' + Number(n).toLocaleString('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
  }

  /**
   * Formatea fecha a string YYYY-MM-DD
   * @param {Date|string} d - Fecha
   * @returns {string}
   */
  function formatDate(d) {
    const date = d instanceof Date ? d : new Date(d);
    return date.toISOString().split('T')[0];
  }

  /**
   * Formatea fecha para display local
   * @param {string} iso - Fecha en formato ISO
   * @returns {string}
   */
  function formatDateTime(iso) {
    if (!iso) return '—';
    const date = new Date(iso);
    return date.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Calcula tiempo relativo (hace X min/horas/días)
   * @param {string} iso - Fecha en formato ISO
   * @returns {string}
   */
  function timeAgo(iso) {
    if (!iso) return '—';
    
    const date = new Date(iso);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'ahora';
    if (diffMins < 60) return `hace ${diffMins} min`;
    if (diffHours < 24) return `hace ${diffHours}h`;
    if (diffDays === 1) return 'ayer';
    return `hace ${diffDays}d`;
  }

  /**
   * Formatea número con separadores de miles
   * @param {number} n 
   */
  function formatNumber(n) {
    return Number(n).toLocaleString('es-AR');
  }

  /* ─── VALIDACIÓN ─────────────────────────────────────────── */

  /**
   * Valida un campo requerido
   * @param {string} value 
   * @returns {boolean}
   */
  function isRequired(value) {
    return value !== null && value !== undefined && String(value).trim() !== '';
  }

  /**
   * Valida un email
   * @param {string} email 
   */
  function isEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Valida un número de teléfono argentino
   * @param {string} phone 
   */
  function isPhone(phone) {
    return /^54\d{10,11}$/.test(phone.replace(/\D/g, ''));
  }

  /* ─── DOM UTILITIES ──────────────────────────────────────── */

  /**
   * Limpia los valores de un formulario
   * @param {string} formId - ID del formulario o contenedor
   */
  function clearForm(formId) {
    const container = document.getElementById(formId);
    if (!container) return;
    
    container.querySelectorAll('input, select, textarea').forEach(field => {
      if (field.type === 'checkbox' || field.type === 'radio') {
        field.checked = false;
      } else {
        field.value = '';
      }
    });
  }

  /**
   * Obtiene valores de un formulario como objeto
   * @param {string} formId 
   * @returns {Object}
   */
  function getFormData(formId) {
    const container = document.getElementById(formId);
    if (!container) return {};
    
    const data = {};
    container.querySelectorAll('input, select, textarea').forEach(field => {
      if (field.name) {
        if (field.type === 'checkbox') {
          data[field.name] = field.checked;
        } else if (field.type === 'number') {
          data[field.name] = parseFloat(field.value) || 0;
        } else {
          data[field.name] = field.value;
        }
      }
    });
    return data;
  }

  /**
   * Setea valores en un formulario
   * @param {string} formId 
   * @param {Object} data 
   */
  function setFormData(formId, data) {
    const container = document.getElementById(formId);
    if (!container) return;
    
    Object.entries(data).forEach(([key, value]) => {
      const field = container.querySelector(`[name="${key}"], #${key}`);
      if (field) {
        if (field.type === 'checkbox') {
          field.checked = Boolean(value);
        } else {
          field.value = value;
        }
      }
    });
  }

  /**
   * Crea elemento DOM con atributos
   * @param {string} tag 
   * @param {Object} attrs 
   * @param {string|Node} content 
   */
  function createElement(tag, attrs = {}, content = '') {
    const el = document.createElement(tag);
    
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'className') {
        el.className = value;
      } else if (key === 'dataset') {
        Object.entries(value).forEach(([dkey, dval]) => {
          el.dataset[dkey] = dval;
        });
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        el.setAttribute(key, value);
      }
    });
    
    if (content) {
      if (typeof content === 'string') {
        el.innerHTML = content;
      } else {
        el.appendChild(content);
      }
    }
    
    return el;
  }

  /* ─── CONFIRM DIALOG ─────────────────────────────────────── */

  /**
   * Diálogo de confirmación personalizado
   * @param {string} message 
   * @returns {Promise<boolean>}
   */
  function confirm(message) {
    return new Promise((resolve) => {
      // Usar confirm nativo por ahora, se puede mejorar con modal custom
      resolve(window.confirm(message));
    });
  }

  /**
   * Alert personalizado
   * @param {string} message 
   */
  function alert(message) {
    window.alert(message);
  }

  /* ─── SCROLL & VIEWPORT ──────────────────────────────────── */

  /**
   * Scroll suave a un elemento
   * @param {string|Element} target 
   * @param {number} offset 
   */
  function scrollTo(target, offset = 0) {
    const element = typeof target === 'string' ? document.getElementById(target) : target;
    if (!element) return;
    
    const top = element.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  /**
   * Verifica si elemento está en viewport
   * @param {Element} element 
   */
  function isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
  }

  // Event listener global para cerrar modales al hacer click fuera
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      e.target.classList.remove('active');
      document.body.style.overflow = '';
    }
  });

  // API pública
  return {
    // Navegación
    showScreen,
    
    // Modales
    openModal,
    closeModal,
    closeAllModals,
    
    // Notificaciones
    showToast,
    
    // Loading
    loading,
    withLoading,
    
    // Colores
    getNextColorClass,
    resetColors,
    getColorClass,
    
    // Formateo
    formatMoney,
    formatDate,
    formatDateTime,
    timeAgo,
    formatNumber,
    
    // Validación
    isRequired,
    isEmail,
    isPhone,
    
    // DOM
    clearForm,
    getFormData,
    setFormData,
    createElement,
    
    // Dialogs
    confirm,
    alert,
    
    // Scroll
    scrollTo,
    isInViewport
  };
})();