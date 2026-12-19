// ============================================================================
// SCRIPTS/DB.JS - Base de datos local compartida entre Catálogo e Inventario
// Única fuente de verdad de los ítems (IndexedDB, misma base para ambas vistas)
// ============================================================================

const DINNER_DB_NAME = 'DinnerCraftDB';
const DINNER_DB_STORE = 'inventory';
const DINNER_DB_SALES = 'sales';
const DINNER_DB_GASTOS = 'gastos';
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
                || !dbTemp.objectStoreNames.contains(DINNER_DB_SALES)
                || !dbTemp.objectStoreNames.contains(DINNER_DB_GASTOS);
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
                if (!db.objectStoreNames.contains(DINNER_DB_GASTOS)) {
                    db.createObjectStore(DINNER_DB_GASTOS, { keyPath: 'id', autoIncrement: true });
                }
            };
            peticion.onsuccess = (e) => {
                dinnerDB = e.target.result;
                // Si otra página necesita subir la versión de la base, soltamos la conexión.
                dinnerDB.onversionchange = () => {
                    dinnerDB.close();
                    dinnerDB = null;
                };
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
            .filter(s => s && s.id !== undefined && Number(s.cantidad) >= 0)
            .map(s => ({ id: s.id, cantidad: Number(s.cantidad) }))
        : [];
    copia.padreId = (copia.padreId !== undefined && copia.padreId !== null && copia.padreId !== '')
        ? Number(copia.padreId)
        : null;
    copia.modoStock = copia.modoStock === 'fluctuante' ? 'fluctuante' : 'cantidad';
    copia.disponible = copia.disponible !== undefined ? !!copia.disponible : Number(copia.stock) > 0;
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

function dbEliminarVenta(id) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_SALES, 'readwrite').objectStore(DINNER_DB_SALES).delete(id);
        peticion.onsuccess = () => resolve();
        peticion.onerror = () => reject(peticion.error);
    }));
}

// desde/hasta son fechas (inclusive); null = sin límite de ese lado.
function dbEliminarVentasPorRango(desde, hasta) {
    return Promise.all([dbObtenerVentas(), abrirBaseDatosDinner()]).then(([ventas, db]) => new Promise((resolve, reject) => {
        const seleccionadas = ventas.filter((venta) => {
            if (!venta.fecha) return false;
            const fecha = new Date(venta.fecha);
            if (desde && fecha < desde) return false;
            if (hasta && fecha > hasta) return false;
            return true;
        });
        const transaccion = db.transaction(DINNER_DB_SALES, 'readwrite');
        const almacen = transaccion.objectStore(DINNER_DB_SALES);
        seleccionadas.forEach((venta) => almacen.delete(venta.id));
        transaccion.oncomplete = () => resolve(seleccionadas.length);
        transaccion.onerror = () => reject(transaccion.error);
    }));
}

function dbEliminarTodasLasVentas() {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_SALES, 'readwrite').objectStore(DINNER_DB_SALES).clear();
        peticion.onsuccess = () => resolve();
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbObtenerGastos() {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_GASTOS, 'readonly').objectStore(DINNER_DB_GASTOS).getAll();
        peticion.onsuccess = () => resolve(peticion.result || []);
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbRegistrarGasto(gasto) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_GASTOS, 'readwrite').objectStore(DINNER_DB_GASTOS).add(gasto);
        peticion.onsuccess = () => resolve(peticion.result);
        peticion.onerror = () => reject(peticion.error);
    }));
}

function dbEliminarGasto(id) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        const peticion = db.transaction(DINNER_DB_GASTOS, 'readwrite').objectStore(DINNER_DB_GASTOS).delete(id);
        peticion.onsuccess = () => resolve();
        peticion.onerror = () => reject(peticion.error);
    }));
}

// Precio efectivo: si el ítem no tiene precio propio, hereda el del padre (recursivo).
function precioEfectivoDinner(item, items) {
    let actual = item;
    const visitados = new Set();
    while (actual) {
        if (actual.precio !== null && actual.precio !== undefined && actual.precio !== '') {
            return Number(actual.precio);
        }
        if (!actual.padreId || visitados.has(actual.id)) return null;
        visitados.add(actual.id);
        actual = (items || []).find(i => i.id === actual.padreId);
    }
    return null;
}

// Ingredientes de toda la cadena de padres: asociados propios + de cada ancestro.
// El padre es implícito: si aparece como asociado, se ignora (no se duplica).
// Cantidad 0 = sólo marca el ingrediente, no se descuenta.
function ingredientesDeCadena(item, items) {
    const idsCadena = new Set();
    let actual = item;
    while (actual && !idsCadena.has(actual.id)) {
        idsCadena.add(actual.id);
        actual = actual.padreId ? (items || []).find(i => i.id === actual.padreId) : null;
    }

    const mapa = {};
    actual = item;
    const visitados = new Set();
    while (actual && !visitados.has(actual.id)) {
        visitados.add(actual.id);
        for (const sub of actual.asociados || []) {
            if (idsCadena.has(sub.id)) continue;
            mapa[sub.id] = (mapa[sub.id] || 0) + Number(sub.cantidad || 0);
        }
        actual = actual.padreId ? (items || []).find(i => i.id === actual.padreId) : null;
    }
    return Object.entries(mapa).map(([id, cantidad]) => ({ id: Number(id), cantidad }));
}

// Compuesto = tiene ingredientes en su cadena o es padre de alguien.
// Un compuesto no controla ni descuenta su propio stock.
function esItemCompuesto(item, items) {
    if (ingredientesDeCadena(item, items).length > 0) return true;
    return (items || []).some(i => i.padreId === item.id);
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

function dbObtenerClientes() {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve) => {
        if (!db.objectStoreNames.contains('clients')) return resolve([]);
        const peticion = db.transaction('clients', 'readonly').objectStore('clients').getAll();
        peticion.onsuccess = () => resolve(peticion.result || []);
        peticion.onerror = () => resolve([]);
    }));
}

function dbGuardarCliente(cliente) {
    return abrirBaseDatosDinner().then((db) => new Promise((resolve, reject) => {
        if (!db.objectStoreNames.contains('clients')) return reject(new Error('No existe el almacén de clientes'));
        const peticion = db.transaction('clients', 'readwrite').objectStore('clients').put(cliente);
        peticion.onsuccess = () => resolve(peticion.result);
        peticion.onerror = () => reject(peticion.error);
    }));
}

// ---------------------------------------------------------------------------
// Selector de imagen: por link o por archivo de la PC (igual que el logo)
// ---------------------------------------------------------------------------
function construirSelectorImagen(idBase, valorActual) {
    const esArchivo = valorActual && valorActual.startsWith('data:');
    return `
        <div>
            <label style="display: block; font-size: 0.8rem; margin-bottom: 4px; color: var(--color-text);">Imagen por link:</label>
            <input type="text" data-imagen-url="${idBase}" placeholder="https://..." value="${valorActual && !esArchivo ? valorActual : ''}" style="width: 100%; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; color: #333; margin-bottom: 8px;">
            <label style="display: block; font-size: 0.8rem; margin-bottom: 4px; color: var(--color-text);">... o desde la PC:</label>
            <input type="file" accept="image/*" data-imagen-archivo="${idBase}" style="font-size: 0.8rem; color: var(--color-text);">
            <input type="hidden" data-imagen-datos="${idBase}">
            <div style="margin-top: 8px;">
                <img data-imagen-preview="${idBase}" src="${valorActual || ''}" alt="" style="display: ${valorActual ? 'block' : 'none'}; max-width: 90px; max-height: 90px; object-fit: contain; border-radius: 6px; border: 1px solid var(--color-border);">
            </div>
        </div>
    `;
}

function conectarSelectorImagen(contenedor, idBase) {
    if (!contenedor) return;
    const archivo = contenedor.querySelector(`[data-imagen-archivo="${idBase}"]`);
    const datos = contenedor.querySelector(`[data-imagen-datos="${idBase}"]`);
    const preview = contenedor.querySelector(`[data-imagen-preview="${idBase}"]`);
    const url = contenedor.querySelector(`[data-imagen-url="${idBase}"]`);
    if (archivo) {
        archivo.onchange = () => {
            const elegido = archivo.files && archivo.files[0];
            if (!elegido) { datos.value = ''; return; }
            const lector = new FileReader();
            lector.onload = (evento) => {
                datos.value = evento.target.result;
                if (preview) { preview.src = evento.target.result; preview.style.display = 'block'; }
            };
            lector.readAsDataURL(elegido);
        };
    }
    if (url) {
        url.oninput = () => {
            const valor = url.value.trim();
            if (preview && valor) { preview.src = valor; preview.style.display = 'block'; }
            if (preview && !valor) { preview.style.display = 'none'; }
        };
    }
}

function leerSelectorImagen(contenedor, idBase) {
    if (!contenedor) return null;
    const datos = contenedor.querySelector(`[data-imagen-datos="${idBase}"]`);
    if (datos && datos.value) return datos.value;
    const url = contenedor.querySelector(`[data-imagen-url="${idBase}"]`);
    const valor = url ? url.value.trim() : '';
    return valor !== '' ? valor : null;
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
