// ============================================================================
// SCRIPTS/INVENTORY.JS - Vista de Inventario
// Comparte la misma base de ítems que Catálogo (scripts/db.js).
// Inventario gestiona: stock, ventas (con productos asociados) y borrado de ítems.
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    iniciarInventario();
    escucharCambiosDinner(() => cargarInventario());
});

let itemsInventarioCache = [];

async function iniciarInventario() {
    try {
        await sembrarDatosInicialesDinner();
        await cargarInventario();
    } catch (error) {
        console.error('Inventario: fallo al cargar datos:', error);
        const contenido = document.getElementById('content');
        if (contenido) {
            contenido.innerHTML = `<p style="color: #dc2626; padding: 24px;">Error: no se pudo cargar el inventario. ${error && error.message ? error.message : ''}</p>`;
        }
    }
}

async function cargarInventario() {
    itemsInventarioCache = await dbObtenerItems();
    const ventas = await dbObtenerVentas();
    renderizarInventario(itemsInventarioCache, ventas);
}

function renderizarInventario(items = [], ventas = []) {
    const contenido = document.getElementById('content');
    if (!contenido) return;

    const nombrePorId = {};
    items.forEach(item => { nombrePorId[item.id] = item.nombre; });

    let html = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: var(--color-text); margin: 0; font-weight: 700; font-size: 1.5rem;">Gestión de Inventario</h2>
                <button id="btn-nuevo-item-inventario" style="padding: 12px 20px; background: var(--color-primary); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">+ Nuevo ítem</button>
            </div>
            <h3 style="margin-bottom: 20px; font-size: 1.1rem; color: var(--color-text);">Ítems en Inventario</h3>
    `;

    if (items.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">No hay ítems en inventario todavía.</p>`;
    } else {
        html += `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px;">`;
        items.forEach(item => {
            const enCatalogo = item.catalogado === true;
            const asociados = item.asociados || [];

            const lineasAsociados = asociados.map(sub => {
                const extra = items.find(i => i.id === sub.id);
                if (!extra) return `<p style="margin: 0 0 4px 0;">🧩 ${nombrePorId[sub.id] || 'Ítem borrado'} ×${sub.cantidad}</p>`;
                const alcanza = extra.stock >= sub.cantidad;
                return `<p style="margin: 0 0 4px 0; color: ${alcanza ? 'inherit' : '#dc2626'};">
                    🧩 ${extra.nombre} ×${sub.cantidad} <span style="opacity: 0.7;">(hay ${extra.stock})</span>
                </p>`;
            }).join('');

            const faltantes = asociados
                .map(sub => {
                    const extra = items.find(i => i.id === sub.id);
                    if (!extra || extra.stock >= sub.cantidad) return null;
                    return `${extra.nombre} (hay ${extra.stock}, necesita ${sub.cantidad})`;
                })
                .filter(Boolean);

            html += `
                <div style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 24px; box-shadow: 0 6px 16px rgba(0,0,0,0.06); display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                            <div style="width: 48px; height: 48px; border-radius: 50%; background: var(--color-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: bold; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
                                ${item.nombre ? item.nombre.charAt(0).toUpperCase() : 'I'}
                            </div>
                            <div>
                                <h4 style="margin: 0 0 4px 0; font-size: 1.1rem; color: var(--color-text); font-weight: 600;">${item.nombre}</h4>
                                <p style="margin: 0; font-size: 0.8rem; ${enCatalogo ? 'color: #15803d;' : 'color: var(--color-text); opacity: 0.6;'}">
                                    ${enCatalogo ? '● Visible en Catálogo' : '○ Oculto en Catálogo'}
                                </p>
                            </div>
                        </div>

                        <div style="background: rgba(0,0,0,0.02); padding: 12px; border-radius: 8px; margin-bottom: 16px; font-size: 0.85rem; color: var(--color-text);">
                            <p style="margin: 0 0 6px 0;"><strong>Stock Actual:</strong> <span style="font-size: 1.5rem; font-weight: 700; color: var(--color-primary);">${item.stock}</span></p>
                            ${lineasAsociados}
                            ${faltantes.length > 0
                                ? `<p style="margin: 8px 0 0 0; color: #dc2626; font-weight: 600;">⚠ Reponer: ${faltantes.join(', ')}</p>`
                                : ''}
                        </div>
                    </div>

                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button data-accion="vender" data-id="${item.id}" style="flex: 1; padding: 10px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Registrar Venta</button>
                        <button data-accion="reponer" data-id="${item.id}" style="padding: 10px 12px; background: #e0f2fe; color: #0284c7; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;" title="Reponer stock">+ Reponer</button>
                        <button data-accion="eliminar" data-id="${item.id}" style="padding: 10px 12px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem;" title="Eliminar">🗑️</button>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
    }

    html += `<div style="margin-top: 32px;">
        <h3 style="margin: 0 0 14px 0; font-size: 1.05rem; color: var(--color-text);">Historial de Ventas</h3>`;

    if (ventas.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">Todavía no se registraron ventas.</p>`;
    } else {
        const ventasOrdenadas = ventas.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 15);
        html += `<div style="display: flex; flex-direction: column; gap: 8px;">`;
        ventasOrdenadas.forEach(venta => {
            const fecha = new Date(venta.fecha).toLocaleString();
            const asociados = (venta.asociados || []).filter(s => s.cantidad > 0 || s.faltante > 0);
            const detalleAsociados = asociados.length > 0
                ? `<div style="opacity: 0.85; font-size: 0.78rem; margin-top: 2px;">🧩 ${asociados.map(s => `${s.nombre} ×${s.cantidad}${s.faltante > 0 ? ` (faltó ${s.faltante})` : ''}`).join(', ')}</div>`
                : '';
            html += `<div style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-left: 3px solid var(--color-primary); border-radius: 8px; padding: 10px 16px; font-size: 0.88rem; color: var(--color-text);">
                <div><strong>${fecha}</strong> · ${venta.nombre} · vendidos: ${venta.cantidad}</div>
                ${detalleAsociados}
            </div>`;
        });
        html += `</div>`;
    }
    html += `</div></div>`;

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

    // Productos asociados que se van con la venta: cantidad asociada × unidades vendidas.
    const asociadosVendidos = [];
    for (const sub of item.asociados || []) {
        const extra = itemsInventarioCache.find(i => i.id === sub.id);
        if (!extra) continue;
        const necesario = sub.cantidad * cantidad;
        const consumir = Math.min(extra.stock, necesario);
        const faltante = necesario - consumir;
        if (consumir > 0) {
            extra.stock -= consumir;
            await dbGuardarItem(extra, false);
        }
        asociadosVendidos.push({ id: extra.id, nombre: extra.nombre, cantidad: consumir, faltante });
    }

    await dbRegistrarVentaDinner({
        fecha: new Date().toISOString(),
        itemId: item.id,
        nombre: item.nombre,
        cantidad,
        asociados: asociadosVendidos
    });

    avisarCambioDinner();

    const faltantes = asociadosVendidos.filter(s => s.faltante > 0);
    if (faltantes.length > 0) {
        alert(`Venta registrada con faltantes:\n${faltantes.map(s => `- ${s.nombre}: faltaron ${s.faltante}`).join('\n')}\nReponé esos productos.`);
    } else {
        alert(`Venta registrada. Stock restante de "${item.nombre}": ${item.stock}`);
    }
    cargarInventario();
}

async function reponerStock(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    const cantidad = parseInt(prompt(`¿Cuántas unidades de "${item.nombre}" ingresan al stock?`), 10);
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
    capa.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 2000; overflow-y: auto; padding: 20px;";
    capa.innerHTML = `
        <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-height: 90vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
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
            asociados: [],
            fechaCreacion: new Date().toISOString()
        }).then(() => {
            capa.remove();
            cargarInventario();
        });
    };
}
