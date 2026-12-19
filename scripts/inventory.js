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
    renderizarInventario(itemsInventarioCache);
}

function renderizarInventario(items = []) {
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
            const esFluctuante = item.modoStock === 'fluctuante';
            const esPadre = items.some(i => i.padreId === item.id);

            const lineasAsociados = asociados.map(sub => {
                const extra = items.find(i => i.id === sub.id);
                if (!extra) return `<p style="margin: 0 0 4px 0;">🧩 ${nombrePorId[sub.id] || 'Ítem borrado'} ×${sub.cantidad}</p>`;
                if (extra.modoStock === 'fluctuante') {
                    return `<p style="margin: 0 0 4px 0; color: ${extra.disponible ? 'inherit' : '#dc2626'};">
                        🧩 ${extra.nombre} <span style="font-size: 0.75rem;">(fluctuante${extra.disponible ? '' : ', sin stock'})</span>
                    </p>`;
                }
                if (sub.cantidad === 0) {
                    return `<p style="margin: 0 0 4px 0; opacity: 0.75;">🧩 ${extra.nombre} <span style="font-size: 0.75rem;">(marca)</span></p>`;
                }
                const alcanza = extra.stock >= sub.cantidad;
                return `<p style="margin: 0 0 4px 0; color: ${alcanza ? 'inherit' : '#dc2626'};">
                    🧩 ${extra.nombre} ×${sub.cantidad} <span style="opacity: 0.7;">(hay ${extra.stock})</span>
                </p>`;
            }).join('');

            const faltantes = asociados
                .map(sub => {
                    const extra = items.find(i => i.id === sub.id);
                    if (!extra) return null;
                    if (extra.modoStock === 'fluctuante') return extra.disponible ? null : `${extra.nombre} (sin stock)`;
                    if (extra.stock >= sub.cantidad) return null;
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
                            ${esPadre
                                ? `<p style="margin: 0 0 4px 0;"><strong>Precio:</strong> <span style="font-size: 1.3rem; font-weight: 700; color: var(--color-primary);">${item.precio !== null && item.precio !== undefined ? '$ ' + Number(item.precio).toLocaleString('es-AR', { minimumFractionDigits: 2 }) : 'Sin precio'}</span></p>
                                   <p style="margin: 0; font-size: 0.78rem; opacity: 0.7;">Es padre: no maneja stock propio</p>`
                                : (esFluctuante
                                    ? `<button data-accion="alternar-stock" data-id="${item.id}" style="padding: 6px 18px; border-radius: 999px; border: none; cursor: pointer; font-weight: 700; color: #fff; font-size: 0.85rem; background: ${item.disponible ? '#16a34a' : '#dc2626'};">${item.disponible ? 'Con stock' : 'Sin stock'}</button>`
                                    : `<p style="margin: 0 0 6px 0;"><strong>Stock Actual:</strong> <span style="font-size: 1.5rem; font-weight: 700; color: var(--color-primary);">${item.stock}</span></p>`)}
                            ${lineasAsociados}
                            ${faltantes.length > 0
                                ? `<p style="margin: 8px 0 0 0; color: #dc2626; font-weight: 600;">⚠ Reponer: ${faltantes.join(', ')}</p>`
                                : ''}
                        </div>
                    </div>

                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button data-accion="editar" data-id="${item.id}" style="flex: 1; padding: 10px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Editar</button>
                        ${esPadre
                            ? ''
                            : `<button data-accion="reponer" data-id="${item.id}" style="padding: 10px 12px; background: #e0f2fe; color: #0284c7; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">+ Reponer</button>`}
                        <button data-accion="eliminar" data-id="${item.id}" style="padding: 10px 12px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem;" title="Eliminar">🗑️</button>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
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
        if (accion === 'editar') abrirModalEditarItemInventario(id);
        else if (accion === 'reponer') reponerStock(id);
        else if (accion === 'eliminar') eliminarItemInventario(id);
        else if (accion === 'alternar-stock') alternarStockFluctuante(id);
    };
}

// ---------------------------------------------------------------------------
// Acciones de stock
// ---------------------------------------------------------------------------
async function alternarStockFluctuante(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    item.disponible = !item.disponible;
    await dbGuardarItem(item);
    cargarInventario();
}

async function reponerStock(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    const cantidad = await pedirCantidad(`¿Cuántas unidades de "${item.nombre}" ingresan al stock?`);
    if (cantidad === null) return;
    if (isNaN(cantidad) || cantidad <= 0) return mostrarAviso('Cantidad inválida.');
    item.stock += cantidad;
    await dbGuardarItem(item);
    cargarInventario();
}

async function eliminarItemInventario(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    const seguro = await confirmarAccion(`¿Eliminar "${item.nombre}" definitivamente? Esta acción no se puede deshacer y desaparece también del catálogo.`, 'Eliminar ítem');
    if (!seguro) return;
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
                ${construirCampoStock('invNuevo', null)}
            </div>
            <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Imagen (link o desde la PC):</label>
                ${construirSelectorImagen('invNuevo', null)}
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
    conectarSelectorImagen(capa, 'invNuevo');
    conectarCampoStock(capa, 'invNuevo');

    document.getElementById('invNuevoNombre').focus();
    document.getElementById('invNuevoCancelar').onclick = () => capa.remove();
    capa.onclick = (evento) => { if (evento.target === capa) capa.remove(); };
    document.getElementById('invNuevoGuardar').onclick = () => {
        const nombre = document.getElementById('invNuevoNombre').value.trim();
        if (!nombre) return mostrarAviso('Ingresá al menos el nombre del ítem.');
        const datosStock = leerCampoStock(capa, 'invNuevo');
        dbGuardarItem({
            nombre,
            precio: null,
            stock: datosStock.stock,
            modoStock: datosStock.modoStock,
            disponible: datosStock.disponible,
            catalogado: document.getElementById('invNuevoCatalogado').checked,
            imagen: leerSelectorImagen(capa, 'invNuevo'),
            asociados: [],
            fechaCreacion: new Date().toISOString()
        }).then(() => {
            capa.remove();
            cargarInventario();
        });
    };
}

// ---------------------------------------------------------------------------
// Editar ítem
// ---------------------------------------------------------------------------
function abrirModalEditarItemInventario(itemId) {
    const item = itemsInventarioCache.find(i => i.id === itemId);
    if (!item) return;
    const esPadre = itemsInventarioCache.some(i => i.padreId === item.id);

    const existente = document.getElementById('modal-editar-item-inventario');
    if (existente) existente.remove();

    const capa = document.createElement('div');
    capa.id = 'modal-editar-item-inventario';
    capa.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 2000; overflow-y: auto; padding: 20px;";
    capa.innerHTML = `
        <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-height: 90vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
            <h3 style="margin-top: 0; margin-bottom: 20px; font-size: 1.2rem; color: var(--color-text);">Editar Ítem</h3>
            <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Nombre:</label>
                <input type="text" id="invEditarNombre" value="${item.nombre || ''}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
            </div>
            <div style="margin-bottom: 16px;">
                ${esPadre
                    ? `<label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Precio ($) del padre:</label>
                       <input type="number" id="invEditarPrecio" step="0.01" value="${item.precio !== null && item.precio !== undefined ? item.precio : ''}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
                       <p style="margin: 6px 0 0 0; font-size: 0.78rem; opacity: 0.7;">Es padre: no maneja stock propio. Sus hijos sin precio toman este.</p>`
                    : construirCampoStock('invEditar', item)}
            </div>
            <div style="margin-bottom: 16px;">
                <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Imagen (link o desde la PC):</label>
                ${construirSelectorImagen('invEditar', item.imagen || null)}
            </div>
            <div style="margin-bottom: 20px; display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="invEditarCatalogado" ${item.catalogado ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer;">
                <label for="invEditarCatalogado" style="font-size: 0.9rem; color: var(--color-text); cursor: pointer;">Mostrar también en Catálogo</label>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button type="button" id="invEditarCancelar" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                <button type="button" id="invEditarGuardar" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Guardar Cambios</button>
            </div>
        </div>
    `;
    document.body.appendChild(capa);
    conectarSelectorImagen(capa, 'invEditar');
    if (!esPadre) conectarCampoStock(capa, 'invEditar');

    document.getElementById('invEditarCancelar').onclick = () => capa.remove();
    capa.onclick = (evento) => { if (evento.target === capa) capa.remove(); };
    document.getElementById('invEditarGuardar').onclick = () => {
        const nombre = document.getElementById('invEditarNombre').value.trim();
        if (!nombre) return mostrarAviso('El nombre no puede quedar vacío.');
        item.nombre = nombre;
        if (esPadre) {
            const precioVal = document.getElementById('invEditarPrecio').value.trim();
            item.precio = precioVal !== '' ? parseFloat(precioVal) : null;
        } else {
            const datosStock = leerCampoStock(capa, 'invEditar');
            item.modoStock = datosStock.modoStock;
            item.stock = datosStock.stock;
            item.disponible = datosStock.disponible;
        }
        item.imagen = leerSelectorImagen(capa, 'invEditar');
        item.catalogado = document.getElementById('invEditarCatalogado').checked;
        dbGuardarItem(item).then(() => {
            capa.remove();
            cargarInventario();
        });
    };
}

// ---------------------------------------------------------------------------
// Campo de stock: por cantidad o fluctuante (píldora Con stock / Sin stock)
// ---------------------------------------------------------------------------
function construirCampoStock(idBase, item) {
    const esFluctuante = item && item.modoStock === 'fluctuante';
    const disponible = item ? !!item.disponible : false;
    return `
        <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Modo de stock:</label>
        <select data-stock-modo="${idBase}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333; margin-bottom: 10px;">
            <option value="cantidad" ${esFluctuante ? '' : 'selected'}>Por cantidad</option>
            <option value="fluctuante" ${esFluctuante ? 'selected' : ''}>Fluctuante</option>
        </select>
        <div data-stock-numero="${idBase}" style="display: ${esFluctuante ? 'none' : 'block'};">
            <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Stock:</label>
            <input type="number" data-stock-cantidad="${idBase}" value="${item ? (item.stock || 0) : 0}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
        </div>
        <div data-stock-toggle="${idBase}" style="display: ${esFluctuante ? 'block' : 'none'};">
            <button type="button" data-stock-pill="${idBase}" data-disponible="${disponible ? 'true' : 'false'}" style="padding: 8px 20px; border-radius: 999px; border: none; cursor: pointer; font-weight: 700; color: #fff; background: ${disponible ? '#16a34a' : '#dc2626'};">${disponible ? 'Con stock' : 'Sin stock'}</button>
        </div>
    `;
}

function conectarCampoStock(contenedor, idBase) {
    if (!contenedor) return;
    const modo = contenedor.querySelector(`[data-stock-modo="${idBase}"]`);
    const numero = contenedor.querySelector(`[data-stock-numero="${idBase}"]`);
    const toggle = contenedor.querySelector(`[data-stock-toggle="${idBase}"]`);
    const pill = contenedor.querySelector(`[data-stock-pill="${idBase}"]`);
    if (!modo) return;
    const actualizarModo = () => {
        const esFluctuante = modo.value === 'fluctuante';
        numero.style.display = esFluctuante ? 'none' : 'block';
        toggle.style.display = esFluctuante ? 'block' : 'none';
    };
    modo.onchange = actualizarModo;
    if (pill) {
        pill.onclick = () => {
            const disponible = pill.dataset.disponible !== 'true';
            pill.dataset.disponible = disponible ? 'true' : 'false';
            pill.textContent = disponible ? 'Con stock' : 'Sin stock';
            pill.style.background = disponible ? '#16a34a' : '#dc2626';
        };
    }
    actualizarModo();
}

function leerCampoStock(contenedor, idBase) {
    const modoSelect = contenedor.querySelector(`[data-stock-modo="${idBase}"]`);
    const modoStock = modoSelect && modoSelect.value === 'fluctuante' ? 'fluctuante' : 'cantidad';
    const inputCantidad = contenedor.querySelector(`[data-stock-cantidad="${idBase}"]`);
    const stock = parseInt(inputCantidad ? inputCantidad.value : '0', 10) || 0;
    const pill = contenedor.querySelector(`[data-stock-pill="${idBase}"]`);
    const disponible = pill ? pill.dataset.disponible === 'true' : stock > 0;
    return { modoStock, stock, disponible };
}
