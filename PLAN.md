# Plan de cambios - Dinner Craft

## Reglas de trabajo
- NO clonar repos: se edita el archivo directo desde GitHub (endpoint de contenidos, como el editor web).
- Nunca tocar git sin confirmación explícita del usuario.
- Toda imagen se carga POR LINK y POR ARCHIVO DE LA PC, al CREAR y al EDITAR.
- Código en español.

## Hecho
- Base local compartida (IndexedDB `DinnerCraftDB`) entre Catálogo, Inventario, Pedidos y Registro.
- Productos asociados con cantidad; se consumen `cantidad × unidades vendidas`.
- Emparentado: hijo sin precio hereda el del padre (recursivo, al momento del ticket).
- Cadena de ingredientes: se descuenta lo del padre + lo propio del hijo.
- Stock por cantidad o fluctuante (píldora Con stock / Sin stock).
- Pedidos en Inicio: carrito/ticket, click izquierdo suma, derecho resta, ✕ por línea, cliente + dirección, estado de pago (Efectivo, Transferencia, Fiado; fiado = pago pendiente).
- Ticket estilo recibo 58mm con logo del negocio o inicial por defecto, sin QR.
- Aviso rojo ( ! ) y bloqueo de venta si falta materia prima.
- Inventario: alta/editar con imagen (link o PC), stock por cantidad o fluctuante, aviso de faltantes.
- Clientes: cajas con scroll (direcciones y fiados), último pedido, botón Editar.

## Pendiente
- [ ] **Editar Registro (ledger)**: poder borrar del historial pedidos individuales, por rango de fechas, o todo; SIEMPRE confirmando al escribir el nombre del negocio y Aceptar.
- [ ] Mitad y mitad: elegir dos pizzas, precio más alto, registrar gustos. Falta definir stock (¿padre una vez + extras de ambas?).
- [ ] Número de pedido en el ticket.
- [ ] Fiado: registrar la deuda en el cliente (`pedidosFiados`).
- [ ] Registro de gastos de reposición (compra de mercadería con fecha y precio).
- [ ] Verificar la impresora (¿térmica 58mm?).

## Para revisar (decisiones tomadas)
1. Compuesto = ítem con ingredientes en su cadena o padre de alguien: no se controla ni consume su propio stock.
2. Ítem simple (bebida): se controla y consume su stock.
3. El aviso rojo evalúa la próxima unidad contando lo ya cargado en el ticket.
