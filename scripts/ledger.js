// ============================================================================
// SCRIPTS/LEDGER.JS - Registro de Ventas (lee la base local compartida)
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    cargarRegistro();
    escucharCambiosDinner(() => cargarRegistro());
});

function formatearMonedaRegistro(valor) {
    const numero = Number(valor);
    const seguro = isNaN(numero) ? 0 : numero;
    return `$ ${seguro.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function cargarRegistro() {
    const contenido = document.getElementById('content');
    if (!contenido) return;
    try {
        const ventas = await dbObtenerVentas();
        renderizarRegistro(ventas);
    } catch (error) {
        contenido.innerHTML = `<p style="color: #dc2626; padding: 24px;">Error al cargar el registro: ${error && error.message ? error.message : ''}</p>`;
    }
}

function renderizarRegistro(ventas = []) {
    const contenido = document.getElementById('content');
    if (!contenido) return;

    const ordenadas = ventas.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    const totalGeneral = ordenadas.reduce((suma, venta) => suma + (Number(venta.total) || 0), 0);

    let filas = '';
    if (ordenadas.length === 0) {
        filas = `<tr><td colspan="7" style="padding: 16px; text-align: center; opacity: 0.7; font-style: italic;">No hay ventas registradas.</td></tr>`;
    } else {
        ordenadas.forEach(venta => {
            const asociados = (venta.asociados || []).filter(a => a.cantidad > 0 || a.faltante > 0);
            const detalleAsociados = asociados.length > 0
                ? `<div style="font-size: 0.75rem; opacity: 0.8;">🧩 ${asociados.map(a => `${a.nombre} ×${a.cantidad}${a.faltante > 0 ? ` (faltó ${a.faltante})` : ''}`).join(', ')}</div>`
                : '';
            const pago = (!venta.pago || venta.pago === 'Fiado' || venta.pago === 'pendiente') ? 'Pago pendiente' : venta.pago;
            filas += `
                <tr style="border-bottom: 1px solid var(--color-border);">
                    <td style="padding: 10px;">${venta.id}</td>
                    <td style="padding: 10px;">${venta.cliente || '-'}</td>
                    <td style="padding: 10px;">${venta.fecha ? new Date(venta.fecha).toLocaleString() : '-'}</td>
                    <td style="padding: 10px;">${venta.nombre}${detalleAsociados}</td>
                    <td style="padding: 10px; text-align: center;">${venta.cantidad}</td>
                    <td style="padding: 10px;">${pago}</td>
                    <td style="padding: 10px; text-align: right;">${formatearMonedaRegistro(venta.total)}</td>
                </tr>
            `;
        });
    }

    contenido.innerHTML = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <h2 style="margin: 0; color: var(--color-text);">Registro de Ventas</h2>
                <span style="font-weight: 700; color: var(--color-text);">Total: ${formatearMonedaRegistro(totalGeneral)}</span>
            </div>
            <p style="margin: 0 0 20px 0; color: var(--color-text); opacity: 0.75;">Historial de pedidos cobrados</p>
            <div class="crud-interface">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background-color: var(--color-border);">
                            <th style="padding: 10px; text-align: left;">ID</th>
                            <th style="padding: 10px; text-align: left;">Cliente</th>
                            <th style="padding: 10px; text-align: left;">Fecha</th>
                            <th style="padding: 10px; text-align: left;">Ítem</th>
                            <th style="padding: 10px; text-align: center;">Cant.</th>
                            <th style="padding: 10px; text-align: left;">Pago</th>
                            <th style="padding: 10px; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>${filas}</tbody>
                </table>
            </div>
        </div>
    `;
}
