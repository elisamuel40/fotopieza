// cameraHandler.js - Módulo para manejar la cámara del dispositivo

const CameraHandler = (() => {
    let videoElement = null;
    // photoPreviewImgElement y photoCanvasElement no son estrictamente necesarios aquí
    // si app.js maneja dónde dibujar/mostrar, pero canvas sí para la captura.
    let photoCanvasElement = null; // Canvas para dibujar el frame
    let mediaStream = null;
    let onPhotoTakenCallback = null; // Función a llamar cuando se toma una foto

    const defaultConstraints = {
        video: {
            facingMode: "environment", // Priorizar cámara trasera
            width: { ideal: 1280 },    // Intentar una resolución común
            height: { ideal: 720 },
            // Evitar aspect ratios muy extraños si no se puede 1280x720
            // aspectRatio: { ideal: 16/9 }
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
            // Esperar a que los metadatos se carguen para obtener dimensiones correctas
            await new Promise((resolve) => {
                videoElement.onloadedmetadata = () => {
                    videoElement.play().then(resolve).catch(e => {
                        console.error("Error al reproducir video (onloadedmetadata):", e);
                        // No rechazar aquí, podría ser un hipo, el siguiente onplaying lo capturará
                        resolve(); // O dejarlo para el onplaying
                    });
                };
            });
            
            // Adicionalmente, asegurarse que esté reproduciendo.
            // video.play() devuelve una promesa que se resuelve cuando la reproducción comienza.
            return new Promise((resolve, reject) => {
                videoElement.onplaying = () => {
                    console.log("Stream de cámara reproduciéndose.");
                    // Ajustar el tamaño del canvas a las dimensiones reales del video
                    photoCanvasElement.width = videoElement.videoWidth;
                    photoCanvasElement.height = videoElement.videoHeight;
                    resolve();
                };
                // Si play() falla inmediatamente y no dispara onloadedmetadata o onplaying
                videoElement.play().catch(error => {
                    console.error("Error directo al llamar a videoElement.play():", error);
                    handleCameraError(error);
                    reject(error);
                });
            });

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

        // Asegurarse que el canvas tenga el tamaño correcto
        photoCanvasElement.width = videoWidth;
        photoCanvasElement.height = videoHeight;

        const context = photoCanvasElement.getContext('2d');
        if (!context) {
            console.error("No se pudo obtener el contexto 2D del canvas.");
            return null;
        }

        // Dibujar el frame actual del video en el canvas
        context.drawImage(videoElement, 0, 0, videoWidth, videoHeight);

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