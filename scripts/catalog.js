// ============================================================================
// SCRIPTS/CATALOG.JS - Vista de Catálogo
// Comparte la misma base de ítems que Inventario (scripts/db.js).
// Catálogo gestiona: precio, visibilidad y descuentos por venta.
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    sembrarDatosInicialesDinner().then(cargarCatalogo);
    escucharCambiosDinner(() => cargarCatalogo());
});

let itemsCatalogoCache = [];

async function cargarCatalogo() {
    itemsCatalogoCache = await dbObtenerItems();
    renderizarCatalogo(itemsCatalogoCache);
}

function renderizarCatalogo(items = []) {
    const contenedorContenido = document.getElementById('content');
    if (!contenedorContenido) return;

    const itemsCatalogo = items.filter(item => item.catalogado === true);
    const itemsOcultos = items.filter(item => item.catalogado !== true);
    const nombrePorId = {};
    items.forEach(item => { nombrePorId[item.id] = item.nombre; });

    let html = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: var(--color-text); margin: 0; font-weight: 700; font-size: 1.5rem;">Catálogo de Productos</h2>
                <button id="btn-abrir-popup-item" style="padding: 12px 20px; background: var(--color-primary); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">+ Nuevo producto</button>
            </div>
            <h3 style="margin-bottom: 20px; font-size: 1.1rem; color: var(--color-text);">Ítems Disponibles en Catálogo</h3>
    `;

    if (itemsCatalogo.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">No hay ítems catalogados todavía. Añade uno nuevo usando el botón superior.</p>`;
    } else {
        html += `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px;">`;
        itemsCatalogo.forEach(item => {
            const precioMostrar = item.precio !== null && item.precio !== undefined && item.precio !== ''
                ? `$${Number(item.precio).toFixed(2)}`
                : 'Sin precio';
            const asociadosTexto = (item.asociados || [])
                .map(s => `${nombrePorId[s.id] || '?'} ×${s.cantidad}`)
                .join(', ');

            html += `
                <div style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 24px; box-shadow: 0 6px 16px rgba(0,0,0,0.06); display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="width: 56px; height: 56px; border-radius: 50%; background: var(--color-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; font-weight: bold; margin-bottom: 16px;">
                            ${item.nombre ? item.nombre.charAt(0).toUpperCase() : 'P'}
                        </div>
                        <h4 style="margin: 0 0 10px 0; font-size: 1.1rem; color: var(--color-text); font-weight: 600;">${item.nombre}</h4>
                        <p style="margin: 6px 0; font-size: 0.9rem; color: var(--color-text); opacity: 0.85;">💰 Precio: ${precioMostrar}</p>
                        <p style="margin: 6px 0; font-size: 0.85rem; ${asociadosTexto ? 'color: var(--color-primary);' : 'color: var(--color-text); opacity: 0.6;'}">🧩 Asociados: ${asociadosTexto || 'ninguno'}</p>
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 18px;">
                        <button data-accion="asociados" data-id="${item.id}" style="padding: 8px 12px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">Asociados</button>
                        <button data-accion="precio" data-id="${item.id}" style="padding: 8px 12px; background: var(--color-border); color: var(--color-text); border: none; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">Precio</button>
                        <button data-accion="quitar" data-id="${item.id}" style="padding: 8px 12px; background: transparent; color: #b91c1c; border: 1px solid #b91c1c; border-radius: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 600;">Quitar del catálogo</button>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
    }

    if (itemsOcultos.length > 0) {
        html += `
            <h3 style="margin: 32px 0 14px 0; font-size: 1rem; color: var(--color-text); opacity: 0.85;">Fuera del catálogo (siguen en Inventario)</h3>
            <ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px;">
                ${itemsOcultos.map(item => `
                    <li style="display: flex; justify-content: space-between; align-items: center; background: var(--color-card-bg); border: 1px dashed var(--color-border); border-radius: 8px; padding: 10px 16px;">
                        <span style="color: var(--color-text); font-size: 0.92rem;">${item.nombre}</span>
                        <button data-accion="recatalogar" data-id="${item.id}" style="padding: 6px 12px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 600;">Volver a catálogo</button>
                    </li>
                `).join('')}
            </ul>
        `;
    }

    html += `</div>`;
    contenedorContenido.innerHTML = html;

    const btnNuevo = document.getElementById('btn-abrir-popup-item');
    if (btnNuevo) btnNuevo.onclick = abrirModalCrearItem;

    contenedorContenido.onclick = (evento) => {
        const boton = evento.target.closest('button[data-accion]');
        if (!boton) return;
        const id = Number(boton.dataset.id);
        const accion = boton.dataset.accion;
        if (accion === 'asociados') abrirModalAsociados(id);
        else if (accion === 'precio') abrirModalPrecio(id);
        else if (accion === 'quitar') quitarDelCatalogo(id);
        else if (accion === 'recatalogar') volverAlCatalogo(id);
    };
}

// ---------------------------------------------------------------------------
// Modal genérico
// ---------------------------------------------------------------------------
function crearModalCatalogo(idModal, titulo, cuerpoHtml, alGuardar) {
    const existente = document.getElementById(idModal);
    if (existente) existente.remove();

    const capaFondo = document.createElement('div');
    capaFondo.id = idModal;
    capaFondo.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 2000;";
    capaFondo.innerHTML = `
        <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-height: 80vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
            <h3 style="margin-top: 0; margin-bottom: 20px; font-size: 1.2rem; color: var(--color-text);">${titulo}</h3>
            ${cuerpoHtml}
            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
                <button type="button" id="${idModal}-cancelar" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                <button type="button" id="${idModal}-guardar" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Guardar</button>
            </div>
        </div>
    `;
    document.body.appendChild(capaFondo);

    document.getElementById(`${idModal}-cancelar`).onclick = () => capaFondo.remove();
    capaFondo.onclick = (evento) => { if (evento.target === capaFondo) capaFondo.remove(); };
    document.getElementById(`${idModal}-guardar`).onclick = () => {
        if (alGuardar(capaFondo) !== false) capaFondo.remove();
    };
    return capaFondo;
}

const ESTILO_INPUT_MODAL = 'width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;';

// Selector de productos asociados: cada ítem del inventario con una cantidad.
function construirSelectorAsociados(items, seleccionados) {
    const otros = items.filter(i => i.id !== undefined);
    if (otros.length === 0) {
        return `<p style="font-style: italic; font-size: 0.85rem; color: var(--color-text); opacity: 0.7;">No hay otros ítems en el inventario.</p>`;
    }
    return `<div style="display: flex; flex-direction: column; gap: 6px; max-height: 200px; overflow-y: auto; padding-right: 4px;">
        ${otros.map(otro => {
            const sel = (seleccionados || []).find(s => s.id === otro.id);
            return `
                <div style="display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--color-border); border-radius: 6px; color: var(--color-text); font-size: 0.88rem;">
                    <input type="checkbox" data-sub-id="${otro.id}" ${sel ? 'checked' : ''} style="width: 16px; height: 16px; cursor: pointer;">
                    <span style="flex: 1;">${otro.nombre}</span>
                    <input type="number" data-sub-cantidad="${otro.id}" min="1" value="${sel ? sel.cantidad : 1}" style="width: 70px; padding: 6px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333;">
                </div>
            `;
        }).join('')}
    </div>`;
}

function leerSelectorAsociados(contenedor) {
    const resultado = [];
    contenedor.querySelectorAll('input[type="checkbox"][data-sub-id]').forEach(chk => {
        if (!chk.checked) return;
        const id = Number(chk.dataset.subId);
        const inputCant = contenedor.querySelector(`input[data-sub-cantidad="${id}"]`);
        const cantidad = parseInt(inputCant ? inputCant.value : '1', 10);
        resultado.push({ id, cantidad: isNaN(cantidad) || cantidad < 1 ? 1 : cantidad });
    });
    return resultado;
}


// ---------------------------------------------------------------------------
// Crear producto
// ---------------------------------------------------------------------------
function abrirModalCrearItem() {
    const cuerpo = `
        <div style="margin-bottom: 16px;">
            <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Nombre:</label>
            <input type="text" id="popupItemNombre" style="${ESTILO_INPUT_MODAL}">
        </div>
        <div style="margin-bottom: 16px;">
            <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Precio ($):</label>
            <input type="number" id="popupItemPrecio" step="0.01" placeholder="Ej: 10.50" style="${ESTILO_INPUT_MODAL}">
        </div>
        <div style="margin-bottom: 16px;">
            <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Stock Inicial:</label>
            <input type="number" id="popupItemStock" value="0" style="${ESTILO_INPUT_MODAL}">
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
            <input type="checkbox" id="popupItemCatalogado" checked style="width: 18px; height: 18px; cursor: pointer;">
            <label for="popupItemCatalogado" style="font-size: 0.9rem; color: var(--color-text); cursor: pointer;">Mostrar en Catálogo</label>
        </div>
        <div style="margin-top: 16px;">
            <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Productos asociados que se van con la venta:</label>
            ${construirSelectorAsociados(itemsCatalogoCache, [])}
        </div>
    `;
    const modal = crearModalCatalogo('modal-item-custom', 'Crear Nuevo Producto', cuerpo, () => {
        const nombre = document.getElementById('popupItemNombre').value.trim();
        if (!nombre) {
            alert('Por favor, ingresa al menos el nombre del producto.');
            return false;
        }
        const precioVal = document.getElementById('popupItemPrecio').value.trim();
        const stock = parseInt(document.getElementById('popupItemStock').value, 10) || 0;
        dbGuardarItem({
            nombre,
            precio: precioVal !== '' ? parseFloat(precioVal) : null,
            stock,
            catalogado: document.getElementById('popupItemCatalogado').checked,
            asociados: leerSelectorAsociados(document.getElementById('modal-item-custom')),
            fechaCreacion: new Date().toISOString()
        }).then(cargarCatalogo);
        return true;
    });
    document.getElementById('popupItemNombre').focus();
    return modal;
}

// ---------------------------------------------------------------------------
// Precio
// ---------------------------------------------------------------------------
function abrirModalPrecio(id) {
    const item = itemsCatalogoCache.find(i => i.id === id);
    if (!item) return;
    const cuerpo = `
        <p style="margin: 0 0 14px 0; font-size: 0.9rem; color: var(--color-text);">Producto: <strong>${item.nombre}</strong></p>
        <label style="display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--color-text);">Precio ($):</label>
        <input type="number" id="popupEditarPrecio" step="0.01" value="${item.precio !== null && item.precio !== undefined ? item.precio : ''}" style="${ESTILO_INPUT_MODAL}">
    `;
    crearModalCatalogo('modal-editar-precio', 'Editar Precio', cuerpo, () => {
        const valor = document.getElementById('popupEditarPrecio').value.trim();
        item.precio = valor !== '' ? parseFloat(valor) : null;
        dbGuardarItem(item).then(cargarCatalogo);
        return true;
    });
}

// ---------------------------------------------------------------------------
// Productos asociados
// ---------------------------------------------------------------------------
function abrirModalAsociados(id) {
    const item = itemsCatalogoCache.find(i => i.id === id);
    if (!item) return;
    const otros = itemsCatalogoCache.filter(i => i.id !== id);
    const cuerpo = `
        <p style="margin: 0 0 6px 0; font-size: 0.9rem; color: var(--color-text);">Producto: <strong>${item.nombre}</strong></p>
        <p style="margin: 0 0 14px 0; font-size: 0.82rem; color: var(--color-text); opacity: 0.75;">Marcá qué productos del inventario se van con cada venta y cuántos por unidad vendida.</p>
        ${construirSelectorAsociados(otros, item.asociados)}
    `;
    crearModalCatalogo('modal-asociados', 'Productos asociados', cuerpo, () => {
        item.asociados = leerSelectorAsociados(document.getElementById('modal-asociados'));
        dbGuardarItem(item).then(cargarCatalogo);
        return true;
    });
}

// ---------------------------------------------------------------------------
// Visibilidad
// ---------------------------------------------------------------------------
function quitarDelCatalogo(id) {
    const item = itemsCatalogoCache.find(i => i.id === id);
    if (!item) return;
    item.catalogado = false;
    dbGuardarItem(item).then(cargarCatalogo);
}

function volverAlCatalogo(id) {
    const item = itemsCatalogoCache.find(i => i.id === id);
    if (!item) return;
    item.catalogado = true;
    dbGuardarItem(item).then(cargarCatalogo);
}
