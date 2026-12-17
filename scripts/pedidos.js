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
let carrito = [];
let ticketActual = null;

function inyectarEstilosTicket() {
    if (document.getElementById('estilos-ticket')) return;
    const estilo = document.createElement('style');
    estilo.id = 'estilos-ticket';
    estilo.textContent = `
        @media print {
            body * { visibility: hidden !important; }
            #ticket-imprimible, #ticket-imprimible * { visibility: visible !important; }
            #ticket-imprimible {
                position: absolute; left: 0; top: 0; width: 100%;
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
    renderizarPedidos();
}

function formatearMoneda(valor) {
    const numero = Number(valor);
    return isNaN(numero) ? '$0.00' : `$${numero.toFixed(2)}`;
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
            const precio = item.precio !== null && item.precio !== undefined ? formatearMoneda(item.precio) : 's/precio';
            const faltan = faltantesDeItem(item, 1);
            html += `
                <button data-accion="agregar" data-id="${item.id}" title="${item.nombre}" style="position: relative; background: var(--color-card-bg); border: 1px solid ${faltan.length > 0 ? '#dc2626' : 'var(--color-border)'}; border-radius: 12px; padding: 16px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 10px; box-shadow: 0 6px 16px rgba(0,0,0,0.06);">
                    ${faltan.length > 0 ? `<span style="position: absolute; top: 8px; right: 8px; width: 22px; height: 22px; border-radius: 6px; background: #dc2626; color: white; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; justify-content: center;">!</span>` : ''}
                    <div style="width: 72px; height: 72px; border-radius: 50%; overflow: hidden; background: var(--color-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; font-weight: bold;">
                        ${item.imagen
                            ? `<img src="${item.imagen}" alt="${item.nombre}" style="width: 100%; height: 100%; object-fit: cover;">`
                            : (item.nombre ? item.nombre.charAt(0).toUpperCase() : 'P')}
                    </div>
                    <span style="font-weight: 700; color: var(--color-text); font-size: 0.95rem;">${precio}</span>
                </button>
            `;
        });
        html += `</div>`;
    }

    const lineasTicket = ticketActual ? ticketActual.lineas : carrito;
    const totalTicket = lineasTicket.reduce((suma, l) => suma + (Number(l.precio) || 0) * l.cantidad, 0);
    const fechaTicket = ticketActual ? ticketActual.fecha : new Date().toISOString();
    const nombreNegocio = (typeof config !== 'undefined' && config.nombreNegocio) ? config.nombreNegocio : 'Dinner Craft';

    html += `
                </div>
                <div style="flex: 2 1 320px; min-width: 280px;">
                    <div id="ticket-imprimible" style="background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 20px; box-shadow: 0 6px 16px rgba(0,0,0,0.06);">
                        <h3 style="margin: 0 0 2px 0; color: var(--color-text); font-size: 1.05rem;">Ticket</h3>
                        <p style="margin: 0 0 12px 0; color: var(--color-text); opacity: 0.75; font-size: 0.82rem;">${nombreNegocio} · ${new Date(fechaTicket).toLocaleString()}</p>
                        ${lineasTicket.length === 0
                            ? `<p style="margin: 0; color: var(--color-text); opacity: 0.6; font-style: italic; font-size: 0.88rem;">El ticket está vacío.</p>`
                            : lineasTicket.map(l => `
                                <div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed var(--color-border); font-size: 0.9rem; color: var(--color-text);">
                                    <span style="flex: 1;">${l.cantidad} × ${l.nombre}</span>
                                    <span style="white-space: nowrap;">${formatearMoneda((Number(l.precio) || 0) * l.cantidad)}</span>
                                    ${!ticketActual ? `<button data-accion="sacar" data-id="${l.id}" title="Quitar del ticket" style="padding: 2px 8px; background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; cursor: pointer; font-weight: 700;">✕</button>` : ''}
                                </div>
                            `).join('')}
                        <div style="display: flex; justify-content: space-between; padding-top: 10px; font-weight: 700; color: var(--color-text);">
                            <span>Total</span>
                            <span>${formatearMoneda(totalTicket)}</span>
                        </div>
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
    `;

    contenido.innerHTML = html;

    contenido.onclick = (evento) => {
        const boton = evento.target.closest('button[data-accion]');
        if (!boton) return;
        const accion = boton.dataset.accion;
        const id = Number(boton.dataset.id);
        if (accion === 'agregar') agregarAlCarrito(id);
        else if (accion === 'sacar') { carrito = carrito.filter(l => l.id !== id); renderizarPedidos(); }
        else if (accion === 'cobrar') cobrarPedido();
        else if (accion === 'vaciar') { carrito = []; renderizarPedidos(); }
        else if (accion === 'imprimir') window.print();
        else if (accion === 'nuevo') { ticketActual = null; renderizarPedidos(); }
    };
}

function agregarAlCarrito(id) {
    const item = todosItemsPedidos.find(i => i.id === id);
    if (!item) return;
    const linea = carrito.find(l => l.id === id);
    const cantidadDeseada = (linea ? linea.cantidad : 0) + 1;

    const faltan = faltantesDeItem(item, cantidadDeseada);
    if (faltan.length > 0) {
        mostrarAviso(`Falta materia prima para "${item.nombre}":\n${faltan.map(f => `- ${f}`).join('\n')}\n\nReponé en Inventario.`, 'No se puede vender');
        return;
    }

    if (linea) {
        linea.cantidad += 1;
    } else {
        carrito.push({ id: item.id, nombre: item.nombre, precio: item.precio, cantidad: 1 });
    }
    renderizarPedidos();
}

// Devuelve la lista de materia prima que falta para vender `cantidadDeseada` unidades.
function faltantesDeItem(item, cantidadDeseada) {
    const faltan = [];
    if (item.stock < cantidadDeseada) {
        faltan.push(`${item.nombre} (hay ${item.stock})`);
    }
    for (const sub of item.asociados || []) {
        const extra = todosItemsPedidos.find(i => i.id === sub.id);
        if (!extra) {
            faltan.push('un producto asociado que ya no existe');
            continue;
        }
        const necesario = sub.cantidad * cantidadDeseada;
        if (extra.stock < necesario) {
            faltan.push(`${extra.nombre} (hay ${extra.stock}, necesita ${necesario})`);
        }
    }
    return faltan;
}

async function cobrarPedido() {
    if (carrito.length === 0) return mostrarAviso('El carrito está vacío.');

    const problemas = [];
    for (const linea of carrito) {
        const item = todosItemsPedidos.find(i => i.id === linea.id);
        if (!item) continue;
        faltantesDeItem(item, linea.cantidad).forEach(f => problemas.push(`${item.nombre}: ${f}`));
    }
    if (problemas.length > 0) {
        return mostrarAviso(`Falta materia prima:\n${problemas.map(p => `- ${p}`).join('\n')}\n\nReponé en Inventario antes de vender.`, 'No se puede vender');
    }

    const seguro = await confirmarAccion('¿Registrar este pedido? Se consume el stock y sus productos asociados.', 'Registrar pedido');
    if (!seguro) return;

    const faltantes = [];
    const lineasTicket = [];

    for (const linea of carrito) {
        const item = todosItemsPedidos.find(i => i.id === linea.id);
        if (!item) continue;

        const vendidas = Math.min(item.stock, linea.cantidad);
        if (vendidas < linea.cantidad) faltantes.push(`${item.nombre}: faltaron ${linea.cantidad - vendidas}`);
        item.stock -= vendidas;
        await dbGuardarItem(item, false);

        const asociadosVendidos = [];
        for (const sub of item.asociados || []) {
            const extra = todosItemsPedidos.find(i => i.id === sub.id);
            if (!extra) continue;
            const necesario = sub.cantidad * linea.cantidad;
            const consumir = Math.min(extra.stock, necesario);
            const faltante = necesario - consumir;
            if (consumir > 0) {
                extra.stock -= consumir;
                await dbGuardarItem(extra, false);
            }
            if (faltante > 0) faltantes.push(`${extra.nombre}: faltaron ${faltante}`);
            asociadosVendidos.push({ id: extra.id, nombre: extra.nombre, cantidad: consumir, faltante });
        }

        await dbRegistrarVentaDinner({
            fecha: new Date().toISOString(),
            itemId: item.id,
            nombre: item.nombre,
            cantidad: linea.cantidad,
            asociados: asociadosVendidos
        });

        lineasTicket.push({ id: linea.id, nombre: linea.nombre, precio: linea.precio, cantidad: linea.cantidad });
    }

    avisarCambioDinner();

    ticketActual = { fecha: new Date().toISOString(), lineas: lineasTicket };
    carrito = [];
    await cargarDatosPedidos();

    if (faltantes.length > 0) {
        mostrarAviso(`Pedido registrado con faltantes:\n${faltantes.map(f => `- ${f}`).join('\n')}\nReponé esos productos en Inventario.`);
    }
}
