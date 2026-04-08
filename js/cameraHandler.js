// cameraHandler.js - Módulo para manejar la cámara del dispositivo

const CameraHandler = (() => {
    let videoElement = null;
    // photoPreviewImgElement y photoCanvasElement no son estrictamente necesarios aquí
    // si app.js maneja dónde dibujar/mostrar, pero canvas sí para la captura.
    let photoCanvasElement = null; // Canvas para dibujar el frame
    let mediaStream = null;
    let onPhotoTakenCallback = null; // Función a llamar cuando se toma una foto

    // 4:3 es el formato deseado, así que pedimos una resolución acorde
    const defaultConstraints = {
        video: {
            facingMode: "environment", // Priorizar cámara trasera
            width: { ideal: 1280 },    // 1280x960 mantiene 4:3
            height: { ideal: 960 },
            aspectRatio: { ideal: 4 / 3 }
        },
        audio: false
    };

    /**
     * Inicializa el CameraHandler con los elementos DOM necesarios y un callback.
     * @param {HTMLVideoElement} videoEl - El elemento <video> donde se mostrará el stream.
     * @param {HTMLCanvasElement} canvasEl - El elemento <canvas> para capturar el frame.
     * @param {Function} photoCallback - Función a llamar después de capturar una foto. Recibe la imagen como DataURL.
     */
    function init(videoEl, canvasEl, photoCallback) {
        if (!videoEl || !canvasEl || typeof photoCallback !== 'function') {
            console.error("CameraHandler: Se requieren elemento de video, canvas y un callback para inicializar.");
            // UIHandler.showError(...) // Errores de UI deben ser manejados por app.js
            return false;
        }
        videoElement = videoEl;
        photoCanvasElement = canvasEl;
        onPhotoTakenCallback = photoCallback;
        console.log("CameraHandler inicializado.");
        return true;
    }

    /**
     * Solicita acceso a la cámara y muestra el stream en el elemento de video.
     * @param {object} constraints - Opcional. Objeto de MediaStreamConstraints.
     * @returns {Promise<void>} Promesa que se resuelve cuando la cámara está lista y reproduciendo.
     */
    async function startCamera(constraints = defaultConstraints) {
        if (mediaStream) { // Si ya hay un stream, detenerlo primero para evitar problemas
            stopCamera();
        }

        console.log("Solicitando acceso a la cámara con restricciones:", constraints);
        try {
            mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
            videoElement.srcObject = mediaStream;

            await videoElement.play();

            // Intentar aplicar zoom mínimo para campo de visión más amplio
            const videoTrack = mediaStream.getVideoTracks()[0];
            if (videoTrack) {
                const capabilities = videoTrack.getCapabilities();
                if (capabilities.zoom) {
                    await videoTrack.applyConstraints({ advanced: [{ zoom: capabilities.zoom.min }] });
                    console.log(`CameraHandler: zoom aplicado al mínimo (${capabilities.zoom.min})`);
                }
            }

            // Ajustar tamaño del canvas usando las dimensiones reales del video
            photoCanvasElement.width = videoElement.videoWidth;
            photoCanvasElement.height = videoElement.videoHeight;
        } catch (error) {
            handleCameraError(error);
            throw error; // Relanzar para que app.js pueda manejar la UI
        }
    }

    /**
     * Maneja errores comunes al intentar acceder a la cámara.
     * @param {Error} error - El objeto de error.
     */
    function handleCameraError(error) {
        console.error("Error al acceder a la cámara:", error.name, error.message);
        let userMessage = "Error desconocido al acceder a la cámara.";
        if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
            userMessage = "No se encontró una cámara compatible en el dispositivo.";
        } else if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
            userMessage = "Permiso para acceder a la cámara denegado. Por favor, habilite el acceso en la configuración de su navegador/dispositivo.";
        } else if (error.name === "OverconstrainedError" || error.name === "ConstraintNotSatisfiedError") {
            userMessage = "Las restricciones de la cámara (resolución, etc.) no pudieron ser satisfechas por el dispositivo.";
             // Podríamos intentar un fallback aquí, pero es mejor que app.js lo gestione si es necesario
        } else if (error.name === "NotReadableError" || error.name === "TrackStartError") {
            userMessage = "La cámara está siendo utilizada por otra aplicación o hubo un error de hardware.";
        }
        // Nota: El mensaje al usuario final debería ser mostrado por app.js a través de UIHandler
        // Aquí solo registramos y preparamos un mensaje genérico.
        console.error("Mensaje para usuario (potencial):", userMessage);
    }

    /**
     * Captura el frame actual del video, lo dibuja en el canvas y llama al callback.
     * @returns {string | null} La imagen como DataURL (image/jpeg) o null si falla.
     */
    function takePhoto() {
        if (!mediaStream || !videoElement.srcObject || videoElement.paused || videoElement.ended) {
            console.error("Cámara no iniciada, stream no disponible o video no reproduciéndose.");
            // UIHandler.showError("Cámara no lista. Intente de nuevo."); // Esto debería estar en app.js
            return null;
        }

        const videoWidth = videoElement.videoWidth;
        const videoHeight = videoElement.videoHeight;

        if (videoWidth === 0 || videoHeight === 0) {
            console.error("Dimensiones del video no disponibles (0x0). ¿Está el stream activo y visible?");
            return null;
        }

        // Calcular área 4:3 centrada
        let targetWidth = videoWidth;
        let targetHeight = Math.round(videoWidth * 3 / 4);
        if (targetHeight > videoHeight) {
            targetHeight = videoHeight;
            targetWidth = Math.round(videoHeight * 4 / 3);
        }

        photoCanvasElement.width = targetWidth;
        photoCanvasElement.height = targetHeight;

        const offsetX = Math.floor((videoWidth - targetWidth) / 2);
        const offsetY = Math.floor((videoHeight - targetHeight) / 2);

        const context = photoCanvasElement.getContext('2d');
        if (!context) {
            console.error("No se pudo obtener el contexto 2D del canvas.");
            return null;
        }

        // Dibujar el frame recortado al canvas para obtener 4:3
        context.drawImage(
            videoElement,
            offsetX,
            offsetY,
            targetWidth,
            targetHeight,
            0,
            0,
            targetWidth,
            targetHeight
        );

        // Obtener la imagen como DataURL (JPEG es bueno para fotos, calidad ajustable)
        const imageDataUrl = photoCanvasElement.toDataURL('image/jpeg', 0.90); // Calidad 0.90

        if (onPhotoTakenCallback) {
            onPhotoTakenCallback(imageDataUrl); // Notificar a app.js
        } else {
            console.warn("CameraHandler: onPhotoTakenCallback no está definido. La foto fue tomada pero no enviada.");
        }
        return imageDataUrl; // Devolverla también por si app.js quiere usar el retorno directo
    }

    /**
     * Detiene todas las pistas del stream de la cámara y libera recursos.
     */
    function stopCamera() {
        if (mediaStream) {
            mediaStream.getTracks().forEach(track => {
                track.stop();
            });
            console.log("Stream de cámara detenido.");
        }
        if (videoElement) {
            videoElement.srcObject = null; // Quitar el stream del elemento video
            videoElement.pause(); // Asegurarse que esté pausado
            videoElement.load(); // Esto puede ayudar a resetear el estado del elemento video
        }
        mediaStream = null; // Limpiar la referencia al stream
    }

    /**
     * Verifica si la cámara está actualmente transmitiendo.
     * @returns {boolean} True si hay un stream activo, false de lo contrario.
     */
    function isStreaming() {
        return !!(mediaStream && mediaStream.active && videoElement && videoElement.srcObject);
    }

    // Exponer la interfaz pública del módulo
    return {
        init,
        startCamera,
        takePhoto,
        stopCamera,
        isStreaming
    };
})();