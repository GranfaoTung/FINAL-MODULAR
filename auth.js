/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - AUTHENTICATION MODULE
═══════════════════════════════════════════════════════════════ */

/**
 * Módulo de autenticación
 * Maneja login con PIN, sesión de usuario y logout
 */
const Auth = (() => {
  // Estado de sesión
  let currentUser = null;
  let sessionStartTime = null;

  /* ─── GETTERS / SETTERS ──────────────────────────────────── */

  /**
   * Obtiene el usuario actual
   * @returns {Object|null}
   */
  function getUser() {
    return currentUser;
  }

  /**
   * Setea el usuario actual (uso interno)
   * @param {Object} user 
   */
  function setUser(user) {
    currentUser = user;
    sessionStartTime = user ? new Date() : null;
  }

  /**
   * Verifica si hay sesión activa
   * @returns {boolean}
   */
  function isAuthenticated() {
    return currentUser !== null;
  }

  /**
   * Obtiene el rol del usuario actual
   * @returns {string|null}
   */
  function getRole() {
    return currentUser?.rol?.toUpperCase() || null;
  }

  /**
   * Verifica si el usuario tiene un rol específico
   * @param {...string} roles 
   * @returns {boolean}
   */
  function hasRole(...roles) {
    const userRole = getRole();
    return userRole !== null && roles.includes(userRole);
  }

  /* ─── LOGIN ──────────────────────────────────────────────── */

  /**
   * Intenta login con PIN
   * @param {string} pin - PIN de 4 dígitos
   * @returns {Promise<{ok: boolean, user?: Object, msg?: string}>}
   */
  async function login(pin) {
    // Validaciones básicas
    if (!pin || pin.length !== 4) {
      return { ok: false, msg: 'PIN debe tener 4 dígitos' };
    }

    if (!/^\d{4}$/.test(pin)) {
      return { ok: false, msg: 'PIN debe contener solo números' };
    }

    const db = DB.get();
    if (!db) {
      return { ok: false, msg: 'Error de conexión a base de datos' };
    }

    try {
      const { data, error } = await db
        .from('empleados')
        .select('*')
        .eq('pin', pin)
        .eq('activo', 'SI')
        .single();

      if (error) {
        console.error('Error de login:', error);
        return { ok: false, msg: 'PIN incorrecto' };
      }

      if (!data) {
        return { ok: false, msg: 'PIN incorrecto' };
      }

      // Login exitoso
      setUser(data);
      
      // Log de acceso (opcional, no bloqueante)
      logAccess(data.id, 'login').catch(console.error);

      return { ok: true, user: data };

    } catch (err) {
      console.error('Excepción en login:', err);
      return { ok: false, msg: 'Error de sistema' };
    }
  }

  /**
   * Logout de la sesión actual
   */
  function logout() {
    if (currentUser) {
      // Log de salida (opcional, no bloqueante)
      logAccess(currentUser.id, 'logout').catch(console.error);
    }
    
    currentUser = null;
    sessionStartTime = null;
  }

  /**
   * Cierra sesión y limpia todo
   */
  function clearSession() {
    logout();
    // No limpiamos DB para mantener la configuración
  }

  /* ─── SESSION INFO ───────────────────────────────────────── */

  /**
   * Obtiene tiempo de sesión en minutos
   * @returns {number}
   */
  function getSessionDuration() {
    if (!sessionStartTime) return 0;
    return Math.floor((new Date() - sessionStartTime) / 60000);
  }

  /**
   * Verifica si la sesión expiró (opcional, por tiempo)
   * @param {number} maxMinutes - Máximo de minutos permitidos
   * @returns {boolean}
   */
  function isSessionExpired(maxMinutes = 480) { // 8 horas por defecto
    return getSessionDuration() > maxMinutes;
  }

  /* ─── PERMISSIONS ────────────────────────────────────────── */

  /**
   * Verifica si puede aprobar cargas
   * (Capataz no puede aprobar sus propias cargas)
   * @param {string} empleadoId - ID del empleado que cargó
   * @returns {boolean}
   */
  function canApprove(empleadoId) {
    if (!isAuthenticated()) return false;
    
    const role = getRole();
    
    // Dueño puede aprobar todo
    if (role === 'DUENO') return true;
    
    // Capataz puede aprobar, pero no sus propias cargas
    if (role === 'CAPATAZ') {
      return currentUser.id !== empleadoId;
    }
    
    // Empleado no puede aprobar
    return false;
  }

  /**
   * Verifica si puede crear/editar empleados
   * @returns {boolean}
   */
  function canManageEmployees() {
    return hasRole('DUENO', 'CAPATAZ');
  }

  /**
   * Verifica si puede ver reportes completos
   * @returns {boolean}
   */
  function canViewReports() {
    return hasRole('DUENO');
  }

  /**
   * Verifica si puede modificar precios
   * @returns {boolean}
   */
  function canManagePrices() {
    return hasRole('DUENO');
  }

  /* ─── HELPERS ────────────────────────────────────────────── */

  /**
   * Registra acceso en base de datos (opcional)
   * @param {string} empleadoId 
   * @param {string} tipo 
   */
  async function logAccess(empleadoId, tipo) {
    try {
      const db = DB.get();
      if (!db) return;
      
      await db.from('log_accesos').insert({
        empleado_id: empleadoId,
        tipo: tipo,
        fecha: new Date().toISOString(),
        user_agent: navigator.userAgent.substring(0, 200)
      });
    } catch {
      // Silenciar errores de logging
    }
  }

  /**
   * Obtiene nombre del usuario actual
   * @returns {string}
   */
  function getUserName() {
    return currentUser?.nombre || 'Usuario';
  }

  /**
   * Obtiene ID del usuario actual
   * @returns {string|null}
   */
  function getUserId() {
    return currentUser?.id || null;
  }

  // API pública
  return {
    // Sesión
    getUser,
    setUser,
    isAuthenticated,
    getRole,
    hasRole,
    
    // Login/Logout
    login,
    logout,
    clearSession,
    
    // Info de sesión
    getSessionDuration,
    isSessionExpired,
    
    // Permisos
    canApprove,
    canManageEmployees,
    canViewReports,
    canManagePrices,
    
    // Helpers
    getUserName,
    getUserId
  };
})();