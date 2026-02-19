/* ═══════════════════════════════════════════════════════════════
   PANAL v12.5 - REPORTS MODULE (Unified)
═══════════════════════════════════════════════════════════════ */

/**
 * Módulo de reportes unificado
 * Combina WhatsApp, Email y PDF en una sola API
 */
const Reports = (() => {
  // Estado compartido
  let liquidacionData = null;
  let resumenData = null;

  /* ─── STATE MANAGEMENT ───────────────────────────────────── */

  function setLiquidacionData(data) {
    liquidacionData = data;
  }

  function setResumenData(data) {
    resumenData = data;
  }

  function getLiquidacionData() {
    return liquidacionData;
  }

  /* ─── WHATSAPP ───────────────────────────────────────────── */

  async function shareWhatsApp(tipo = 'liquidacion') {
    let texto = '';

    if (tipo === 'liquidacion' && liquidacionData) {
      texto = generarTextoLiquidacion();
    } else if (tipo === 'resumen') {
      texto = await generarTextoResumen();
    } else {
      UI.showToast('No hay datos para compartir', 'error');
      return;
    }

    if (!texto) {
      UI.showToast('Error generando mensaje', 'error');
      return;
    }

    const encoded = encodeURIComponent(texto);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  }

  function sendWhatsApp() {
    const content = document.getElementById('report-content');
    if (!content) {
      UI.showToast('No hay contenido', 'error');
      return;
    }
    const texto = extraerTextoDeHTML(content.innerHTML);
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  }

  /* ─── EMAIL ──────────────────────────────────────────────── */

  async function shareEmail(tipo = 'liquidacion') {
    let subject = '';
    let body = '';

    if (tipo === 'liquidacion' && liquidacionData) {
      subject = generarSubjectEmail();
      body = generarBodyEmail();
    } else if (tipo === 'resumen') {
      subject = '🍯 PanAl - Resumen de Producción';
      body = await generarBodyResumenEmail();
    } else {
      UI.showToast('No hay datos para compartir', 'error');
      return;
    }

    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
  }

  function sendEmail() {
    const content = document.getElementById('report-content');
    if (!content) {
      UI.showToast('No hay contenido', 'error');
      return;
    }
    const subject = 'PanAl v12.5 - Reporte';
    const body = content.innerText;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
  }

  /* ─── PDF/IMAGE ──────────────────────────────────────────── */

  async function downloadPDF(tipo = 'liquidacion') {
    const elementId = tipo === 'liquidacion' ? 'report-content' : 'report-content';
    await downloadImage(elementId, `panal-${tipo}-${Date.now()}.png`);
  }

  async function downloadImage(elementId, filename) {
    const element = document.getElementById(elementId);

    if (!element || !element.innerHTML.trim()) {
      UI.showToast('No hay contenido para descargar', 'error');
      return;
    }

    if (typeof html2canvas === 'undefined') {
      UI.showToast('Librería no disponible', 'error');
      return;
    }

    UI.loading(true);
    UI.showToast('Generando imagen...', 'info');

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false
      });

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1.0));

      if (!blob) throw new Error('No se pudo generar');

      // Descargar
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `panal-reporte-${new Date().toISOString().split('T')[0]}.png`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 100);

      UI.showToast('✓ Imagen descargada', 'success');

    } catch (error) {
      console.error('Error:', error);
      UI.showToast('Error al generar imagen', 'error');
    }

    UI.loading(false);
  }

  /* ─── HELPERS ────────────────────────────────────────────── */

  function generarTextoLiquidacion() {
    if (!liquidacionData) return '';
    const { periodo, liquidaciones, totalGeneral } = liquidacionData;

    let texto = `*🍯 PANAL v12.5 - LIQUIDACIÓN*\n`;
    texto += `📅 ${formatearFecha(periodo.desde)} al ${formatearFecha(periodo.hasta)}\n`;
    texto += `━━━━━━━━━━━━━━━━━━━━\n\n`;

    liquidaciones.forEach(liq => {
      texto += `*${liq.empleado.nombre}* ${getEmojiRol(liq.empleado.rol)}\n`;
      texto += `📦 ${liq.totalRollos} rollos\n`;
      texto += `💵 Base: ${formatearMoneda(liq.base)}\n`;
      if (liq.bonus > 0) texto += `⭐ Bonus: ${formatearMoneda(liq.bonus)}\n`;
      if (liq.plus > 0) texto += `👑 Plus: ${formatearMoneda(liq.plus)}\n`;
      texto += `💰 *Total: ${formatearMoneda(liq.total)}*\n\n`;
    });

    texto += `━━━━━━━━━━━━━━━━━━━━\n`;
    texto += `💵 *TOTAL: ${formatearMoneda(totalGeneral)}*\n`;
    texto += `Generado: ${new Date().toLocaleString('es-AR')}`;

    return texto;
  }

  async function generarTextoResumen() {
    const hoy = new Date().toISOString().split('T')[0];

    try {
      const { data, error } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(nombre), precios(tamano)')
        .eq('estado', 'aprobado')
        .gte('fecha_carga', hoy);

      if (error) throw error;

      if (!data || data.length === 0) {
        return `*🍯 PANAL v12.5*\n📅 ${formatearFecha(hoy)}\n\nSin producción hoy.`;
      }

      const porEmp = {};
      data.forEach(r => {
        const nom = r.empleados?.nombre || 'Desconocido';
        if (!porEmp[nom]) porEmp[nom] = { rollos: 0, tamanos: {} };
        porEmp[nom].rollos++;
        const tam = r.precios?.tamano || 'Sin tamaño';
        porEmp[nom].tamanos[tam] = (porEmp[nom].tamanos[tam] || 0) + 1;
      });

      let texto = `*🍯 PANAL v12.5 - RESUMEN*\n📅 ${formatearFecha(hoy)}\n━━━━━━━━━━━━━━━━━━━━\n\n`;

      Object.entries(porEmp).forEach(([nombre, info]) => {
        texto += `*${nombre}*: ${info.rollos} rollos\n`;
        Object.entries(info.tamanos).forEach(([tam, cant]) => {
          texto += `  • ${tam}: ${cant}\n`;
        });
        texto += `\n`;
      });

      texto += `━━━━━━━━━━━━━━━━━━━━\n📦 *TOTAL: ${data.length} rollos*`;

      return texto;

    } catch (error) {
      return `*🍯 PANAL v12.5*\nError al generar resumen.`;
    }
  }

  function generarSubjectEmail() {
    if (!liquidacionData) return '';
    const { periodo } = liquidacionData;
    return `🍯 PanAl v12.5 - Liquidación ${formatearFecha(periodo.desde)} al ${formatearFecha(periodo.hasta)}`;
  }

  function generarBodyEmail() {
    if (!liquidacionData) return '';
    const { periodo, liquidaciones, totalGeneral } = liquidacionData;

    let body = `PANAL v12.5 - LIQUIDACIÓN\n`;
    body += `========================\n\n`;
    body += `Período: ${formatearFecha(periodo.desde)} al ${formatearFecha(periodo.hasta)}\n\n`;

    liquidaciones.forEach((liq, i) => {
      body += `${i + 1}. ${liq.empleado.nombre.toUpperCase()} (${liq.empleado.rol})\n`;
      body += `   Rollos: ${liq.totalRollos}\n`;
      body += `   Base: ${formatearMoneda(liq.base)}\n`;
      if (liq.bonus > 0) body += `   Bonus: ${formatearMoneda(liq.bonus)}\n`;
      if (liq.plus > 0) body += `   Plus: ${formatearMoneda(liq.plus)}\n`;
      body += `   TOTAL: ${formatearMoneda(liq.total)}\n\n`;
    });

    body += `TOTAL GENERAL: ${formatearMoneda(totalGeneral)}\n`;
    body += `Generado: ${new Date().toLocaleString('es-AR')}`;

    return body;
  }

  async function generarBodyResumenEmail() {
    const hoy = new Date().toISOString().split('T')[0];

    try {
      const { data } = await DB.get()
        .from('carga_rollos')
        .select('*, empleados!empleado_id(nombre)')
        .eq('estado', 'aprobado')
        .gte('fecha_carga', hoy);

      let body = `PANAL v12.5 - RESUMEN DEL DÍA\n`;
      body += `Fecha: ${formatearFecha(hoy)}\n\n`;

      if (!data || data.length === 0) {
        body += `Sin producción registrada.\n`;
        return body;
      }

      const porEmp = {};
      data.forEach(r => {
        const nom = r.empleados?.nombre || 'Desconocido';
        porEmp[nom] = (porEmp[nom] || 0) + 1;
      });

      Object.entries(porEmp).forEach(([nombre, cant]) => {
        body += `${nombre}: ${cant} rollos\n`;
      });

      body += `\nTOTAL: ${data.length} rollos`;

      return body;

    } catch (error) {
      return 'Error al generar resumen.';
    }
  }

  function extraerTextoDeHTML(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return `*🍯 PANAL v12.5*\n\n${tmp.innerText.trim()}`;
  }

  function formatearMoneda(valor) {
    return '$' + Math.round(valor).toLocaleString('es-AR');
  }

  function formatearFecha(fechaStr) {
    if (!fechaStr) return '';
    const [year, month, day] = fechaStr.split('-');
    return `${day}/${month}/${year}`;
  }

  function getEmojiRol(rol) {
    const emojis = { 'DUENO': '👑', 'CAPATAZ': '⭐', 'EMPLEADO': '👷' };
    return emojis[rol] || '👤';
  }

  /* ─── API PÚBLICA ────────────────────────────────────────── */

  return {
    // State
    setLiquidacionData,
    setResumenData,
    getLiquidacionData,

    // WhatsApp
    shareWhatsApp,
    sendWhatsApp,

    // Email
    shareEmail,
    sendEmail,

    // PDF/Image
    downloadPDF,
    downloadImage
  };

})();