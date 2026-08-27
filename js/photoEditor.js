// photoEditor.js - Módulo para procesamiento y edición de fotos

const PhotoEditor = (() => {

    // --- Funciones Auxiliares de Carga y Conversión ---

    /**
     * Convierte un Blob de imagen a un objeto HTMLImageElement cargado.
     * @param {Blob} blob - El Blob de la imagen.
     * @returns {Promise<HTMLImageElement>} Promesa que se resuelve con el elemento Image.
     */
    function _blobToImage(blob) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url); // Liberar memoria
                resolve(img);
            };
            img.onerror = (err) => {
                URL.revokeObjectURL(url);
                reject(new Error("Error al cargar Blob como imagen: " + err));
            };
            img.src = url;
        });
    }

    /**
     * Convierte una DataURL de imagen a un objeto HTMLImageElement cargado.
     * @param {string} dataURL - La DataURL de la imagen.
     * @returns {Promise<HTMLImageElement>} Promesa que se resuelve con el elemento Image.
     */
    function _dataURLToImage(dataURL) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                resolve(img);
            };
            img.onerror = (err) => {
                reject(new Error("Error al cargar DataURL como imagen: " + err));
            };
            img.src = dataURL;
        });
    }

    /**
     * Convierte un elemento canvas a un Blob.
     * @param {HTMLCanvasElement} canvas - El elemento canvas.
     * @param {string} [type='image/jpeg'] - El tipo MIME de la imagen.
     * @param {number} [quality=0.9] - La calidad de la imagen para formatos como image/jpeg.
     * @returns {Promise<Blob>} Promesa que se resuelve con el Blob.
     */
    function _canvasToBlob(canvas, type = 'image/jpeg', quality = 0.9) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Fallo al convertir canvas a Blob."));
                    }
                },
                type,
                quality
            );
        });
    }


    // --- Funciones Principales de Edición ---

    /**
     * Combina una imagen principal con una imagen miniatura (thumbnail).
     * @param {string | Blob} mainImageSource - La imagen principal (DataURL o Blob).
     * @param {string | Blob} thumbImageSource - La imagen miniatura (DataURL o Blob).
     * @param {object} [options] - Opciones para la combinación.
     * @param {string} [options.position='top-right'] - Posición del thumbnail ('top-left', 'top-right', 'bottom-left', 'bottom-right').
     * @param {number} [options.thumbScale=0.25] - Escala del thumbnail relativa al ancho de la imagen principal.
     * @param {number} [options.padding=0.02] - Padding alrededor del thumbnail, relativo al ancho de la imagen principal.
     * @returns {Promise<string>} DataURL de la imagen combinada (JPEG).
     */
    async function combineImages(mainImageSource, thumbImageSource, options = {}) {
        const {
            position = 'top-right',
            thumbScale = 0.25,
            padding: paddingScale = 0.02
        } = options;

        try {
            const mainImg = mainImageSource instanceof Blob ? await _blobToImage(mainImageSource) : await _dataURLToImage(mainImageSource);
            const thumbImg = thumbImageSource instanceof Blob ? await _blobToImage(thumbImageSource) : await _dataURLToImage(thumbImageSource);

            const canvas = document.createElement('canvas');
            canvas.width = mainImg.naturalWidth || mainImg.width;
            canvas.height = mainImg.naturalHeight || mainImg.height;
            const ctx = canvas.getContext('2d');

            // 1. Dibujar imagen principal
            ctx.drawImage(mainImg, 0, 0);

            // 2. Calcular dimensiones y posición del thumbnail
            const thumbWidth = canvas.width * thumbScale;
            const thumbHeight = thumbImg.naturalHeight * (thumbWidth / (thumbImg.naturalWidth || 1)); // Mantener aspect ratio
            const padding = canvas.width * paddingScale;

            let thumbX, thumbY;

            switch (position) {
                case 'top-left':
                    thumbX = padding;
                    thumbY = padding;
                    break;
                case 'top-right':
                    thumbX = canvas.width - thumbWidth - padding;
                    thumbY = padding;
                    break;
                case 'bottom-left':
                    thumbX = padding;
                    thumbY = canvas.height - thumbHeight - padding;
                    break;
                case 'bottom-right':
                default:
                    thumbX = canvas.width - thumbWidth - padding;
                    thumbY = canvas.height - thumbHeight - padding;
                    break;
            }

            // 3. Dibujar thumbnail
            ctx.drawImage(thumbImg, thumbX, thumbY, thumbWidth, thumbHeight);
            // Borde negro fino alrededor del thumbnail
            ctx.lineWidth = Math.max(1, Math.round(canvas.width * 0.002));
            ctx.strokeStyle = '#000';
            ctx.strokeRect(thumbX, thumbY, thumbWidth, thumbHeight);

            return canvas.toDataURL('image/jpeg', 0.9); // Devolver DataURL
        } catch (error) {
            console.error("Error al combinar imágenes:", error);
            throw error; // Relanzar para que app.js lo maneje
        }
    }


    // --- Remoción de fondo vía API ---

    /**
     * Proveedores soportados para quitar el fondo.
     * - myhandy: API propia (api.myhandy.tools) proxyeada por nginx en /api/bg/remove (mismo
     *   origen, sin CORS). La key es opcional: si no se envía, nginx usa la del servidor.
     * - photoroom: API pública llamada directamente desde el navegador. La key es obligatoria.
     */
    const BG_PROVIDERS = {
        myhandy: {
            label: 'myhandy.tools',
            url: '/api/bg/remove',
            fileField: 'file',
            requiresKey: false,
            headers: (apiKey) => apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {}
        },
        photoroom: {
            label: 'Photoroom',
            url: 'https://sdk.photoroom.com/v1/segment',
            fileField: 'image_file',
            requiresKey: true,
            headers: (apiKey) => ({ 'X-API-Key': apiKey })
        }
    };

    const BG_TIMEOUT_MS = 100000; // rembg puede tardar; el proxy corta a los 90 s
    const BG_MAX_RETRIES_429 = 2; // el gateway limita a 10 peticiones/minuto

    function _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Traduce un código HTTP de la API a un mensaje corto apto para un toast.
     * @param {number} status
     * @returns {string}
     */
    function _bgErrorMessage(status) {
        if (status === 401 || status === 403) return 'API key invalida o no configurada';
        if (status === 413) return 'imagen demasiado grande';
        if (status === 422) return 'la API no acepto la imagen';
        if (status === 429) return 'limite de peticiones alcanzado, espera un momento';
        if (status >= 500) return `servicio no disponible (${status})`;
        return `error ${status}`;
    }

    /**
     * Elimina el fondo de una imagen usando el proveedor indicado.
     * @param {Blob} imageBlob - Imagen de origen (JPEG, PNG o WebP).
     * @param {object} [options]
     * @param {string} [options.provider='myhandy'] - 'myhandy' | 'photoroom'.
     * @param {string} [options.apiKey] - Key del proveedor. Opcional para myhandy.
     * @returns {Promise<Blob>} PNG, normalmente con transparencia.
     * @throws {Error} Con un mensaje en español listo para mostrar al usuario.
     */
    async function removeBackground(imageBlob, options = {}) {
        const providerId = options.provider || 'myhandy';
        const provider = BG_PROVIDERS[providerId];
        if (!provider) {
            throw new Error(`proveedor desconocido (${providerId})`);
        }
        const apiKey = (options.apiKey || '').trim();
        if (provider.requiresKey && !apiKey) {
            throw new Error(`falta la API key de ${provider.label}`);
        }
        const fileName = imageBlob.type === 'image/png' ? 'photo.png' : 'photo.jpg';

        for (let attempt = 0; ; attempt++) {
            const formData = new FormData();
            formData.append(provider.fileField, imageBlob, fileName);

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), BG_TIMEOUT_MS);
            let response;
            try {
                response = await fetch(provider.url, {
                    method: 'POST',
                    headers: provider.headers(apiKey),
                    body: formData,
                    signal: controller.signal
                });
            } catch (error) {
                console.error(`Error de red al llamar a ${provider.label}:`, error);
                if (error.name === 'AbortError') throw new Error('tiempo de espera agotado');
                throw new Error('sin conexion con el servicio');
            } finally {
                clearTimeout(timer);
            }

            if (response.ok) {
                const resultBlob = await response.blob();
                if (!resultBlob.type.startsWith('image/')) {
                    throw new Error('respuesta inesperada del servicio');
                }
                console.log(`Fondo removido por ${provider.label}. Tipo:`, resultBlob.type);
                return resultBlob;
            }

            if (response.status === 429 && attempt < BG_MAX_RETRIES_429) {
                const retryAfter = parseInt(response.headers.get('Retry-After'), 10);
                const waitSeconds = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 6;
                console.warn(`${provider.label} respondio 429; reintento ${attempt + 1} en ${waitSeconds}s`);
                await _sleep(waitSeconds * 1000);
                continue;
            }

            const detail = await response.json()
                .then(data => data.detail || data.message || (data.error && data.error.message))
                .catch(() => null);
            console.error(`Error de ${provider.label} (${response.status}):`, detail || response.statusText);
            throw new Error(_bgErrorMessage(response.status));
        }
    }

    /**
     * Aplica un watermark a una imagen.
     * @param {HTMLImageElement} baseImageElement - La imagen base ya cargada en un <img>.
     * @param {HTMLImageElement} watermarkImageElement - El logo watermark ya cargado en un <img>.
     * @param {object} [options] - Opciones para el watermark.
     * @param {string} [options.watermarkPosition='center'] - Posición ('center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'tile').
     * @param {number} [options.watermarkOpacity=0.2] - Opacidad del watermark (0.0 a 1.0).
     * @param {number} [options.watermarkScale=0.15] - Escala del watermark relativa al ancho de la imagen base (si no es 'tile').
     * @param {number} [options.padding=0.02] - Padding para posiciones en esquinas.
     * @returns {HTMLCanvasElement} El canvas con el watermark aplicado.
     */
    function _applyWatermarkToCanvas(baseImageElement, watermarkImageElement, options = {}) {
        const {
            watermarkPosition = 'center',
            watermarkOpacity = 0.2,
            watermarkScale = 0.15, // Porcentaje del ancho de la imagen base
            padding: paddingScale = 0.02
        } = options;

        const canvas = document.createElement('canvas');
        canvas.width = baseImageElement.naturalWidth || baseImageElement.width;
        canvas.height = baseImageElement.naturalHeight || baseImageElement.height;
        const ctx = canvas.getContext('2d');

        // 1. Dibujar imagen base
        ctx.drawImage(baseImageElement, 0, 0);

        // 2. Aplicar watermark
        ctx.globalAlpha = watermarkOpacity;

        const padding = canvas.width * paddingScale;
        const wmNaturalWidth = watermarkImageElement.naturalWidth || watermarkImageElement.width;
        const wmNaturalHeight = watermarkImageElement.naturalHeight || watermarkImageElement.height;

        if (watermarkPosition === 'tile') {
            // Lógica para 'tile' (más compleja, opcional)
            const patternCanvas = document.createElement('canvas');
            const patternCtx = patternCanvas.getContext('2d');
            const tileWidth = canvas.width * watermarkScale; // Escala para el tile individual
            const tileHeight = wmNaturalHeight * (tileWidth / wmNaturalWidth);
            patternCanvas.width = tileWidth * 1.5; // Espacio entre tiles
            patternCanvas.height = tileHeight * 1.5;
            patternCtx.globalAlpha = 1.0; // Opacidad ya aplicada globalmente
            patternCtx.drawImage(watermarkImageElement, 0, 0, tileWidth, tileHeight);
            const pattern = ctx.createPattern(patternCanvas, 'repeat');
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

        } else {
            const wmWidth = canvas.width * watermarkScale;
            const wmHeight = wmNaturalHeight * (wmWidth / wmNaturalWidth); // Mantener aspect ratio

            let wmX, wmY;
            switch (watermarkPosition) {
                case 'top-left':
                    wmX = padding;
                    wmY = padding;
                    break;
                case 'top-right':
                    wmX = canvas.width - wmWidth - padding;
                    wmY = padding;
                    break;
                case 'bottom-left':
                    wmX = padding;
                    wmY = canvas.height - wmHeight - padding;
                    break;
                case 'center':
                    wmX = (canvas.width - wmWidth) / 2;
                    wmY = (canvas.height - wmHeight) / 2;
                    break;
                case 'bottom-right':
                default:
                    wmX = canvas.width - wmWidth - padding;
                    wmY = canvas.height - wmHeight - padding;
                    break;
            }
            ctx.drawImage(watermarkImageElement, wmX, wmY, wmWidth, wmHeight);
        }

        ctx.globalAlpha = 1.0; // Restaurar opacidad global
        return canvas;
    }


    /**
     * Procesa una foto: la aplana sobre fondo blanco, aplica opcionalmente un watermark y la
     * devuelve como JPEG. La remoción de fondo se hace antes con removeBackground().
     * @param {Blob} photoBlob - Imagen original, combinada o PNG sin fondo.
     * @param {object} [options] - Opciones de procesamiento.
     * @param {boolean} [options.applyWatermark=false] - Si se debe aplicar watermark.
     * @param {Blob | HTMLImageElement | string} [options.watermarkSource] - Fuente del watermark (Blob, <img> ya cargado o DataURL).
     * @param {string} [options.watermarkPosition='center'] - Posición del watermark.
     * @param {number} [options.watermarkOpacity=0.4] - Opacidad del watermark.
     * @param {number} [options.watermarkScale=0.15] - Escala del watermark.
     * @returns {Promise<Blob>} El Blob de la imagen procesada (JPEG).
     */
    async function processPhoto(photoBlob, options = {}) {
        const baseImgElement = await _blobToImage(photoBlob);

        // Canvas base con fondo blanco. Un PNG con transparencia (salida de removeBackground)
        // se volvería negro al codificar JPEG si no se rellena antes.
        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = baseImgElement.naturalWidth || baseImgElement.width;
        baseCanvas.height = baseImgElement.naturalHeight || baseImgElement.height;
        const baseCtx = baseCanvas.getContext('2d');
        baseCtx.fillStyle = '#FFFFFF';
        baseCtx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);
        baseCtx.drawImage(baseImgElement, 0, 0);

        let finalCanvas = baseCanvas;

        if (options.applyWatermark && options.watermarkSource) {
            console.log("Aplicando watermark...");
            try {
                let watermarkImgElement;
                if (options.watermarkSource instanceof HTMLImageElement) {
                    watermarkImgElement = options.watermarkSource;
                } else if (options.watermarkSource instanceof Blob) {
                    watermarkImgElement = await _blobToImage(options.watermarkSource);
                } else if (typeof options.watermarkSource === 'string') { // Asumir DataURL
                    watermarkImgElement = await _dataURLToImage(options.watermarkSource);
                } else {
                    throw new Error("Fuente de watermark no válida.");
                }

                finalCanvas = _applyWatermarkToCanvas(baseCanvas, watermarkImgElement, {
                    watermarkPosition: options.watermarkPosition,
                    watermarkOpacity: options.watermarkOpacity,
                    watermarkScale: options.watermarkScale,
                    padding: options.watermarkPadding
                });
            } catch (error) {
                console.error("Error al aplicar watermark:", error);
                // Si falla el watermark, se devuelve la imagen base tal cual
                finalCanvas = baseCanvas;
            }
        }

        return _canvasToBlob(finalCanvas, 'image/jpeg', 0.9);
    }

    // Exponer la interfaz pública del módulo
    return {
        combineImages,
        removeBackground,
        processPhoto
    };
})();
