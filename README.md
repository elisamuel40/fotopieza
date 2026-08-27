# Fotopieza

Fotopieza es una **aplicación web progresiva (PWA)** pensada para la captura fotográfica de piezas de automóviles en un almacén. Emplea un escáner de código de barras HID para identificar la pieza, utiliza la cámara del dispositivo y puede operar sin conexión a internet gracias a un *service worker*.

## Características principales

- Carga un catálogo de productos desde un archivo **CSV** con SKU, descripción y opcionalmente UPC.
- Muestra la información de la pieza al escanear su código de barras.
- Toma una o dos fotografías por pieza y guarda los registros en **IndexedDB** para su uso fuera de línea.
- Permite aplicar **watermarks** y eliminar el fondo de las fotos con la API propia de `api.myhandy.tools` (a través de un proxy en nginx, ver `docs/DEPLOY.md`) o con Photoroom.
- Sincroniza las fotos guardadas a servicios de nube (Google Drive, Dropbox) o vía FTP cuando hay conexión.
- Funciona como PWA y puede instalarse en dispositivos móviles.

## Estructura del proyecto

```
assets/        Imágenes y recursos estáticos
css/           Hojas de estilo de la interfaz
js/            Módulos JavaScript de la aplicación
index.html     Vista principal de la aplicación
manifest.json  Manifest de la PWA
service-worker.js  Lógica del Service Worker
```

Los módulos JavaScript están divididos por responsabilidades:

- `app.js` orquesta el flujo de la aplicación.
- `ConfigManager.js` maneja la configuración persistente.
- `cameraHandler.js` controla la cámara.
- `csvParser.js` analiza el catálogo de productos.
- `storageHandler.js` gestiona IndexedDB.
- `syncHandler.js` realiza la sincronización con la nube.
- `photoEditor.js` aplica filtros o watermarks.
- `barcodeScannerHandler.js` interpreta los códigos de barras del escáner HID.
- `uiHandler.js` actualiza la interfaz.
- `utils.js` contiene funciones auxiliares.

## Uso rápido

1. Hospeda el contenido de este repositorio en un servidor estático (por ejemplo con `python3 -m http.server`) o abre `index.html` directamente en un navegador que soporte PWA.
2. Carga un archivo **CSV** con los productos. Es necesario que incluya al menos las columnas `sku` y `descripcion` (la cabecera se reconoce en español o inglés). `upc` es opcional.
3. Configura el servicio de sincronización (Google Drive, Dropbox, FTP o ninguno) y las opciones de fotografía (watermark, dos fotos, etc.).
4. Conecta un escáner de código de barras HID y escanea una pieza. La aplicación mostrará la información del producto y permitirá tomar la foto.
5. Las imágenes se guardan localmente y se sincronizarán automáticamente cuando haya conexión.

La primera vez que se abre la página se registra el `service-worker` para posibilitar el funcionamiento fuera de línea. Si instalas la PWA en un móvil, podrás usar la aplicación incluso sin red y las fotos se enviarán cuando vuelva la conexión.

## Desarrollo y pruebas

No se requiere un entorno de construcción especial. El proyecto usa HTML5, CSS y JavaScript plano junto con Bootstrap desde CDN. Para realizar cambios simplemente edita los archivos y recarga la página en el navegador. Algunas funcionalidades como la sincronización con la nube podrían requerir servidores o claves de API externas.

## Contribuir

Las mejoras o correcciones son bienvenidas. Abre un *pull request* o crea un *issue* con la descripción del cambio propuesto.


