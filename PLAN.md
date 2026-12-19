# Plan de cambios - Dinner Craft

## Reglas de trabajo
- NO clonar repos y NO armar commits a mano: se edita el archivo directo desde la página de GitHub (endpoint de contenidos, como el editor web).
- Nunca tocar git sin confirmación explícita del usuario.
- Toda imagen se puede cargar POR LINK y POR ARCHIVO DE LA PC, tanto al CREAR como al EDITAR.
- El código se escribe en español (nombres, textos, comentarios).

## Listo en local (SIN subir)
- Ticket: logo por defecto cuando el negocio no tiene logo (cuadro oscuro con la inicial del negocio).

## Inventario
- [ ] Falta botón/opción EDITAR por ítem (hoy sólo hay Reponer y Eliminar).
  - [ ] Cambiar nombre, imagen (link o PC), stock.
- [ ] Alta de ítem: stock inicial + imagen (link o PC).
- [ ] El stock se gestiona SÓLO acá.

## Catálogo
- [ ] Alta SIN stock: el stock inicial es sólo del Inventario.
- [ ] Imagen al crear Y al editar (link o PC), como el logo del negocio.
- [ ] El catálogo maneja: precio, productos asociados, visibilidad.
- [ ] Productos compuestos sin stock propio: su disponibilidad se calcula de sus componentes.
  - Ej: Papas fritas chicas = 2 bolsas de papas fritas + 1 bandeja de papas fritas. No existe stock de "bandeja", se crea en base al stock de los componentes.
  - Ej: Pizza con tomate = caja de pizza, bolsa de queso, prepizza + un tomate entero.
- [ ] Un producto se vende de a UNO, salvo las bebidas (esas llevan stock propio en inventario y se marcan en catálogo).

## Pedidos / Ticket
- [ ] Elegir a qué CLIENTE va el pedido y mostrar SÓLO su dirección en el ticket (sin autodoxeo tipo olaclick).
- [ ] Estado de pago: Efectivo, Transferencia o Fiado. Si no está pago, el ticket figura "pago pendiente".
- [ ] Sin QR ni "guarda este código".

### Comparación: recibo de la foto vs. nuestro ticket
| Elemento del recibo | ¿Lo tenemos? |
|---|---|
| Logo (recuadro oscuro con marca) | Sí, con logo guardado o inicial por defecto (local, sin subir) |
| Nombre del negocio | Sí (`config.nombreNegocio`) |
| Dirección del negocio | NO existe en la configuración |
| Fecha y hora | Sí |
| `#4 - Domicilio - PDV` (número de pedido) | NO |
| Teléfono/ID `AR-4207458850` | NO |
| Método de pago `Payro 260` | NO (estado de pago pedido) |
| Líneas `X1 Producto $ precio` | Sí |
| Subtotal | Sí |
| Precio de entrega | NO |
| Total | Sí |
| "Este documento no tiene valor fiscal." | Sí |
| Estado de pago: No pagado | FALTA (pedido) |
| Total a pagar | Sí |
| Cliente + dirección del cliente | FALTA (pedido) |
| Pie con código/QR | Se quita (pedido) |

## Preguntas antes de implementar
1. Producto compuesto: ¿NO lleva stock propio y se calcula de los componentes (lo disponible = mínimo entre componentes), o lleva stock propio que se arma al reponer?
2. (Respondida) Estado de pago: Efectivo, Transferencia, Fiado; pendiente figura como "pago pendiente".
3. Número de pedido: ¿lo agrego al ticket? Teléfono y dirección del negocio NO van (sólo dirección del cliente).
4. Editar en Inventario: ¿nombre, imagen y stock? ¿Algo más?
