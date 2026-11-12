# Vista Estudio — proyecto para continuar en Claude

## Ejecutar
Requiere Node.js 24 y npm. Desde esta carpeta:

```sh
npm ci
npm run dev
```

Abrir http://127.0.0.1:4173/. Mantener el proceso encendido.

```sh
npm run build
node tests.mjs
```

La primera ejecución crea una base SQLite local y carga el catálogo del Excel incluido. No necesita archivos de la computadora original. La copia entregada elimina la dependencia de la configuración de hosting Sites; para publicar hay que configurar un servidor compatible o adaptar el despliegue.

## Archivos principales
- `dist/client/index.html`: estructura, portada y ventanas de producto/carrito/IA.
- `dist/client/style.css`: estilos responsive, identidad y banner que cubre el título al scrollear.
- `dist/client/app.js`: catálogo, fichas con pestañas, carrito, carga de fotos y checkout.
- `dist/client/assets/`: fotos reales, banner generado, fuentes, logo y `Vista_Catalogo_Web.xlsx`.
- `dist/client/admin.html`: importación del Excel con token de administrador.
- `src/catalog.js`: lectura y validación del Excel.
- `src/worker.js`: API, catálogo, cotizaciones, pedidos y conexiones externas.
- `scripts/serve.mjs`: servidor local y SQLite.
- `scripts/build.mjs`: genera Worker y catálogo inicial.
- `db/`, `drizzle/`: esquema y migraciones.

Aunque están dentro de `dist/client`, HTML, CSS y JS son los archivos fuente actuales: no borrarlos ni regenerarlos desde un framework vacío.

## Estado real
La web visual, fichas, pestañas, desplegables, catálogo y carrito están implementados. Se eliminaron las tarjetas duplicadas de portada; los nombres Eclipse LED y Umbral LED están sobre sus fotos en la colección; las otras piezas aparecen bajo “Próximamente”. Estas últimas todavía conservan botones de compra: definir su disponibilidad comercial antes del lanzamiento.

IA y Mercado Pago tienen código de integración, pero NO están activados ni probados de punta a punta con credenciales reales. No afirmar que funcionan hasta verificarlo. No hay claves, datos de pedidos ni base SQLite del usuario en esta entrega.

Mercado Pago ya reserva stock al crear el pedido (`inventory.held`, vence a los 20 minutos si no se paga), descuenta stock una sola vez al aprobarse el pago (protegido contra pagos duplicados o notificaciones repetidas) y expone `POST /api/mp/webhook` para la confirmación asíncrona. Falta: configurar esa URL como webhook en el panel de Mercado Pago, completar `MP_WEBHOOK_SECRET` con el secreto que da ese panel (si no se configura, el webhook igual funciona porque siempre vuelve a consultar el pago por ID a la API de MP, pero sin validar la firma) y probar el circuito completo con credenciales de prueba reales.

El límite de 3 ambientaciones diarias ahora se controla por cookie de sesión **y** por IP del cliente (`CF-Connecting-IP`, que Cloudflare asigna y no puede falsificar el navegador): borrar las cookies ya no permite saltarse el límite. Falta: probar la generación real con una clave de OpenAI (los modelos GPT Image requieren verificación de organización habilitada en la cuenta).

Crear `.env.local` a partir de `.env.example` y configurar los secretos solo en el servidor. Nunca publicarlos en el navegador ni subirlos al repositorio. `COMMERCE_LIVE=false` mantiene el modo de prueba. Revisar requisitos actuales del proveedor antes de habilitar servicios.

Los precios, stock, envíos y medidas del catálogo son de ejemplo. Las dimensiones, peso, especificaciones eléctricas y documentos definitivos están pendientes. No inventar certificaciones ni reseñas.

## Antes de vender
- Probar generación real con foto de ambiente y referencia correcta del producto, errores y límites de uso (requiere `OPENAI_API_KEY` con verificación de organización habilitada para usar modelos GPT Image).
- Probar Mercado Pago en sandbox de punta a punta con credenciales de prueba reales: crear pedido, pagar con tarjetas de prueba (aprobada, rechazada, pendiente) y confirmar que el webhook y `GET /api/order/:id` reconcilian el estado.
- Configurar la URL del webhook (`/api/mp/webhook`) en el panel de Mercado Pago y cargar `MP_WEBHOOK_SECRET` para validar la firma de las notificaciones.
- Revisar autenticación de administración, límites de carga y de generación, privacidad, almacenamiento y datos comerciales.
- Cambiar el Excel por datos comerciales confirmados. Para actualizar una base ya inicializada, importar desde `/admin.html`; editar el archivo solo cambia la semilla para nuevas bases.

## Criterio de diseño aprobado
Conservar nombre, logo, tipografías Syne/Open Sans y colores: azul #0500FC, lima #C1FF72, violeta #8705FA y carbón #1D1D1B. Diseño premium accesible argentino. Interfaz limpia inspirada en Apple con fotos reales de los productos en contextos aspiracionales. Información de producto inspirada en la organización de IKEA, con identidad Vista.

Eclipse LED = espejo convexo con LED. Umbral LED = espejo cóncavo con LED. Mantener sus geometrías diferentes.

Portada aprobada:
- Material + Reflejo = Vista
- H1, primera línea: Espejos de diseño
- Segunda línea azul: que cambian tu percepción.
- Bajada: ¿Estabas buscando un espejo? Y encontraste algo distinto.

El aviso general de tienda de prueba se retiró por pedido del usuario; los avisos específicos siguen en las fichas y checkout.
