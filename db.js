/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - DATABASE / SUPABASE CORE
═══════════════════════════════════════════════════════════════ */

/**
 * Módulo de conexión a Supabase
 * Maneja la configuración, inicialización y acceso al cliente
 */
const DB = (() => {
  // Estado interno
  let client = null;
  
  // Keys para localStorage
  const STORAGE_KEYS = {
    URL: 'panal_supabase_url',
    KEY: 'panal_supabase_key'
  };

  /**
   * Inicializa la conexión a Supabase
   * @returns {boolean} true si se conectó correctamente
   */
  function init() {
    const url = localStorage.getItem(STORAGE_KEYS.URL);
    const key = localStorage.getItem(STORAGE_KEYS.KEY);
    
    if (url && key) {
      try {
        client = supabase.createClient(url, key);
        console.log('✓ Supabase conectado');
        return true;
      } catch (error) {
        console.error('Error al conectar Supabase:', error);
        return false;
      }
    }
    return false;
  }

  /**
   * Guarda nueva configuración y conecta
   * @param {string} url - URL del proyecto Supabase
   * @param {string} key - Anon Key
   * @returns {boolean} true si se guardó y conectó
   */
  function save(url, key) {
    if (!url || !key) {
      console.error('URL y Key son requeridos');
      return false;
    }
    
    if (!url.startsWith('https://')) {
      console.error('URL debe comenzar con https://');
      return false;
    }
    
    localStorage.setItem(STORAGE_KEYS.URL, url.trim());
    localStorage.setItem(STORAGE_KEYS.KEY, key.trim());
    
    return init();
  }

  /**
   * Obtiene el cliente de Supabase
   * @returns {SupabaseClient|null}
   */
  function get() {
    return client;
  }

  /**
   * Verifica si hay configuración guardada
   * @returns {boolean}
   */
  function hasConfig() {
    return !!(localStorage.getItem(STORAGE_KEYS.URL) && 
              localStorage.getItem(STORAGE_KEYS.KEY));
  }

  /**
   * Elimina la configuración (logout completo)
   */
  function clear() {
    localStorage.removeItem(STORAGE_KEYS.URL);
    localStorage.removeItem(STORAGE_KEYS.KEY);
    client = null;
  }

  /**
   * Test de conexión simple
   * @returns {Promise<boolean>}
   */
  async function test() {
    if (!client) return false;
    
    try {
      const { data, error } = await client.from('empleados').select('count', { count: 'exact', head: true });
      return !error;
    } catch {
      return false;
    }
  }

  // API pública
  return {
    init,
    save,
    get,
    hasConfig,
    clear,
    test
  };
})();