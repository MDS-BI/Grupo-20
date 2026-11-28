# Contrato del Catálogo comercial

## Propósito

Definir el comportamiento observable del apartado «Catálogo comercial» (US26, FR-126 a FR-132) y su consumo desde «Solicitar cotización» del Portal del Cliente. La fuente funcional es [`../spec.md`](../spec.md); el modelo resumido está en [`../data-model.md`](../data-model.md#14-catálogo-comercial-historia-de-usuario-26). Reutiliza el marco ERP, los tokens de tema y `localStorage`; no añade backend, dependencia ni módulo nuevo.

## Vista interna

- La barra lateral incluye «Catálogo comercial» como sexta opción, con `aria-label` accesible y ruta `?view=catalog` registrada en `ROUTE_VIEWS`/`VIEW_ROUTES` (FR-126).
- `src/components/catalog.js` renderiza `#catalog-heading` con el título «Catálogo comercial», las pestañas «Vigentes» y «Archivados» (`data-action="catalog-status-filter"`) y una tabla con código, nombre, descripción, categoría, precio base en USD, estado y acciones según permiso (FR-128).
- «Vigentes» muestra servicios sin `archivedAt`, incluso los que tienen estado «Inactivo»; «Archivados» muestra los que conservan `archivedAt`. El estado visible sigue siendo «Activo», «Inactivo» o «Archivado» según corresponda.
- Gerencia ve el formulario `#catalog-form` y las acciones `edit-catalog-service`, `archive-catalog-service` y `restore-catalog-service`. Ventas ve solo la tabla y una nota de solo consulta; los controles se ocultan también en la capa de interfaz (FR-127, FR-128).
- El formulario captura nombre, descripción, categoría, precio base y estado; el código se muestra solo como vista de solo lectura con la pista de que se genera automáticamente (FR-129).
- Un precio negativo, vacío o no numérico se rechaza con `El precio base debe ser un número mayor o igual a cero.` y no escribe en `erp_catalog_services`. Los demás campos obligatorios usan `Completa los campos obligatorios.` (FR-129).
- Cancelar una edición con cambios sin guardar pide confirmación antes de descartarlos (FR-022).

## Persistencia y operaciones

- `erp_catalog_services` contiene el arreglo de servicios con `id`, `code`, `name`, `description`, `category`, `basePriceUsd`, `status`, `archivedAt`, `createdAt` y `updatedAt`.
- `loadCatalogServices()` devuelve cuatro servicios semilla cuando la clave no existe o es inválida; respeta un arreglo vacío guardado explícitamente.
- `generateCatalogCode()` produce `SERV-001`, `SERV-002`, ... según `catalog.codePrefix`, `catalog.codePad` y `catalog.start`, sin repetir códigos aunque estén archivados; `updateCatalogService()` conserva el código existente.
- `archiveCatalogService()` escribe `archivedAt` y `restoreCatalogService()` lo vuelve a `null`; ninguna operación elimina el servicio ni cambia su `status` (FR-129).
- La lectura privada `listCatalogServices()` exige `catalog:view`; la lectura pública `getPublicCatalogServices()` filtra `status === 'Activo'` y sin `archivedAt`; las cuatro operaciones de escritura exigen `catalog:manage` (FR-127).

## Integración con el Portal del Cliente

- `renderClientPortalHtml()` recibe `serviceOptions = getPublicCatalogServices()` y renderiza «Servicio de interés» como `<select data-role="catalog-service">` cuyo `value` es `service.code` y cuyo texto incluye el nombre y el precio base formateado en USD (FR-131).
- Al cambiar el servicio, `src/app.js` escribe el precio base en `#portal-quote-form [name="monto_estimado"]`, casilla de solo lectura con pista visible. El visitante no puede capturar un monto libre (FR-131).
- `handlePortalQuoteSubmit()` vuelve a resolver el servicio desde la capa de datos antes de guardar; si no existe, está inactivo o está archivado, rechaza con `Completa los campos obligatorios.` y no crea registros (FR-114, FR-131).
- El `Documento` creado conserva `servicio_interes` con el nombre visible, `servicio_codigo`, `monto_estimado` y `precio_aplicado_usd` con el precio vigente al enviar. Un cambio posterior de precio, estado o archivado no modifica ese snapshot (FR-115, FR-132).
- El prospecto, `consentimiento`, `consentimiento_fecha` y `consentimiento_version` se crean igual que antes; la pestaña «Soporte Postventa» y la ruta de tickets no cambian (FR-114 a FR-116).

## Permisos y mensajes

| Acción                           | N4  | N3  | N2  | N1  | Visitante |
| -------------------------------- | --- | --- | --- | --- | --------- |
| Ver catálogo (`catalog:view`)    | Sí  | No  | Sí  | No  | No        |
| Gestionar (`catalog:manage`)     | Sí  | No  | No  | No  | No        |
| Elegir servicio activo en portal | Sí  | Sí  | Sí  | Sí  | Sí        |

La denegación exacta es `No tienes permiso para realizar esta acción` y se aplica en la interfaz y en `src/storage.js`, también ante enlaces profundos o llamadas directas (FR-095, FR-096, FR-127).

## Expectativas de verificación

- Gerencia crea un servicio, obtiene `SERV-005`, lo edita conservando el código, lo archiva y lo restaura sin borrarlo (SC-053).
- Ventas abre `?view=catalog`, ve la tabla y no encuentra `#catalog-form` ni botones de edición, archivo o restauración (SC-054).
- Un precio negativo muestra el mensaje exacto y deja el arreglo sin cambios (SC-053).
- El portal no ofrece servicios inactivos ni archivados; al elegir `SERV-001` el monto estimado pasa a ser `1500` en una casilla de solo lectura (SC-054).
- La cotización guardada conserva `servicio_codigo`, `monto_estimado` y `precio_aplicado_usd` aunque después cambie el catálogo (SC-054).

## Integración

- `src/utils/catalog.js`: constantes, normalización, validación, generación de código y filtros puros.
- `src/module-config.js`: bloque `catalog` y campos de documento ocultos.
- `src/storage.js`: persistencia y CRUD con permisos.
- `src/auth/permissions.js`: `catalog:view` y `catalog:manage`.
- `src/components/shell.js`: acceso lateral.
- `src/components/catalog.js` y `src/app.js`: vista, ruta, estado y eventos.
- `src/components/client-portal.js`: desplegable y monto calculado.
- `contracts/auth.md`, `contracts/customer-portal.md` y `contracts/entity-storage.md`: contratos compartidos.
