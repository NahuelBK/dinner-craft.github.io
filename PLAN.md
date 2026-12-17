# Plan de cambios - Dinner Craft

## Hecho
- Base local compartida entre Catálogo e Inventario (IndexedDB `DinnerCraftDB`, una sola lista de ítems).
- Productos asociados por ítem: `asociados: [{ id, cantidad }]`, se configuran en Catálogo (crear o editar).
- Inventario: sólo stock (reponer, eliminar, aviso de faltantes). La venta no se registra acá.
- Pedidos en Inicio: se eligen ítems del catálogo (imagen + precio), se suman al carrito/ticket y el ticket se imprime.
- Cobrar pedido consume stock del ítem y de sus asociados (`cantidad × unidades`).
- Catálogo: botón Editar (nombre, precio, imagen).
- Sin datos de ejemplo precargados: la app usa sólo la base local del navegador.
- Avisos, confirmaciones y cantidades con modales propios de la app (sin popups nativos del navegador).
- Inicio: aviso rojo ( ! ) en el ítem que no tiene materia prima; no se puede vender si está incompleto.
- Ticket: se pueden sacar productos individualmente además de vaciar todo.

## Pendiente
- [ ] Definir qué más falta (a pedido del usuario).
