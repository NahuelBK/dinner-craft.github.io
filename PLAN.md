# Plan de cambios - Dinner Craft

## Hecho
- Base local compartida entre Catálogo e Inventario (IndexedDB `DinnerCraftDB`, una sola lista de ítems).

## En curso
- [ ] Productos asociados por ítem: `asociados: [{ id, cantidad }]`
  - [ ] Se configuran en Catálogo al crear o editar un producto (se elige un producto del inventario y su cantidad).
  - [ ] Al vender N unidades se consume del stock `cantidad × N` de cada producto asociado (ej: Pizza con Aceitunas 8, Caja 1, Cosito 1; se venden 2 pizzas → 16 aceitunas, 3 → 24).
  - [ ] Si falta stock de un producto asociado: se avisa, se consume lo disponible y el ítem queda marcado para reponer.
- [ ] Inventario: no renderiza la interfaz, queda en "Cargando interfaz de inventario...".
  - Causa probable: `clients.js` sube la versión de `DinnerCraftDB` y `db.js` abría con una versión fija menor → error.
  - [ ] Copiar la estética de Clientes y/o Catálogo.

## Pendiente (más adelante)
- [ ] Pedidos / tickets: en una venta se registra qué producto se imprime; Pedidos lee el catálogo sin sobrescribirlo; se puede imprimir un ticket con varios productos del catálogo.
