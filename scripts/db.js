// ============================================================================
// SCRIPTS/DB.JS - Base de datos local compartida entre Catálogo e Inventario
// Única fuente de verdad de los ítems (IndexedDB, misma base para ambas vistas)
// ============================================================================

const DINNER_DB_NAME = 'DinnerCraftDB';
const DINNER_DB_STORE = 'inventory';
const DINNER_DB_SALES = 'sales';
const DINNER_DB_CHANNEL = 'dinnercraft-items';

let dinnerDB = null;

// Abre la base subiendo la versión sólo si falta algún almacén.
// Así convive con clients.js, que también usa DinnerCraftDB y sube la versión.
function abrirBaseDatosDinner() {
    if (dinnerDB) return Promise.resolve(dinnerDB);
    return new Promise((resolve, reject) => {
        const solicitudVer = indexedDB.open(DINNER_DB_NAME);
        solicitudVer.onerror = () => reject(solicitudVer.error);
        solicitudVer.onsuccess = (evento) => {
            const dbTemp = evento.target.result;
            const versionActual = dbTemp.version;
            dbTemp.close();

            const necesitaUpgrade = !dbTemp.objectStoreNames.contains(DINNER_DB_STORE)
                || !dbTemp.objectStoreNames.contains(DINNER_DB_SALES);
            const nuevaVersion = necesitaUpgrade ? versionActual + 1 : versionActual;

            const peticion = indexedDB.open(DINNER_DB_NAME, nuevaVersion);
            peticion.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(DINNER_DB_STORE)) {
                    db.createObjectStore(DINNER_DB_STORE, { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains(DINNER_DB_SALES)) {
                    db.createObjectStore(DINNER_DB_SALES, { keyPath: 'id', autoIncrement: true });
                }
            };
            peticion.onsuccess = (e) => {
                dinnerDB = e.target.result;
                resolve(dinnerDB);
            };
            peticion.onerror = () => reject(peticion.error);
        };
    });
}

// Completa ítems viejos o creados desde otras vistas para que todas
// las pantallas lean exactamente la misma estructura.
function normalizarItemDinner(item) {
    const copia = Object.assign({}, item);
    if (!copia.nombre) copia.nombre = copia.name || 'Ítem sin nombre';
    if (copia.precio === undefined) copia.precio = copia.price !== undefined ? copia.price : null;
    if (copia.stock === undefined) copia.stock = copia.initialStock !== undefined ? copia.initialStock : 0;
    copia.stock = Number(copia.stock) || 0;
    if (copia.catalogado === undefined || copia.catalogado === null) {
        copia.catalogado = true;
    } else {
        copia.catalogado = !!copia.catalogado;
    }
    copia.asociados = Array.isArray(copia.asociados)
        ? copia.asociados
            .filter(s => s && s.id !== undefined && Number(s.cantidad) > 0)
            .map(s => ({ id: s.id, cantidad: Number(s.cantidad) }))
        : [];
    return copia;
}

function dbObtenerItems() {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_STORE, 'readonly').objectStore(DINNER_DB_STORE).getAll();
        peticion.onsuccess = () => resolve((peticion.result || []).map(normalizarItemDinner));
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbObtenerItem(id) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_STORE, 'readonly').objectStore(DINNER_DB_STORE).get(id);
        peticion.onsuccess = () => resolve(peticion.result ? normalizarItemDinner(peticion.result) : null);
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbGuardarItem(item, notificar) {
    const avisar = notificar !== false;
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const almacen = db.transaction(DINNER_DB_STORE, 'readwrite').objectStore(DINNER_DB_STORE);
        const peticion = item.id ? almacen.put(item) : almacen.add(item);
        peticion.onsuccess = () => {
            if (avisar) avisarCambioDinner();
            resolve(peticion.result);
        };
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbEliminarItem(id) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_STORE, 'readwrite').objectStore(DINNER_DB_STORE).delete(id);
        peticion.onsuccess = () => {
            avisarCambioDinner();
            resolve();
        };
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbRegistrarVentaDinner(venta) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_SALES, 'readwrite').objectStore(DINNER_DB_SALES).add(venta);
        peticion.onsuccess = () => resolve(peticion.result);
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbObtenerVentas() {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_SALES, 'readonly').objectStore(DINNER_DB_SALES).getAll();
        peticion.onsuccess = () => resolve(peticion.result || []);
        peticion.onerror = () => reject(peticion.error);
    }));
}

function avisarCambioDinner() {
    try {
        const canal = new BroadcastChannel(DINNER_DB_CHANNEL);
        canal.postMessage('items-cambiaron');
        canal.close();
    } catch (e) {
        // Sin soporte de BroadcastChannel: las vistas se sincronizan al recargar.
    }
}

function escucharCambiosDinner(callback) {
    try {
        const canal = new BroadcastChannel(DINNER_DB_CHANNEL);
        canal.onmessage = () => callback();
        return canal;
    } catch (e) {
        return null;
    }
}

// ---------------------------------------------------------------------------
// Avisos y confirmaciones con la estética de la app (sin popups del navegador)
// ---------------------------------------------------------------------------
function crearCapaModalDinner(id) {
    const existente = document.getElementById(id);
    if (existente) existente.remove();
    const capa = document.createElement('div');
    capa.id = id;
    capa.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 3000; padding: 20px;";
    document.body.appendChild(capa);
    return capa;
}

function mostrarAviso(mensaje, titulo) {
    return new Promise((resolve) => {
        const capa = crearCapaModalDinner('modal-aviso-dinner');
        capa.innerHTML = `
            <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-width: 100%; max-height: 85vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
                <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 1.15rem; color: var(--color-text);">${titulo || 'Aviso'}</h3>
                <p style="margin: 0 0 20px 0; white-space: pre-line; line-height: 1.45; font-size: 0.95rem;">${mensaje}</p>
                <div style="display: flex; justify-content: flex-end;">
                    <button type="button" data-aviso="ok" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Aceptar</button>
                </div>
            </div>
        `;
        const cerrar = () => { capa.remove(); resolve(); };
        capa.querySelector('[data-aviso="ok"]').onclick = cerrar;
        capa.onclick = (e) => { if (e.target === capa) cerrar(); };
    });
}

function confirmarAccion(mensaje, titulo) {
    return new Promise((resolve) => {
        const capa = crearCapaModalDinner('modal-confirmar-dinner');
        capa.innerHTML = `
            <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 420px; max-width: 100%; max-height: 85vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
                <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 1.15rem; color: var(--color-text);">${titulo || 'Confirmar'}</h3>
                <p style="margin: 0 0 20px 0; white-space: pre-line; line-height: 1.45; font-size: 0.95rem;">${mensaje}</p>
                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" data-confirmar="no" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                    <button type="button" data-confirmar="si" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Aceptar</button>
                </div>
            </div>
        `;
        const cerrar = (valor) => { capa.remove(); resolve(valor); };
        capa.querySelector('[data-confirmar="si"]').onclick = () => cerrar(true);
        capa.querySelector('[data-confirmar="no"]').onclick = () => cerrar(false);
        capa.onclick = (e) => { if (e.target === capa) cerrar(false); };
    });
}

function pedirCantidad(mensaje, valorInicial) {
    return new Promise((resolve) => {
        const capa = crearCapaModalDinner('modal-cantidad-dinner');
        capa.innerHTML = `
            <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 380px; max-width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
                <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 1.15rem; color: var(--color-text);">Cantidad</h3>
                <p style="margin: 0 0 12px 0; line-height: 1.45; font-size: 0.95rem;">${mensaje}</p>
                <input type="number" min="1" data-cantidad-input value="${valorInicial || 1}" style="width: 100%; padding: 10px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333; margin-bottom: 20px;">
                <div style="display: flex; justify-content: flex-end; gap: 10px;">
                    <button type="button" data-cantidad="no" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                    <button type="button" data-cantidad="si" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Aceptar</button>
                </div>
            </div>
        `;
        const input = capa.querySelector('[data-cantidad-input]');
        const cerrar = (valor) => { capa.remove(); resolve(valor); };
        const aceptar = () => cerrar(parseInt(input.value, 10));
        capa.querySelector('[data-cantidad="si"]').onclick = aceptar;
        capa.querySelector('[data-cantidad="no"]').onclick = () => cerrar(null);
        input.onkeydown = (e) => { if (e.key === 'Enter') aceptar(); };
        capa.onclick = (e) => { if (e.target === capa) cerrar(null); };
        input.focus();
        input.select();
    });
}
