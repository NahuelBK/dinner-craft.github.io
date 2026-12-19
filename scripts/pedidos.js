// ============================================================================
// SCRIPTS/PEDIDOS.JS - Toma de pedidos (Inicio)
// Se eligen ítems del catálogo (imagen + precio), se suman al carrito/ticket
// y el ticket se imprime. Cobrar el pedido consume el stock y sus asociados.
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    inyectarEstilosTicket();
    iniciarPedidos();
    escucharCambiosDinner(() => cargarDatosPedidos());
});

let todosItemsPedidos = [];
let clientesPedidos = [];
let clienteSeleccionadoId = null;
let metodoPagoSeleccionado = 'Efectivo';
let direccionElegida = '';
let direccionTemporal = '';
let clienteTemporalNombre = '';
let clienteTemporalNumero = '';
let carrito = [];
let ticketActual = null;

function inyectarEstilosTicket() {
    if (document.getElementById('estilos-ticket')) return;
    const estilo = document.createElement('style');
    estilo.id = 'estilos-ticket';
    estilo.textContent = `
        @media print {
            @page { margin: 0; }
            body * { visibility: hidden !important; }
            #ticket-imprimible, #ticket-imprimible * { visibility: visible !important; }
            #ticket-imprimible {
                position: absolute; left: 0; top: 0; width: 48mm !important;
                margin: 0 !important; padding: 0 !important;
                border: none !important; box-shadow: none !important;
                background: #fff !important; color: #000 !important;
            }
            #ticket-imprimible button { display: none !important; }
        }
    `;
    document.head.appendChild(estilo);
}

async function iniciarPedidos() {
    try {
        await cargarDatosPedidos();
    } catch (error) {
        console.error('Pedidos: fallo al cargar datos:', error);
        const contenido = document.getElementById('content');
        if (contenido) {
            contenido.innerHTML = `<p style="color: #dc2626; padding: 24px;">Error: no se pudieron cargar los datos. ${error && error.message ? error.message : ''}</p>`;
        }
    }
}

async function cargarDatosPedidos() {
    todosItemsPedidos = await dbObtenerItems();
    clientesPedidos = await dbObtenerClientes();
    renderizarPedidos();
}

function formatearMoneda(valor) {
    const numero = Number(valor);
    const seguro = isNaN(numero) ? 0 : numero;
    return `$ ${seguro.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatearFechaTicket(iso) {
    const fecha = new Date(iso);
    const dia = fecha.toLocaleDateString('es-AR');
    const hora = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `${dia} - ${hora}`;
}

function renderizarPedidos() {
    const contenido = document.getElementById('content');
    if (!contenido) return;

    const itemsCatalogo = todosItemsPedidos.filter(i => i.catalogado === true);

    let html = `
        <div style="max-width: 1100px; margin: 0 auto; padding: 24px;">
            <h2 style="color: var(--color-text); margin: 0 0 8px 0; font-weight: 700; font-size: 1.5rem;">Pedidos</h2>
            <p style="margin: 0 0 24px 0; color: var(--color-text); opacity: 0.75;">Tocá un producto para sumarlo al ticket</p>
            <div style="display: flex; gap: 24px; flex-wrap: wrap; align-items: flex-start;">
                <div style="flex: 3 1 420px; min-width: 300px;">
    `;

    if (itemsCatalogo.length === 0) {
        html += `<p style="color: var(--color-text); opacity: 0.7; font-style: italic;">No hay ítems en el catálogo todavía.</p>`;
    } else {
        html += `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 16px;">`;
        itemsCatalogo.forEach(item => {
            const precioCalculado = precioEfectivoDinner(item, todosItemsPedidos);
            const precio = precioCalculado !== null ? formatearMoneda(precioCalculado) : 's/precio';
            const enCarrito = carrito.find(l => l.id === item.id);
            const faltan = faltantesDeItem(item, (enCarrito ? enCarrito.cantidad : 0) + 1);
            html += `
                <button data-accion="agregar" data-id="${item.id}" title="${item.nombre}" style="position: relative; background: var(--color-card-bg); border: 1px solid ${faltan.length > 0 ? '#dc2626' : 'var(--color-border)'}; border-radius: 12px; padding: 16px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 10px; box-shadow: 0 6px 16px rgba(0,0,0,0.06);">
                    ${faltan.length > 0 ? `<span style="position: absolute; top: 8px; right: 8px; width: 22px; height: 22px; border-radius: 6px; background: #dc2626; color: white; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; justify-content: center;">!</span>` : ''}
                    <div style="width: 72px; height: 72px; border-radius: 50%; overflow: hidden; background: var(--color-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; font-weight: bold;">
                        ${item.imagen
                            ? `<img src="${item.imagen}" alt="${item.nombre}" style="width: 100%; height: 100%; object-fit: cover;">`
                            : (item.nombre ? item.nombre.charAt(0).toUpperCase() : 'P')}
                    </div>
                    <span style="font-weight: 600; color: var(--color-text); font-size: 0.85rem; text-align: center; word-break: break-word;">${item.nombre}</span>
                    <span style="font-weight: 700; color: var(--color-text); font-size: 0.95rem;">${precio}</span>
                </button>
            `;
        });
        html += `</div>`;
    }

    const lineasTicket = ticketActual ? ticketActual.lineas : carrito;
    const totalTicket = lineasTicket.reduce((suma, l) => suma + precioDeLinea(l) * l.cantidad, 0);
    const fechaTicket = ticketActual ? ticketActual.fecha : new Date().toISOString();
    const nombreNegocio = (typeof config !== 'undefined' && config.nombreNegocio) ? config.nombreNegocio : 'Dinner Craft';
    const logoNegocio = (typeof config !== 'undefined' && config.urlLogo) ? config.urlLogo : null;
    const inicialNegocio = nombreNegocio.charAt(0).toUpperCase();
    const numeroPedidoTicket = ticketActual ? ticketActual.numeroPedido : null;
    const textoFechaTicket = formatearFechaTicket(fechaTicket);
    const textoEncabezadoTicket = numeroPedidoTicket ? `#${numeroPedidoTicket} - ${textoFechaTicket}` : textoFechaTicket;
    const clienteTicket = ticketActual
        ? ticketActual.cliente
        : (clientesPedidos.find(c => c.id === clienteSeleccionadoId) || null);
    const pagoTicket = ticketActual ? ticketActual.pago : metodoPagoSeleccionado;

    const clienteActual = clientesPedidos.find(c => c.id === clienteSeleccionadoId) || null;
    const direccionHabitual = clienteActual ? (clienteActual.direccionHabitual || clienteActual.dirección || '') : '';
    const opcionesDirecciones = clienteActual
        ? [direccionHabitual, ...(Array.isArray(clienteActual.direccionesOcasionales) ? clienteActual.direccionesOcasionales : [])].filter(Boolean)
        : [];
    const direccionTicket = ticketActual
        ? (ticketActual.direccion || '')
        : (direccionTemporal.trim() || direccionElegida);

    html += `
                </div>
                <div style="flex: 2 1 320px; min-width: 280px;">
                    <div style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px; box-shadow: 0 6px 16px rgba(0,0,0,0.06);">
                        <h3 style="margin: 0 0 12px 0; font-size: 0.95rem; color: var(--color-text);">Datos del pedido</h3>
                        ${!ticketActual ? `
                            <div style="display: flex; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
                                <select data-select="cliente" style="flex: 1; min-width: 130px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                                    <option value="">Sin cliente</option>
                                    ${clientesPedidos.map(c => `<option value="${c.id}" ${c.id === clienteSeleccionadoId ? 'selected' : ''}>${c.nombre}</option>`).join('')}
                                </select>
                                <select data-select="pago" style="flex: 1; min-width: 130px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                                    ${['Efectivo', 'Transferencia', 'Fiado'].map(m => `<option value="${m}" ${m === metodoPagoSeleccionado ? 'selected' : ''}>${m}</option>`).join('')}
                                </select>
                            </div>
                            ${clienteActual ? `
                                <div style="display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap;">
                                    <select data-select="direccion" style="flex: 1; min-width: 140px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                                        ${opcionesDirecciones.length === 0
                                            ? `<option value="">Sin direcciones guardadas</option>`
                                            : opcionesDirecciones.map(d => `<option value="${d}" ${d === direccionElegida ? 'selected' : ''}>${d}</option>`).join('')}
                                    </select>
                                </div>
                            ` : `
                                <div style="display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap;">
                                    <input type="text" id="tempNombre" placeholder="Nombre del cliente" value="${clienteTemporalNombre}" style="flex: 1; min-width: 120px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                                    <input type="text" id="tempNumero" placeholder="+549..." maxlength="25" value="${clienteTemporalNumero}" style="flex: 1; min-width: 120px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                                </div>
                            `}
                            <div style="display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap;">
                                <input type="text" data-input="direccion-temporal" placeholder="Dirección temporal (no se guarda)" value="${direccionTemporal}" style="flex: 1; min-width: 130px; padding: 8px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); font-size: 0.85rem;">
                            </div>
                            ${clienteActual ? `
                                <button data-accion="guardar-ocasional" style="padding: 8px 10px; background: var(--color-border); color: var(--color-text); border: none; border-radius: 6px; cursor: pointer; font-size: 0.78rem; font-weight: 600;">Guardar dirección en ocasionales</button>
                            ` : `
                                <button data-accion="guardar-cliente-temporal" id="btn-guardar-cliente-temporal" style="display: ${(clienteTemporalNombre.trim() || clienteTemporalNumero.trim()) ? 'inline-block' : 'none'}; padding: 8px 10px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.78rem; font-weight: 600;">Guardar cliente</button>
                            `}
                            <div style="margin: 10px 0 6px 0;">
                                <button data-accion="mitad-mitad" style="width: 100%; padding: 9px 10px; background: var(--color-border); color: var(--color-text); border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Mitad y mitad</button>
                            </div>
                        ` : ''}
                    <div id="ticket-imprimible" style="background: #ffffff; color: #000000; border-radius: 4px; padding: 10px 8px; box-shadow: 0 6px 16px rgba(0,0,0,0.25); width: 58mm; max-width: 100%; margin: 0 auto; font-family: Arial, Helvetica, sans-serif; font-size: 11px;">
                        <div style="text-align: center; margin-bottom: 6px;">
                            ${logoNegocio
                                ? `<img src="${logoNegocio}" alt="Logo" style="max-width: 40mm; max-height: 40mm; object-fit: contain; margin-bottom: 4px; display: inline-block;">`
                                : `<div style="width: 50px; height: 50px; margin: 0 auto 4px auto; background: #111111; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700; border-radius: 4px;">${inicialNegocio}</div>`}
                            <div style="font-weight: 700; font-size: 17px;">${nombreNegocio}</div>
                        </div>
                        <div style="text-align: center; font-size: 10px;">${textoEncabezadoTicket}</div>
                        ${clienteTicket ? `<div style="text-align: center; font-size: 10px; margin-top: 2px;">Cliente: ${clienteTicket.nombre}</div>` : ''}
                        <div id="linea-direccion-ticket" style="text-align: center; font-size: 10px;">${direccionTicket}</div>
                        <div style="border-top: 1px dashed #000; margin: 7px 0;"></div>
                        ${lineasTicket.length === 0
                            ? `<p style="margin: 0; font-style: italic; font-size: 10px; text-align: center;">El ticket está vacío.</p>`
                            : lineasTicket.map(l => `
                                <div style="display: flex; align-items: flex-start; gap: 6px; font-size: 11px; margin-bottom: 6px;">
                                    <span style="flex: 1; word-break: break-word;">X${l.cantidad} ${l.nombre}</span>
                                    <span style="white-space: nowrap;">${formatearMoneda(precioDeLinea(l) * l.cantidad)}</span>
                                    ${!ticketActual ? `<button data-accion="sacar" data-id="${l.id}" title="Quitar del ticket" style="padding: 0 5px; background: #fee2e2; color: #dc2626; border: none; border-radius: 4px; cursor: pointer; font-weight: 700; font-size: 10px;">✕</button>` : ''}
                                </div>
                            `).join('')}
                        <div style="border-top: 1px dashed #000; margin: 7px 0;"></div>
                        <div style="display: flex; justify-content: space-between; font-size: 11px;"><span>Subtotal</span><span>${formatearMoneda(totalTicket)}</span></div>
                        <div style="display: flex; justify-content: space-between; font-weight: 700; font-size: 13px; margin-top: 3px;"><span>Total</span><span>${formatearMoneda(totalTicket)}</span></div>
                        <div style="font-style: italic; font-size: 9px; margin-top: 7px;">Este documento no tiene valor fiscal.</div>
                        <div style="border-top: 1px dashed #000; margin: 7px 0;"></div>
                        <div style="font-size: 10px;">Estado de pago: ${(!pagoTicket || pagoTicket === 'Fiado') ? 'Pago pendiente' : pagoTicket}</div>
                        <div style="font-weight: 700; font-size: 11px;">Total a pagar: ${formatearMoneda(totalTicket)}</div>
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px;">
                        ${ticketActual
                            ? `<button data-accion="imprimir" style="flex: 1; padding: 10px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Imprimir ticket</button>
                               <button data-accion="nuevo" style="padding: 10px 12px; background: var(--color-border); color: var(--color-text); border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Nuevo pedido</button>`
                            : `<button data-accion="cobrar" style="flex: 1; padding: 10px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Cobrar pedido</button>
                               <button data-accion="vaciar" style="padding: 10px 12px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">Vaciar</button>`}
                    </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    contenido.innerHTML = html;

    contenido.onclick = (evento) => {
        const boton = evento.target.closest('button[data-accion]');
        if (!boton) return;
        const accion = boton.dataset.accion;
        const idDato = boton.dataset.id;
        const idNumerico = Number(idDato);
        if (accion === 'agregar') agregarAlCarrito(idNumerico);
        else if (accion === 'sacar') {
            carrito = carrito.filter(l => String(l.id) !== String(idDato));
            renderizarPedidos();
        }
        else if (accion === 'cobrar') cobrarPedido();
        else if (accion === 'vaciar') { carrito = []; renderizarPedidos(); }
        else if (accion === 'imprimir') window.print();
        else if (accion === 'nuevo') { ticketActual = null; renderizarPedidos(); }
        else if (accion === 'guardar-ocasional') guardarDireccionTemporal();
        else if (accion === 'guardar-cliente-temporal') guardarClienteTemporal();
        else if (accion === 'mitad-mitad') abrirModalMitadMitad();
    };

    contenido.oncontextmenu = (evento) => {
        const boton = evento.target.closest('button[data-accion="agregar"]');
        if (!boton) return;
        evento.preventDefault();
        quitarDelCarrito(Number(boton.dataset.id));
    };

    contenido.onchange = (evento) => {
        const selector = evento.target;
        if (!selector.dataset || !selector.dataset.select) return;
        if (selector.dataset.select === 'cliente') {
            clienteSeleccionadoId = selector.value ? Number(selector.value) : null;
            const cli = clientesPedidos.find(c => c.id === clienteSeleccionadoId);
            direccionElegida = cli ? (cli.direccionHabitual || cli.dirección || '') : '';
            direccionTemporal = '';
        } else if (selector.dataset.select === 'pago') {
            metodoPagoSeleccionado = selector.value;
        } else if (selector.dataset.select === 'direccion') {
            direccionElegida = selector.value;
        }
        renderizarPedidos();
    };

    contenido.oninput = (evento) => {
        const objetivo = evento.target;
        if (objetivo.dataset.input === 'direccion-temporal') {
            direccionTemporal = objetivo.value;
            const linea = document.getElementById('linea-direccion-ticket');
            if (linea) linea.textContent = direccionTemporal.trim() || direccionElegida;
        } else if (objetivo.id === 'tempNombre') {
            clienteTemporalNombre = objetivo.value;
            actualizarBotonClienteTemporal();
        } else if (objetivo.id === 'tempNumero') {
            let valor = objetivo.value;
            const tieneSignoMas = valor.startsWith('+');
            valor = valor.replace(/[^0-9\-]/g, '');
            if (tieneSignoMas) valor = '+' + valor;
            objetivo.value = valor;
            clienteTemporalNumero = valor;
            actualizarBotonClienteTemporal();
        }
    };
}

function actualizarBotonClienteTemporal() {
    const boton = document.getElementById('btn-guardar-cliente-temporal');
    if (!boton) return;
    const hayDatos = clienteTemporalNombre.trim() !== '' || clienteTemporalNumero.trim() !== '';
    boton.style.display = hayDatos ? 'inline-block' : 'none';
}

async function guardarDireccionTemporal() {
    const cliente = clientesPedidos.find(c => c.id === clienteSeleccionadoId);
    const texto = direccionTemporal.trim();
    if (!cliente) return mostrarAviso('Elegí un cliente primero.');
    if (!texto) return mostrarAviso('Escribí una dirección temporal para guardarla.');
    if (!Array.isArray(cliente.direccionesOcasionales)) cliente.direccionesOcasionales = [];
    if (!cliente.direccionesOcasionales.includes(texto)) cliente.direccionesOcasionales.push(texto);
    await dbGuardarCliente(cliente);
    direccionElegida = texto;
    direccionTemporal = '';
    await cargarDatosPedidos();
}

// Crea un cliente rápido desde Pedidos: con nombre o número (si no hay nombre,
// se usa el número) y la dirección temporal si hay. Después se edita en Clientes.
async function guardarClienteTemporal() {
    const nombre = clienteTemporalNombre.trim();
    const numero = clienteTemporalNumero.trim();
    if (!nombre && !numero) return;
    const direccion = direccionTemporal.trim();
    const nuevo = {
        nombre: nombre || numero,
        número: numero,
        direccionHabitual: direccion,
        direccionesOcasionales: [],
        historialPedidos: [],
        pedidosFiados: [],
        favorito: false,
        fechaCreacion: new Date().toISOString()
    };
    const id = await dbGuardarCliente(nuevo);
    clienteSeleccionadoId = id;
    direccionElegida = direccion;
    direccionTemporal = '';
    clienteTemporalNombre = '';
    clienteTemporalNumero = '';
    await cargarDatosPedidos();
}

function abrirModalMitadMitad() {
    const opciones = todosItemsPedidos
        .filter(i => i.catalogado === true && precioEfectivoDinner(i, todosItemsPedidos) !== null)
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));

    if (opciones.length < 2) {
        return mostrarAviso('Necesitás al menos dos productos con precio en el catálogo para armar una mitad y mitad.');
    }

    const opcionesHtml = opciones.map(i => {
        const precio = formatearMoneda(precioEfectivoDinner(i, todosItemsPedidos));
        return `<option value="${i.id}">${i.nombre} (${precio})</option>`;
    }).join('');

    const capa = crearCapaModalDinner('modal-mitad-dinner');
    capa.innerHTML = `
        <div style="background: var(--color-card-bg, #fff); color: var(--color-text, #333); padding: 28px; border-radius: 12px; width: 440px; max-width: 100%; max-height: 85vh; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,0.2); border: 1px solid var(--color-border, #ccc);">
            <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 1.15rem; color: var(--color-text);">Mitad y mitad</h3>
            <p style="margin: 0 0 14px 0; font-size: 0.9rem; line-height: 1.4;">Elegí las dos mitades. Se cobra el precio de la más cara.</p>
            <label style="display: block; font-size: 0.85rem; margin-bottom: 4px; color: var(--color-text);">Primera mitad</label>
            <select data-mitad="a" style="width: 100%; padding: 9px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); margin-bottom: 12px;">
                ${opcionesHtml}
            </select>
            <label style="display: block; font-size: 0.85rem; margin-bottom: 4px; color: var(--color-text);">Segunda mitad</label>
            <select data-mitad="b" style="width: 100%; padding: 9px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-card-bg); color: var(--color-text); margin-bottom: 20px;">
                ${opcionesHtml}
            </select>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button type="button" data-mitad="cancelar" style="padding: 10px 18px; background: #e5e7eb; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancelar</button>
                <button type="button" data-mitad="agregar" style="padding: 10px 18px; background: var(--color-primary); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Agregar</button>
            </div>
        </div>
    `;

    const cerrar = () => capa.remove();
    capa.querySelector('[data-mitad="cancelar"]').onclick = cerrar;
    capa.onclick = (e) => { if (e.target === capa) cerrar(); };
    capa.querySelector('[data-mitad="agregar"]').onclick = () => {
        const idA = Number(capa.querySelector('[data-mitad="a"]').value);
        const idB = Number(capa.querySelector('[data-mitad="b"]').value);
        agregarMitadMitadAlCarrito(idA, idB, cerrar);
    };
}

function agregarMitadMitadAlCarrito(idA, idB, cerrarModal) {
    const itemA = todosItemsPedidos.find(i => i.id === idA);
    const itemB = todosItemsPedidos.find(i => i.id === idB);
    if (!itemA || !itemB) return mostrarAviso('No se encontró uno de los productos seleccionados.');

    const faltanMitad = faltantesDeMitad(itemA, itemB);
    if (faltanMitad.length > 0) {
        return mostrarAviso(`Falta materia prima para armar la mitad y mitad:\n${faltanMitad.map(f => `- ${f}`).join('\n')}`, 'No se puede vender');
    }

    carrito.push({
        id: 'mitad-' + Date.now(),
        esMitad: true,
        componentes: [idA, idB],
        nombre: `Mitad ${itemA.nombre} / mitad ${itemB.nombre}`,
        cantidad: 1
    });

    if (typeof cerrarModal === 'function') cerrarModal();
    renderizarPedidos();
}

function agregarAlCarrito(id) {
    const item = todosItemsPedidos.find(i => i.id === id);
    if (!item) return;
    const linea = carrito.find(l => l.id === id);
    const cantidadDeseada = (linea ? linea.cantidad : 0) + 1;

    if (precioEfectivoDinner(item, todosItemsPedidos) === null) {
        mostrarAviso(`"${item.nombre}" no tiene precio: ponelo en el producto o en su padre.`, 'No se puede vender');
        return;
    }

    const faltan = faltantesDeItem(item, cantidadDeseada);
    if (faltan.length > 0) {
        mostrarAviso(`Falta materia prima para "${item.nombre}":\n${faltan.map(f => `- ${f}`).join('\n')}\n\nReponé en Inventario.`, 'No se puede vender');
        return;
    }

    if (linea) {
        linea.cantidad += 1;
    } else {
        carrito.push({ id: item.id, nombre: item.nombre, cantidad: 1 });
    }
    renderizarPedidos();
}

// Click derecho: resta uno; en 0 sale del ticket.
function quitarDelCarrito(id) {
    const linea = carrito.find(l => l.id === id);
    if (!linea) return;
    linea.cantidad -= 1;
    if (linea.cantidad <= 0) carrito = carrito.filter(l => l.id !== id);
    renderizarPedidos();
}

// Precio de una línea del ticket. En el carrito se resuelve al momento
// (así hereda el precio del padre); en un ticket ya cobrado queda guardado.
function precioDeLinea(linea) {
    if (ticketActual) return Number(linea.precio) || 0;
    if (linea.esMitad) {
        const precios = (linea.componentes || []).map(idComponente => {
            const componente = todosItemsPedidos.find(i => i.id === idComponente);
            if (!componente) return 0;
            const efectivo = precioEfectivoDinner(componente, todosItemsPedidos);
            return efectivo !== null ? efectivo : 0;
        });
        return precios.length > 0 ? Math.max(...precios) : 0;
    }
    const item = todosItemsPedidos.find(i => i.id === linea.id);
    if (!item) return Number(linea.precio) || 0;
    const efectivo = precioEfectivoDinner(item, todosItemsPedidos);
    return efectivo !== null ? efectivo : (Number(linea.precio) || 0);
}

// Devuelve el precio efectivo de un ítem como número (0 si no tiene).
function precioEfectivoNumero(item) {
    const efectivo = precioEfectivoDinner(item, todosItemsPedidos);
    return efectivo !== null ? efectivo : 0;
}

// Genera el próximo número de pedido correlativo (persistido en localStorage).
function obtenerSiguienteNumeroPedido() {
    const clave = 'dinner_craft_numero_pedido';
    const actual = parseInt(localStorage.getItem(clave) || '0', 10);
    const siguiente = (isNaN(actual) ? 0 : actual) + 1;
    localStorage.setItem(clave, String(siguiente));
    return siguiente;
}

// Devuelve la lista de materia prima que falta para vender `cantidadDeseada` unidades.
// Los productos compuestos (con asociados) no llevan stock propio: dependen de sus componentes.
function faltantesDeItem(item, cantidadDeseada) {
    const faltan = [];
    if (!esItemCompuesto(item, todosItemsPedidos)) {
        if (item.modoStock === 'fluctuante') {
            if (!item.disponible) faltan.push(`${item.nombre} (sin stock)`);
        } else if (item.stock < cantidadDeseada) {
            faltan.push(`${item.nombre} (hay ${item.stock})`);
        }
    }
    for (const sub of ingredientesDeCadena(item, todosItemsPedidos)) {
        if (sub.cantidad <= 0) continue;
        const extra = todosItemsPedidos.find(i => i.id === sub.id);
        if (!extra) {
            faltan.push('un producto asociado que ya no existe');
            continue;
        }
        if (extra.modoStock === 'fluctuante') {
            if (!extra.disponible) faltan.push(`${extra.nombre} (sin stock)`);
            continue;
        }
        const necesario = sub.cantidad * cantidadDeseada;
        if (extra.stock < necesario) {
            faltan.push(`${extra.nombre} (hay ${extra.stock}, necesita ${necesario})`);
        }
    }
    return faltan;
}

// Consume una entrada de ingrediente (de ingredientesDeCadena) y registra el resultado.
async function consumirIngredienteVenta(ingrediente, cantidadLinea, faltantes, asociadosVendidos) {
    const extra = todosItemsPedidos.find(i => i.id === ingrediente.id);
    if (!extra) {
        faltantes.push('un producto asociado que ya no existe');
        return;
    }
    if (extra.modoStock === 'fluctuante') {
        // Sin número: se registra como marca y el tilde se maneja a mano.
        asociadosVendidos.push({ id: extra.id, nombre: extra.nombre, fluctuante: true, disponible: extra.disponible });
        return;
    }
    const necesario = ingrediente.cantidad * cantidadLinea;
    const consumir = Math.min(extra.stock, necesario);
    const faltante = necesario - consumir;
    if (consumir > 0) {
        extra.stock -= consumir;
        await dbGuardarItem(extra, false);
    }
    if (faltante > 0) faltantes.push(`${extra.nombre}: faltaron ${faltante}`);
    asociadosVendidos.push({ id: extra.id, nombre: extra.nombre, cantidad: consumir, faltante });
}

// Ingredientes que consume una mitad y mitad:
// - la base del padre compartido, completa y una sola vez (caja, prepizza, queso base);
// - los extras PROPIOS de cada mitad, a la mitad cada uno (2 huevos duros -> 1, 1 tomate -> 0,5).
function ingredientesDeMitad(itemA, itemB, items) {
    const totales = {};
    const sumar = (id, cantidad) => { if (cantidad) totales[id] = (totales[id] || 0) + cantidad; };
    const ancestrosDe = (item) => {
        const ids = [];
        let actual = item;
        while (actual) { ids.push(actual.id); actual = actual.padreId ? items.find(i => i.id === actual.padreId) : null; }
        return ids;
    };
    const ancestrosA = ancestrosDe(itemA);
    const ancestrosB = ancestrosDe(itemB);

    let base = null;
    let extras = [];
    if (ancestrosB.includes(itemA.id)) {
        base = itemA;
        extras = itemB.asociados || [];
    } else if (ancestrosA.includes(itemB.id)) {
        base = itemB;
        extras = itemA.asociados || [];
    } else if (itemA.padreId && itemA.padreId === itemB.padreId) {
        base = items.find(i => i.id === itemA.padreId);
        extras = [...(itemA.asociados || []), ...(itemB.asociados || [])];
    }

    if (!base) {
        // Sin parentesco claro: cada cadena completa, combinando por máximo.
        const combinados = {};
        for (const ing of [...ingredientesDeCadena(itemA, items), ...ingredientesDeCadena(itemB, items)]) {
            combinados[ing.id] = Math.max(combinados[ing.id] || 0, ing.cantidad);
        }
        return Object.entries(combinados).map(([id, cantidad]) => ({ id: Number(id), cantidad }));
    }

    for (const ing of ingredientesDeCadena(base, items)) sumar(ing.id, ing.cantidad);

    // Extras propios de cada mitad: se suman entre mitades y se descuentan
    // enteros (si es impar, el sobrante se come en cocina).
    const extrasTotales = {};
    for (const ing of extras) extrasTotales[ing.id] = (extrasTotales[ing.id] || 0) + ing.cantidad;
    for (const [id, cantidad] of Object.entries(extrasTotales)) sumar(Number(id), Math.ceil(cantidad / 2));

    return Object.entries(totales).map(([id, cantidad]) => ({ id: Number(id), cantidad }));
}

// Disponibilidad de una mitad y mitad según lo que realmente consume.
function faltantesDeMitad(itemA, itemB) {
    const faltan = [];
    for (const ing of ingredientesDeMitad(itemA, itemB, todosItemsPedidos)) {
        const extra = todosItemsPedidos.find(i => i.id === ing.id);
        if (!extra) { faltan.push('un producto asociado que ya no existe'); continue; }
        if (extra.modoStock === 'fluctuante') {
            if (!extra.disponible) faltan.push(`${extra.nombre} (sin stock)`);
            continue;
        }
        if (extra.stock < ing.cantidad) faltan.push(`${extra.nombre} (hay ${extra.stock}, necesita ${ing.cantidad})`);
    }
    for (const mitad of [itemA, itemB]) {
        if (esItemCompuesto(mitad, todosItemsPedidos)) continue;
        if (mitad.modoStock === 'fluctuante') {
            if (!mitad.disponible) faltan.push(`${mitad.nombre} (sin stock)`);
        } else if (mitad.stock < 1) {
            faltan.push(`${mitad.nombre} (hay ${mitad.stock})`);
        }
    }
    return faltan;
}

async function cobrarPedido() {
    if (carrito.length === 0) return mostrarAviso('El carrito está vacío.');

    const problemas = [];
    for (const linea of carrito) {
        if (linea.esMitad) {
            const componentes = (linea.componentes || []).map(idComponente => todosItemsPedidos.find(i => i.id === idComponente));
            if (componentes.some(c => !c)) {
                problemas.push(`${linea.nombre}: falta un componente`);
                continue;
            }
            componentes.forEach(componente => {
                if (precioEfectivoDinner(componente, todosItemsPedidos) === null) problemas.push(`${componente.nombre}: sin precio`);
            });
            faltantesDeMitad(componentes[0], componentes[1]).forEach(f => problemas.push(`${linea.nombre}: ${f}`));
            continue;
        }
        const item = todosItemsPedidos.find(i => i.id === linea.id);
        if (!item) continue;
        if (precioEfectivoDinner(item, todosItemsPedidos) === null) problemas.push(`${item.nombre}: sin precio`);
        faltantesDeItem(item, linea.cantidad).forEach(f => problemas.push(`${item.nombre}: ${f}`));
    }
    if (problemas.length > 0) {
        return mostrarAviso(`Falta materia prima:\n${problemas.map(p => `- ${p}`).join('\n')}\n\nReponé en Inventario antes de vender.`, 'No se puede vender');
    }

    const seguro = await confirmarAccion('¿Registrar este pedido? Se consume el stock y sus productos asociados.', 'Registrar pedido');
    if (!seguro) return;

    const faltantes = [];
    const lineasTicket = [];
    const clienteEnVenta = clientesPedidos.find(c => c.id === clienteSeleccionadoId) || null;
    const pagoEnVenta = metodoPagoSeleccionado;
    const direccionEnVenta = direccionTemporal.trim() || direccionElegida;
    const fechaVenta = new Date().toISOString();
    const numeroPedido = obtenerSiguienteNumeroPedido();

    for (const linea of carrito) {
        if (linea.esMitad) {
            const [idA, idB] = linea.componentes || [];
            const itemA = todosItemsPedidos.find(i => i.id === idA);
            const itemB = todosItemsPedidos.find(i => i.id === idB);
            if (!itemA || !itemB) continue;

            const asociadosVendidos = [];
            for (const ingrediente of ingredientesDeMitad(itemA, itemB, todosItemsPedidos)) {
                await consumirIngredienteVenta(ingrediente, linea.cantidad, faltantes, asociadosVendidos);
            }

            const precioLinea = precioDeLinea(linea);
            await dbRegistrarVentaDinner({
                fecha: fechaVenta,
                pedido: numeroPedido,
                itemId: null,
                nombre: `Mitad ${itemA.nombre} / mitad ${itemB.nombre}`,
                esMitad: true,
                mitad: [itemA.nombre, itemB.nombre],
                cantidad: linea.cantidad,
                precio: precioLinea,
                total: precioLinea * linea.cantidad,
                asociados: asociadosVendidos,
                cliente: clienteEnVenta ? clienteEnVenta.nombre : null,
                direccion: direccionEnVenta || null,
                pago: pagoEnVenta || 'pendiente'
            });

            lineasTicket.push({
                id: linea.id,
                nombre: `Mitad ${itemA.nombre} / mitad ${itemB.nombre}`,
                precio: precioLinea,
                cantidad: linea.cantidad,
                esMitad: true,
                componentes: [idA, idB]
            });
            continue;
        }

        const item = todosItemsPedidos.find(i => i.id === linea.id);
        if (!item) continue;

        // Los compuestos no tienen stock propio: sólo se consume la cadena de ingredientes.
        if (!esItemCompuesto(item, todosItemsPedidos)) {
            if (item.modoStock === 'fluctuante') {
                if (!item.disponible) faltantes.push(`${item.nombre}: sin stock`);
            } else {
                const vendidas = Math.min(item.stock, linea.cantidad);
                if (vendidas < linea.cantidad) faltantes.push(`${item.nombre}: faltaron ${linea.cantidad - vendidas}`);
                item.stock -= vendidas;
                await dbGuardarItem(item, false);
            }
        }

        const asociadosVendidos = [];
        for (const sub of ingredientesDeCadena(item, todosItemsPedidos)) {
            await consumirIngredienteVenta(sub, linea.cantidad, faltantes, asociadosVendidos);
        }

        const precioLinea = precioDeLinea(linea);
        await dbRegistrarVentaDinner({
            fecha: fechaVenta,
            pedido: numeroPedido,
            itemId: item.id,
            nombre: item.nombre,
            cantidad: linea.cantidad,
            precio: precioLinea,
            total: precioLinea * linea.cantidad,
            asociados: asociadosVendidos,
            cliente: clienteEnVenta ? clienteEnVenta.nombre : null,
            direccion: direccionEnVenta || null,
            pago: pagoEnVenta || 'pendiente'
        });

        lineasTicket.push({ id: linea.id, nombre: linea.nombre, precio: precioLinea, cantidad: linea.cantidad });
    }

    // Si es fiado y hay cliente, se registra la deuda en su ficha.
    if (pagoEnVenta === 'Fiado' && clienteEnVenta) {
        const totalPedido = lineasTicket.reduce((suma, l) => suma + (Number(l.precio) || 0) * (Number(l.cantidad) || 0), 0);
        const resumenPedido = {
            fecha: fechaVenta,
            precioFinal: totalPedido,
            items: lineasTicket.map(l => ({ nombre: l.nombre, cantidad: l.cantidad })),
            metodoPago: 'Fiado'
        };
        if (!Array.isArray(clienteEnVenta.pedidosFiados)) clienteEnVenta.pedidosFiados = [];
        if (!Array.isArray(clienteEnVenta.historialPedidos)) clienteEnVenta.historialPedidos = [];
        clienteEnVenta.pedidosFiados.push(resumenPedido);
        clienteEnVenta.historialPedidos.push({ ...resumenPedido, esFiado: true });
        await dbGuardarCliente(clienteEnVenta);
    }

    avisarCambioDinner();

    ticketActual = {
        fecha: fechaVenta,
        numeroPedido: numeroPedido,
        lineas: lineasTicket,
        cliente: clienteEnVenta,
        direccion: direccionEnVenta,
        pago: pagoEnVenta
    };
    carrito = [];
    clienteSeleccionadoId = null;
    metodoPagoSeleccionado = 'Efectivo';
    direccionElegida = '';
    direccionTemporal = '';
    clienteTemporalNombre = '';
    clienteTemporalNumero = '';
    await cargarDatosPedidos();

    if (faltantes.length > 0) {
        mostrarAviso(`Pedido registrado con faltantes:\n${faltantes.map(f => `- ${f}`).join('\n')}\nReponé esos productos en Inventario.`);
    }
}
