# Plan de cambios - Dinner Craft

## Reglas de trabajo
- NO clonar repos y NO armar commits a mano: se edita el archivo directo desde GitHub (endpoint de contenidos, como el editor web).
- Nunca tocar git sin confirmación explícita del usuario.
- Toda imagen se carga POR LINK y POR ARCHIVO DE LA PC, al CREAR y al EDITAR.
- Código en español (nombres, textos, comentarios).

## Hecho
- Base local compartida entre Catálogo e Inventario (IndexedDB `DinnerCraftDB`).
- Productos asociados por ítem con cantidad; se consumen `cantidad × unidades vendidas`.
- Ticket estilo recibo, 58mm (48mm imprimibles), logo del negocio o inicial por defecto, hora 24h, sin QR.
- Inventario: stock, reponer, eliminar, aviso de faltantes.
- Pedidos en Inicio: carrito/ticket, quitar líneas, bloqueo sin materia prima con aviso rojo ( ! ).
- Avisos/confirmaciones con modales propios (sin popups del navegador).
- Alta desde Catálogo sin stock ni check de catalogado.

## Hecho en este cambio
- [x] Inventario: botón Editar por ítem (nombre, stock, imagen, visibilidad) y alta con imagen.
- [x] Catálogo: imagen al crear y editar (link o PC).
- [x] Ticket: cliente seleccionable + su dirección, y estado de pago (Efectivo, Transferencia, Fiado; si no, "pago pendiente").
- [x] Compuestos sin stock propio: su disponibilidad sale sólo de sus asociados (interpretación aplicada, revisar).
- [x] Emparentado: item con `padreId`; si no tiene precio propio hereda el del padre (recursivo) y se resuelve al momento del ticket.
- [x] Pedidos: segundo toque en un producto resta del ticket; en 0 sale. Menú contextual deshabilitado en las tarjetas.

## Pendiente
- [ ] Mitad y mitad: elegir dos pizzas, tomar el precio más alto y registrarlo en el ticket/venta como "mitad X mitad Y". FALTA DEFINIR: cómo descuenta stock (¿los asociados de ambas completos, la mitad de cada uno, o nada?).
- [ ] Número de pedido en el ticket (no confirmado).
- [ ] "Venta de a uno salvo bebidas" (no confirmado cómo aplicarlo).
- [ ] Impresora: verificar si es térmica 58mm.
- [ ] Pedidos: fiado debería registrar deuda en el cliente (hoy sólo queda como texto del pago).

## Para revisar (decisiones tomadas)
1. Compuesto = ítem con asociados: no se controla ni consume su propio stock.
2. Ítem sin asociados (bebida): se controla y consume su stock de inventario.
3. Dirección del ticket: la habitual del cliente.
