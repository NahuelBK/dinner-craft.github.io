# Plan de cambios - Dinner Craft

## Hecho
- Base local compartida entre Catálogo e Inventario (IndexedDB `DinnerCraftDB`, una sola lista de ítems).
- Productos asociados por ítem: `asociados: [{ id, cantidad }]`, se configuran en Catálogo (crear o editar).
- Inventario: sólo stock (reponer, eliminar, aviso de faltantes). La venta ya no se registra acá.
- Pedidos en Inicio: se eligen ítems del catálogo (imagen + precio), se suman al carrito/ticket y el ticket se imprime.
- Cobrar pedido consume stock del ítem y de sus productos asociados (`cantidad × unidades`), con aviso de faltantes.
- Catálogo: botón Editar (nombre, precio, imagen).

## Pendiente
- [ ] Definir qué más falta (a pedido del usuario).
