// ============================================================================
// SCRIPTS/LEDGER.JS - Registro de Ventas y Gastos (lee la base local compartida)
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    cargarRegistro();
    escucharCambiosDinner(() => cargarRegistro());
});

let ventasRegistro = [];
let gastosRegistro = [];

function formatearMonedaRegistro(valor) {
    const numero = Number(valor);
    const seguro = isNaN(numero) ? 0 : numero;
    return `$ ${seguro.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function cargarRegistro() {
    const contenido = document.getElementById('content');
    if (!contenido) return;
    try {
        ventasRegistro = await dbObtenerVentas();
        gastosRegistro = await dbObtenerGastos();
        renderizarRegistro();
    } catch (error) {
        contenido.innerHTML = `<p style="color: #dc2626; padding: 24px;">Error al cargar el registro: ${error && error.message ? error.message : ''}</p>`;
    }
}

function renderizarRegistro() {
    const contenido = document.getElementById('content');
    if (!contenido) return;

    const ordenadas = ventasRegistro.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    const totalGeneral = ordenadas.reduce((suma, venta) => suma + (Number(venta.total) || 0), 0);
    const totalGastos = gastosRegistro.reduce((suma, gasto) => suma + (Number(gasto.monto) || 0), 0);

    let filas = '';
    if (ordenadas.length === 0) {
        filas = `<tr><td colspan="8" style="padding: 16px; text-align: center; opacity: 0.7; font-style: italic;">No hay ventas registradas.</td></tr>`;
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
                    <td style="padding: 10px; text-align: center;">
                        <button data-accion="borrar-venta" data-id="${venta.id}" title="Borrar del registro" style="padding: 6px 8px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer;">🗑️</button>
                    </td>
                </tr>
            `;
        });
    }

    const filasGastos = gastosRegistro.length === 0
        ? `<tr><td colspan="4" style="padding: 16px; text-align: center; opacity: 0.7; font-style: italic;">No hay gastos registrados.</td></tr>`
        : gastosRegistro.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).map(gasto => `
            <tr style="border-bottom: 1px solid var(--color-border);">
                <td style="padding: 10px;">${gasto.fecha ? new Date(gasto.fecha + 'T00:00:00').toLocaleDateString() : '-'}</td>
                <td style="padding: 10px;">${gasto.detalle}</td>
                <td style="padding: 10px; text-align: right;">${formatearMonedaRegistro(gasto.monto)}</td>
                <td style="padding: 10px; text-align: center;">
                    <button data-accion="borrar-gasto" data-id="${gasto.id}" title="Borrar gasto" style="padding: 6px 8px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer;">🗑️</button>
                </td>
            </tr>
        `).join('');

    const hoy = new Date().toISOString().slice(0, 10);

    contenido.innerHTML = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
                <h2 style="margin: 0; color: var(--color-text);">Registro de Ventas</h2>
                <span style="font-weight: 700; color: var(--color-text);">Total: ${formatearMonedaRegistro(totalGeneral)}</span>
            </div>
            <p style="margin: 0 0 16px 0; color: var(--color-text); opacity: 0.75;">Historial de pedidos cobrados</p>

            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 16px;">
                <label style="font-size: 0.85rem; color: var(--color-text);">Desde:</label>
                <input type="date" id="borrar-desde" style="padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text);">
                <label style="font-size: 0.85rem; color: var(--color-text);">Hasta:</label>
                <input type="date" id="borrar-hasta" style="padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text);">
                <button data-accion="borrar-rango" style="padding: 8px 12px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.82rem;">Borrar rango</button>
                <button data-accion="borrar-todo" style="padding: 8px 12px; background: #dc2626; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.82rem;">Borrar todo</button>
            </div>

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
                            <th style="padding: 10px;"></th>
                        </tr>
                    </thead>
                    <tbody>${filas}</tbody>
                </table>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin: 28px 0 8px 0; flex-wrap: wrap; gap: 8px;">
                <h2 style="margin: 0; color: var(--color-text);">Gastos de Reposición</h2>
                <span style="font-weight: 700; color: var(--color-text);">Total: ${formatearMonedaRegistro(totalGastos)}</span>
            </div>
            <p style="margin: 0 0 16px 0; color: var(--color-text); opacity: 0.75;">Compras de mercadería para comparar con las ventas</p>

            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 16px;">
                <input type="date" id="gasto-fecha" value="${hoy}" style="padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text);">
                <input type="text" id="gasto-detalle" placeholder="Detalle (ej: 3 bandejas de jamón 200g)" style="flex: 1; min-width: 180px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text);">
                <input type="number" id="gasto-monto" step="0.01" placeholder="Monto $" style="width: 120px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text);">
                <button data-accion="agregar-gasto" style="padding: 8px 12px; background: var(--color-primary); color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.82rem;">+ Registrar gasto</button>
            </div>

            <div class="crud-interface">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background-color: var(--color-border);">
                            <th style="padding: 10px; text-align: left;">Fecha</th>
                            <th style="padding: 10px; text-align: left;">Detalle</th>
                            <th style="padding: 10px; text-align: right;">Monto</th>
                            <th style="padding: 10px;"></th>
                        </tr>
                    </thead>
                    <tbody>${filasGastos}</tbody>
                </table>
            </div>
        </div>
    `;

    contenido.onclick = manejarClicksRegistro;
}

async function manejarClicksRegistro(evento) {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;
    const accion = boton.dataset.accion;
    const id = Number(boton.dataset.id);

    if (accion === 'borrar-venta') {
        const venta = ventasRegistro.find(v => v.id === id);
        if (!venta) return;
        const ok = await pedirConfirmacionPorNombre(`¿Borrar la venta #${venta.id} (${venta.nombre} · ${formatearMonedaRegistro(venta.total)}) del registro?`);
        if (!ok) return;
        await dbEliminarVenta(id);
        cargarRegistro();
    } else if (accion === 'borrar-rango') {
        const desdeVal = document.getElementById('borrar-desde').value;
        const hastaVal = document.getElementById('borrar-hasta').value;
        if (!desdeVal && !hastaVal) return mostrarAviso('Elegí al menos una fecha (desde o hasta).');
        const desde = desdeVal ? new Date(desdeVal + 'T00:00:00') : null;
        const hasta = hastaVal ? new Date(hastaVal + 'T23:59:59.999') : null;
        const ok = await pedirConfirmacionPorNombre(`¿Borrar las ventas ${desdeVal ? 'desde ' + desdeVal : ''} ${hastaVal ? 'hasta ' + hastaVal : ''} del registro?`);
        if (!ok) return;
        const borradas = await dbEliminarVentasPorRango(desde, hasta);
        mostrarAviso(`Se borraron ${borradas} ventas del registro.`);
        cargarRegistro();
    } else if (accion === 'borrar-todo') {
        const ok = await pedirConfirmacionPorNombre('¿Borrar TODO el registro de ventas? Esta acción no se puede deshacer.');
        if (!ok) return;
        await dbEliminarTodasLasVentas();
        cargarRegistro();
    } else if (accion === 'agregar-gasto') {
        const fecha = document.getElementById('gasto-fecha').value;
        const detalle = document.getElementById('gasto-detalle').value.trim();
        const monto = parseFloat(document.getElementById('gasto-monto').value);
        if (!fecha) return mostrarAviso('Elegí la fecha del gasto.');
        if (!detalle) return mostrarAviso('Escribí un detalle del gasto.');
        if (isNaN(monto) || monto <= 0) return mostrarAviso('El monto debe ser mayor a 0.');
        await dbRegistrarGasto({ fecha, detalle, monto });
        cargarRegistro();
    } else if (accion === 'borrar-gasto') {
        const gasto = gastosRegistro.find(g => g.id === id);
        if (!gasto) return;
        const ok = await pedirConfirmacionPorNombre(`¿Borrar el gasto "${gasto.detalle}" (${formatearMonedaRegistro(gasto.monto)})?`);
        if (!ok) return;
        await dbEliminarGasto(id);
        cargarRegistro();
    }
}

// Confirmación escribiendo el nombre del negocio.
function pedirConfirmacionPorNombre(accion) {
    return new Promise((resolve) => {
        const existente = document.getElementById('modal-confirmar-borrado');
        if (existente) existente.remove();

        const nombreNegocio = (typeof config !== 'undefined' && config.nombreNegocio) ? config.nombreNegocio : 'Dinner Craft';

        const capa = document.createElement('div');
        capa.id = 'modal-confirmar-borrado';
        capa.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 3000; padding: 20px;";
        capa.innerHTML = `
            <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
                <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 1.15rem; color: var(--color-text);">Confirmar borrado</h3>
                <p style="margin: 0 0 14px 0; line-height: 1.45; font-size: 0.95rem;">${accion}</p>
                <p style="margin: 0 0 6px 0; font-size: 0.85rem;">Escribí el nombre del negocio para confirmar:</p>
                <input type="text" id="confirmar-nombre-negocio" placeholder="${nombreNegocio}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333; margin-bottom: 20px;">
                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" id="confirmar-cancelar" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                    <button type="button" id="confirmar-aceptar" disabled style="padding: 10px 18px; background: #dc2626; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; opacity: 0.5;">Aceptar</button>
                </div>
            </div>
        `;
        document.body.appendChild(capa);

        const input = document.getElementById('confirmar-nombre-negocio');
        const aceptar = document.getElementById('confirmar-aceptar');
        const cerrar = (valor) => { capa.remove(); resolve(valor); };

        input.oninput = () => {
            const coincide = input.value.trim() === nombreNegocio;
            aceptar.disabled = !coincide;
            aceptar.style.opacity = coincide ? '1' : '0.5';
        };
        document.getElementById('confirmar-cancelar').onclick = () => cerrar(false);
        aceptar.onclick = () => { if (!aceptar.disabled) cerrar(true); };
        capa.onclick = (evento) => { if (evento.target === capa) cerrar(false); };
        input.focus();
    });
}
