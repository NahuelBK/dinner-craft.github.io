// ============================================================================
// SCRIPTS/INVENTORY.JS - Vista de Inventario
// Comparte la misma base de ítems que Catálogo (scripts/db.js).
// Inventario gestiona: stock, ventas (con descuentos) y borrado de ítems.
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    sembrarDatosInicialesDinner().then(cargarInventario);
    escucharCambiosDinner(() => cargarInventario());
});

let itemsInventarioCache = [];

async function cargarInventario() {
    itemsInventarioCache = await dbObtenerItems();
    const ventas = await dbObtenerVentas();
    renderizarInventario(itemsInventarioCache, ventas);
}

function renderizarInventario(items = [], ventas = []) {
    const contenido = document.getElementById('content');
    if (!contenido) return;

    let html = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: var(--color-text); margin: 0; font-weight: 700; font-size: 1.5rem;">Gestión de Inventario</h2>
                <button id="btn-nuevo-item-inventario" style="padding: 12px 20px; background: var(--color-primary); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">+ Nuevo ítem</button>
            </div>
            <p style="margin: 0 0 20px 0; color: var(--color-text); opacity: 0.75;">Stock y movimientos de productos</p>
    `;

    if (items.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">No hay ítems en inventario todavía.</p>`;
    } else {
        html += `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px;">`;
        items.forEach(item => {
            const enCatalogo = item.catalogado === true;
            html += `
                <div style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 24px; box-shadow: 0 6px 16px rgba(0,0,0,0.06);">
                    <h3 style="margin: 0 0 10px 0; font-size: 1.05rem; color: var(--color-text);">${item.nombre}</h3>
                    <p style="margin: 0 0 4px 0; font-size: 0.85rem; color: var(--color-text); opacity: 0.7;">Stock Actual</p>
                    <p style="margin: 0 0 10px 0; font-size: 2rem; font-weight: 700; color: var(--color-primary);">${item.stock}</p>
                    <p style="margin: 0 0 16px 0; font-size: 0.8rem; ${enCatalogo ? 'color: #15803d;' : 'color: var(--color-text); opacity: 0.6;'}">
                        ${enCatalogo ? '● Visible en Catálogo' : '○ Oculto en Catálogo'}
                    </p>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button data-accion="vender" data-id="${item.id}" style="padding: 8px 12px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">Registrar Venta</button>
                        <button data-accion="reponer" data-id="${item.id}" style="padding: 8px 12px; background: var(--color-border); color: var(--color-text); border: none; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">+ Reponer</button>
                        <button data-accion="eliminar" data-id="${item.id}" style="padding: 8px 12px; background: transparent; color: #b91c1c; border: 1px solid #b91c1c; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">Eliminar</button>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
    }

    html += `<hr style="margin: 32px 0; border: none; border-top: 1px solid var(--color-border);">
        <h3 style="margin: 0 0 14px 0; font-size: 1.05rem; color: var(--color-text);">Historial de Ventas</h3>`;

    if (ventas.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">Todavía no se registraron ventas.</p>`;
    } else {
        const ventasOrdenadas = ventas.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 15);
        html += `<ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px;">`;
        ventasOrdenadas.forEach(venta => {
            const fecha = new Date(venta.fecha).toLocaleString();
            const extras = (venta.descontados || []).length > 0
                ? ` · descontó ${venta.descontados.map(d => `${d.nombre} x${d.cantidad}`).join(', ')}`
                : '';
            html += `<li style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 8px; padding: 10px 16px; font-size: 0.88rem; color: var(--color-text);">
                [${fecha}] ${venta.nombre} · vendidos: ${venta.cantidad}${extras}
            </li>`;
        });
        html += `</ul>`;
    }

    html += `</div>`;
    contenido.innerHTML = html;

    const btnNuevo = document.getElementById('btn-nuevo-item-inventario');
    if (btnNuevo) btnNuevo.onclick = abrirModalNuevoItemInventario;

    contenido.onclick = (evento) => {
        const boton = evento.target.closest('button[data-accion]');
        if (!boton) return;
        const id = Number(boton.dataset.id);
        const accion = boton.dataset.accion;
        if (accion === 'vender') registrarVentaItem(id);
        else if (accion === 'reponer') reponerStock(id);
        else if (accion === 'eliminar') eliminarItemInventario(id);
    };
}

// ---------------------------------------------------------------------------
// Acciones de stock
// ---------------------------------------------------------------------------
async function registrarVentaItem(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return alert('Ítem no encontrado en inventario.');

    const cantidad = parseInt(prompt(`¿Cuántas unidades de "${item.nombre}" se venden?`), 10);
    if (isNaN(cantidad) || cantidad <= 0) return alert('Cantidad inválida.');
    if (item.stock < cantidad) return alert('Error: Stock insuficiente.');

    if (!confirm('¿Está seguro de que desea registrar esta venta?')) return;

    item.stock -= cantidad;
    await dbGuardarItem(item, false);

    const descontados = [];
    for (const idExtra of item.descuentaCon || []) {
        const extra = itemsInventarioCache.find(i => i.id === idExtra);
        if (!extra) continue;
        const aDescontar = Math.min(extra.stock, cantidad);
        if (aDescontar <= 0) continue;
        extra.stock -= aDescontar;
        await dbGuardarItem(extra, false);
        descontados.push({ id: extra.id, nombre: extra.nombre, cantidad: aDescontar });
    }

    await dbRegistrarVentaDinner({
        fecha: new Date().toISOString(),
        itemId: item.id,
        nombre: item.nombre,
        cantidad,
        descontados
    });

    avisarCambioDinner();
    alert(`Venta registrada. Stock restante de "${item.nombre}": ${item.stock}`);
    cargarInventario();
}

async function reponerStock(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    const cantidad = parseInt(prompt(`¿Cuántas unidades de "${item.nombre}" ingresa al stock?`), 10);
    if (isNaN(cantidad) || cantidad <= 0) return alert('Cantidad inválida.');
    item.stock += cantidad;
    await dbGuardarItem(item);
    cargarInventario();
}

async function eliminarItemInventario(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    if (!confirm(`¿Eliminar "${item.nombre}" definitivamente? Esta acción no se puede deshacer y desaparece también del catálogo.`)) return;
    await dbEliminarItem(itemId);
    cargarInventario();
}

// ---------------------------------------------------------------------------
// Nuevo ítem
// ---------------------------------------------------------------------------
function abrirModalNuevoItemInventario() {
    const existente = document.getElementById('modal-nuevo-item-inventario');
    if (existente) existente.remove();

    const capa = document.createElement('div');
    capa.id = 'modal-nuevo-item-inventario';
    capa.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 2000;";
    capa.innerHTML = `
        <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
            <h3 style="margin-top: 0; margin-bottom: 20px; font-size: 1.2rem; color: var(--color-text);">Crear Nuevo Ítem</h3>
            <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Nombre:</label>
                <input type="text" id="invNuevoNombre" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
            </div>
            <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Stock Inicial:</label>
                <input type="number" id="invNuevoStock" value="0" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
            </div>
            <div style="margin-bottom: 20px; display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="invNuevoCatalogado" checked style="width: 18px; height: 18px; cursor: pointer;">
                <label for="invNuevoCatalogado" style="font-size: 0.9rem; color: var(--color-text); cursor: pointer;">Mostrar también en Catálogo</label>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button type="button" id="invNuevoCancelar" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                <button type="button" id="invNuevoGuardar" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Guardar Ítem</button>
            </div>
        </div>
    `;
    document.body.appendChild(capa);

    document.getElementById('invNuevoNombre').focus();
    document.getElementById('invNuevoCancelar').onclick = () => capa.remove();
    capa.onclick = (evento) => { if (evento.target === capa) capa.remove(); };
    document.getElementById('invNuevoGuardar').onclick = () => {
        const nombre = document.getElementById('invNuevoNombre').value.trim();
        if (!nombre) return alert('Ingresá al menos el nombre del ítem.');
        dbGuardarItem({
            nombre,
            precio: null,
            stock: parseInt(document.getElementById('invNuevoStock').value, 10) || 0,
            catalogado: document.getElementById('invNuevoCatalogado').checked,
            descuentaCon: [],
            fechaCreacion: new Date().toISOString()
        }).then(() => {
            capa.remove();
            cargarInventario();
        });
    };
}
