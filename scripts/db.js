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

// Si la base está vacía, carga los ítems de ejemplo de data/*.json
async function sembrarDatosInicialesDinner() {
    const items = await dbObtenerItems();
    if (items.length > 0) return;
    try {
        const respuestas = await Promise.all([fetch('data/catalog.json'), fetch('data/inventory.json')]);
        const catalogo = (await respuestas[0].json()).items || [];
        const inventario = (await respuestas[1].json()).items || [];
        for (const itemCatalogo of catalogo) {
            const itemInventario = inventario.find(i => i.id === itemCatalogo.id) || {};
            await dbGuardarItem({
                id: itemCatalogo.id,
                nombre: itemCatalogo.name,
                precio: itemCatalogo.price !== undefined ? itemCatalogo.price : null,
                stock: itemInventario.stock !== undefined ? itemInventario.stock : (itemCatalogo.stock || 0),
                catalogado: itemCatalogo.catalogado !== false,
                fechaCreacion: new Date().toISOString()
            }, false);
        }
        avisarCambioDinner();
    } catch (e) {
        console.warn('No se pudieron sembrar los datos iniciales:', e);
    }
}
