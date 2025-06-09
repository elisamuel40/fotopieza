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


    /**
     * Elimina el fondo de una imagen usando la API de Photoroom.
     * @param {Blob} imageBlob - El Blob de la imagen a procesar.
     * @param {string} apiKey - La API key de Photoroom.
     * @returns {Promise<Blob|null>} Un Blob con la imagen sin fondo (PNG), o null si falla.
     */
    async function _removeBackgroundViaAPI(imageBlob, apiKey) {
        if (!apiKey) {
            console.warn("Photoroom API key no proporcionada. Omitiendo remoción de fondo.");
            return null;
        }

        const formData = new FormData();
        formData.append('image_file', imageBlob);
        // formData.append('format', 'png'); // La API por defecto devuelve PNG si hay transparencia

        try {
            const response = await fetch('https://sdk.photoroom.com/v1/segment', {
                method: 'POST',
                headers: {
                    'X-API-Key': apiKey,
                },
                body: formData,
            });

            if (response.ok) {
                const resultBlob = await response.blob();
                console.log("Fondo removido exitosamente por Photoroom. Tipo de Blob resultante:", resultBlob.type);
                return resultBlob; // Suele ser image/png si hay transparencia
            } else {
                const errorData = await response.json().catch(() => ({ message: response.statusText }));
                console.error(`Error de la API de Photoroom (${response.status}):`, errorData.message || errorData.detail || errorData);
                return null;
            }
        } catch (error) {
            console.error("Error de red o conexión al llamar a la API de Photoroom:", error);
            return null;
        }
    }

    /**
     * Aplica un watermark a una imagen.
     * @param {HTMLImageElement} baseImageElement - La imagen base ya cargada en un <img>.
     * @param {HTMLImageElement} watermarkImageElement - El logo watermark ya cargado en un <img>.
     * @param {object} [options] - Opciones para el watermark.
     * @param {string} [options.watermarkPosition='center'] - Posición ('center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'tile').
     * @param {number} [options.watermarkOpacity=0.4] - Opacidad del watermark (0.0 a 1.0).
     * @param {number} [options.watermarkScale=0.15] - Escala del watermark relativa al ancho de la imagen base (si no es 'tile').
     * @param {number} [options.padding=0.02] - Padding para posiciones en esquinas.
     * @returns {HTMLCanvasElement} El canvas con el watermark aplicado.
     */
    function _applyWatermarkToCanvas(baseImageElement, watermarkImageElement, options = {}) {
        const {
            watermarkPosition = 'center',
            watermarkOpacity = 0.4,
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
     * Procesa una foto aplicando opcionalmente remoción de fondo y/o watermark.
     * @param {Blob} photoBlob - El Blob de la imagen original o combinada.
     * @param {object} options - Opciones de procesamiento.
     * @param {boolean} [options.removeBackground=false] - Si se debe remover el fondo.
     * @param {string} [options.photoroomApiKey] - API Key para Photoroom (necesaria si removeBackground es true).
     * @param {boolean} [options.applyWatermark=false] - Si se debe aplicar watermark.
     * @param {Blob | HTMLImageElement | string} [options.watermarkSource] - Fuente del watermark (Blob, <img> ya cargado o DataURL).
     * @param {string} [options.watermarkPosition='center'] - Posición del watermark.
     * @param {number} [options.watermarkOpacity=0.4] - Opacidad del watermark.
     * @param {number} [options.watermarkScale=0.15] - Escala del watermark.
     * @returns {Promise<Blob>} El Blob de la imagen procesada (JPEG).
     */
    async function processPhoto(photoBlob, options = {}) {
        let currentImageBlob = photoBlob;

        // 1. Remover fondo si está activado
        if (options.removeBackground && options.photoroomApiKey) {
            console.log("Intentando remover fondo...");
            try {
                const backgroundRemovedBlob = await _removeBackgroundViaAPI(currentImageBlob, options.photoroomApiKey);
                if (backgroundRemovedBlob) {
                    currentImageBlob = backgroundRemovedBlob; // Puede ser PNG con transparencia
                    console.log("Fondo removido. Nuevo tipo de blob:", currentImageBlob.type);
                } else {
                    console.warn("No se pudo remover el fondo, se continuará con la imagen original para el watermark.");
                }
            } catch (error) {
                console.error("Error durante la remoción de fondo:", error);
                // Continuar con currentImageBlob original
            }
        }

        // Cargar la imagen actual (con o sin fondo) para aplicar watermark o convertir a JPEG final
        const baseImgElement = await _blobToImage(currentImageBlob);
        let finalCanvas;

        // 2. Aplicar watermark si está activado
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

                finalCanvas = _applyWatermarkToCanvas(baseImgElement, watermarkImgElement, {
                    watermarkPosition: options.watermarkPosition,
                    watermarkOpacity: options.watermarkOpacity,
                    watermarkScale: options.watermarkScale,
                    padding: options.watermarkPadding // Renombrar padding de options
                });
            } catch (error) {
                console.error("Error al aplicar watermark:", error);
                // Si falla el watermark, usamos la imagen tal como estaba antes del intento de watermark
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = baseImgElement.naturalWidth || baseImgElement.width;
                tempCanvas.height = baseImgElement.naturalHeight || baseImgElement.height;
                const tempCtx = tempCanvas.getContext('2d');
                tempCtx.drawImage(baseImgElement, 0, 0); // Dibujar la imagen base (con o sin fondo)
                finalCanvas = tempCanvas;
            }
        } else {
            // Si no hay watermark, solo necesitamos el canvas con la imagen (con o sin fondo)
            // para convertir a JPEG final.
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = baseImgElement.naturalWidth || baseImgElement.width;
            tempCanvas.height = baseImgElement.naturalHeight || baseImgElement.height;
            const tempCtx = tempCanvas.getContext('2d');
            // Importante: Si currentImageBlob era PNG con transparencia (de Photoroom)
            // y queremos un JPEG con fondo blanco, hay que rellenar el fondo.
            if (currentImageBlob.type === 'image/png') {
                 tempCtx.fillStyle = '#FFFFFF'; // Fondo blanco
                 tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
            }
            tempCtx.drawImage(baseImgElement, 0, 0);
            finalCanvas = tempCanvas;
        }

        // 3. Devolver Blob final como JPEG
        return _canvasToBlob(finalCanvas, 'image/jpeg', 0.9);
    }

    // Exponer la interfaz pública del módulo
    return {
        combineImages,
        processPhoto
        // Las funciones con _ son "privadas" y no se exponen, pero podrían si fueran útiles externamente.
    };
})();