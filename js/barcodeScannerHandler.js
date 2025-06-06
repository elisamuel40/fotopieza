// barcodeScannerHandler.js (Conceptual)

const BarcodeScannerHandler = (() => {
    let inputElement = null;
    let onScanCallback = null;
    let buffer = '';
    let lastCharTime = 0;
    const SCAN_TIMEOUT = 900; // Milisegundos para esperar entre caracteres antes de asumir fin de escaneo

    function init(scannerInputElement, callback) {
        if (!scannerInputElement || typeof callback !== 'function') {
            console.error("BarcodeScannerHandler: Se requiere input y callback.");
            return;
        }
        inputElement = scannerInputElement;
        onScanCallback = callback;

        // inputElement.addEventListener('input', handleInput); // Si se quiere usar el evento input
        inputElement.addEventListener('keypress', handleKeyPress); // Más control, especialmente para Enter
        inputElement.addEventListener('blur', () => {
            // Re-enfocar si pierde el foco, aunque puede ser molesto si el usuario quiere interactuar con otra cosa
            // setTimeout(() => inputElement.focus(), 0);
        });

        // Asegurar que el input tenga foco al inicio o cuando sea apropiado
        // inputElement.focus(); // app.js podría manejar cuándo darle foco
        console.log("BarcodeScannerHandler inicializado.");
    }

    function focus() {
        if (inputElement) {
            inputElement.focus();
        }
    }

    function handleKeyPress(event) {
        // Prevenir que 'Enter' haga submit si el input está en un form (aunque está oculto)
        if (event.key === 'Enter') {
            event.preventDefault();
            if (buffer.length > 0) {
                processScan();
            }
            return;
        }

        // Si el escáner no envía Enter, usamos un timeout
        // (La lógica de timeout es más compleja con keypress, mejor con 'input' o 'keydown')
        // Por ahora, asumimos que Enter es el terminador.
    }

    // Una alternativa usando el evento 'input' y un timeout
    // inputElement.addEventListener('input', (event) => {
    //     const currentTime = Date.now();
    //     if (buffer.length === 0) { // Primer caracter del escaneo
    //         buffer = inputElement.value;
    //     } else { // Caracteres subsecuentes
    //         // El valor del input ya tiene todo, solo necesitamos el timeout
    //     }
    //
    //     if (lastScanTimer) clearTimeout(lastScanTimer);
    //     lastScanTimer = setTimeout(() => {
    //        if (inputElement.value.length > 0) {
    //            buffer = inputElement.value; // Tomar el valor final
    //            processScan();
    //        }
    //     }, SCAN_TIMEOUT);
    // });
    //
    // function processScan() {
    //     if (onScanCallback && buffer.length > 0) {
    //         onScanCallback(buffer);
    //     }
    //     buffer = '';
    //     inputElement.value = ''; // Limpiar el input oculto
    //     if (lastScanTimer) clearTimeout(lastScanTimer);
    // }

    // Versión simplificada asumiendo que el escáner envía "Enter"
    // y el input oculto acumula los caracteres antes del Enter.
    // 'keypress' o 'keydown' en el input oculto es común.
    // O escuchar 'keydown' globalmente.

    // Escucha global de teclado (más robusto si el input pierde foco):
    let scanBuffer = [];
    let scanTimer = null;
    const GLOBAL_SCAN_TIMEOUT = 900; // ms

    document.addEventListener('keydown', (event) => {
        // Ignorar si se está escribiendo en un input visible, textarea, o select
        const activeElement = document.activeElement;
        if (activeElement && (activeElement.tagName === 'INPUT' && activeElement.type !== 'checkbox' && activeElement.type !== 'radio' && activeElement !== inputElement || activeElement.tagName === 'TEXTAREA' || activeElement.tagName === 'SELECT')) {
            if (activeElement !== inputElement) return; // Si es el input oculto, sí procesar
        }

        if (event.key === 'Enter') {
            if (scanBuffer.length > 0) {
                event.preventDefault(); // Evitar cualquier acción por defecto del Enter
                const scannedCode = scanBuffer.join('');
                if (onScanCallback) {
                    onScanCallback(scannedCode);
                }
                scanBuffer = []; // Limpiar buffer
            }
            return;
        }

        // Filtrar teclas de control, solo nos interesan caracteres imprimibles
        if (event.key.length === 1) { // Caracteres alfanuméricos y símbolos
            scanBuffer.push(event.key);
        }

        // Reiniciar el timer con cada tecla
        if (scanTimer) clearTimeout(scanTimer);
        scanTimer = setTimeout(() => {
            if (scanBuffer.length > 0) {
                // Si no llega un "Enter" pero hay algo en el buffer tras un timeout,
                // podría ser un escaneo sin terminador Enter.
                const scannedCode = scanBuffer.join('');
                // Aquí podrías decidir si procesarlo o si siempre esperas Enter.
                // Para HID que simulan teclado, Enter es lo más común.
                // console.log("Timeout de escaneo, buffer:", scannedCode);
                // Si el escáner NO envía Enter, esta parte sería la principal para procesar.
                // if (onScanCallback) {
                //    onScanCallback(scannedCode);
                // }
                scanBuffer = []; // Limpiar buffer
            }
        }, GLOBAL_SCAN_TIMEOUT);
    });


    return {
        init,
        focus // Para que app.js pueda darle foco si es necesario
    };
})();