// utils.js - Funciones de Utilidad General

const Utils = (() => {

    /**
     * Convierte un DataURL a un objeto Blob.
     * @param {string} dataURL - La cadena DataURL.
     * @returns {Promise<Blob>} Promesa que se resuelve con el Blob.
     */
    async function dataURLtoBlob(dataURL) {
        try {
            const response = await fetch(dataURL);
            if (!response.ok) {
                throw new Error(`Error al convertir DataURL a Blob: ${response.statusText}`);
            }
            return await response.blob();
        } catch (error) {
            console.error("Fallo en dataURLtoBlob:", error);
            throw error; // Relanzar para que el llamador lo maneje
        }
    }

    /**
     * Lee un objeto File y lo convierte a una cadena DataURL.
     * @param {File} file - El objeto File a leer.
     * @returns {Promise<string>} Promesa que se resuelve con la DataURL.
     */
    function readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            if (!file || !(file instanceof File)) {
                reject(new Error("Se requiere un objeto File válido."));
                return;
            }
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(file);
        });
    }

    /**
     * Genera un ID único simple (no criptográficamente seguro).
     * Útil para identificadores temporales si es necesario.
     * @param {number} [length=8] - Longitud del ID.
     * @returns {string} Un ID alfanumérico.
     */
    function generateSimpleId(length = 8) {
        return Math.random().toString(36).substring(2, 2 + length).toUpperCase();
    }

    /**
     * Formatea una fecha a una cadena legible (ej. "DD/MM/YYYY HH:MM").
     * @param {Date|number|string} dateInput - El objeto Date, timestamp o cadena de fecha.
     * @param {object} [options] - Opciones de formato de Intl.DateTimeFormat.
     * @returns {string} La fecha formateada o una cadena vacía si la entrada no es válida.
     */
    function formatDate(dateInput, options = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) {
        try {
            const date = new Date(dateInput);
            if (isNaN(date.getTime())) { // Verificar si la fecha es válida
                return '';
            }
            return new Intl.DateTimeFormat(navigator.language || 'es-ES', options).format(date);
        } catch (error) {
            console.error("Error al formatear fecha:", error);
            return String(dateInput); // Devolver la entrada original si falla el formato
        }
    }

    /**
     * Limpia (sanitiza) una cadena HTML para prevenir XSS básico.
     * Reemplaza caracteres especiales HTML con sus entidades.
     * NO es una solución completa de XSS, pero ayuda para mostrar texto.
     * @param {string} str - La cadena a limpiar.
     * @returns {string} La cadena sanitizada.
     */
    function sanitizeHTML(str) {
        if (typeof str !== 'string') return '';
        const temp = document.createElement('div');
        temp.textContent = str;
        return temp.innerHTML;
        // Alternativa más simple para caracteres básicos:
        // return str.replace(/[&<>"']/g, function (match) {
        //     return {
        //         '&': '&amp;',
        //         '<': '&lt;',
        //         '>': '&gt;',
        //         '"': '&quot;',
        //         "'": '&#39;' // o &apos;
        //     }[match];
        // });
    }

    /**
     * Realiza un "debounce" de una función.
     * La función solo se ejecutará después de que haya pasado un cierto tiempo sin ser llamada.
     * @param {Function} func - La función a "debouncear".
     * @param {number} delay - El tiempo de espera en milisegundos.
     * @returns {Function} La nueva función "debounceada".
     */
    function debounce(func, delay) {
        let timeoutId;
        return function(...args) {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                func.apply(this, args);
            }, delay);
        };
    }

    /**
     * Realiza un "throttle" de una función.
     * La función solo se ejecutará como máximo una vez dentro de un período de tiempo especificado.
     * @param {Function} func - La función a "throttlear".
     * @param {number} limit - El período de tiempo en milisegundos.
     * @returns {Function} La nueva función "throttleada".
     */
    function throttle(func, limit) {
        let inThrottle;
        let lastFunc;
        let lastRan;
        return function(...args) {
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                lastRan = Date.now();
                inThrottle = true;
                setTimeout(() => {
                    inThrottle = false;
                    if (lastFunc) {
                        func.apply(context, lastFunc.args);
                        lastRan = Date.now();
                        inThrottle = true; // Reiniciar para el siguiente ciclo
                        lastFunc = null; // Limpiar
                         // Recursivamente llamar a setTimeout para el siguiente throttle
                        // Esto asegura que la última llamada se ejecute después del límite
                        // Pero la lógica de throttle puede variar, esta es una implementación.
                    }
                }, limit - (Date.now() - lastRan)); // Ajustar el tiempo para el siguiente throttle
            } else {
                lastFunc = { args };
            }
        };
    }
    
    /**
     * Convierte un Blob a una DataURL (similar a readFileAsDataURL pero para Blobs ya existentes).
     * @param {Blob} blob - El Blob a convertir.
     * @returns {Promise<string>} Promesa que se resuelve con la DataURL.
     */
    function blobToDataURL(blob) {
        return new Promise((resolve, reject) => {
            if (!(blob instanceof Blob)) {
                reject(new Error("Se requiere un objeto Blob válido."));
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => { // Usar onloadend para asegurar que esté completo
                resolve(reader.result);
            };
            reader.onerror = (error) => {
                reject(error);
            };
            reader.readAsDataURL(blob);
        });
    }

    // --- Utilidades para exportar datos en un ZIP sencillo (sin compresión) ---
    const _crcTable = (() => {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c >>> 0;
        }
        return table;
    })();

    function _crc32(uint8Array) {
        let crc = 0 ^ (-1);
        for (let i = 0; i < uint8Array.length; i++) {
            crc = (crc >>> 8) ^ _crcTable[(crc ^ uint8Array[i]) & 0xFF];
        }
        return (crc ^ (-1)) >>> 0;
    }

    function _concatUint8(arrays) {
        let total = 0;
        arrays.forEach(a => total += a.length);
        const out = new Uint8Array(total);
        let offset = 0;
        arrays.forEach(a => { out.set(a, offset); offset += a.length; });
        return out;
    }

    async function createZip(files) {
        const encoder = new TextEncoder();
        const fileParts = [];
        const centralParts = [];
        let offset = 0;

        for (const file of files) {
            const data = new Uint8Array(await file.blob.arrayBuffer());
            const nameBytes = encoder.encode(file.name);
            const crc = _crc32(data);
            const local = new Uint8Array(30 + nameBytes.length);
            const dv = new DataView(local.buffer);
            dv.setUint32(0, 0x04034b50, true);
            dv.setUint16(4, 20, true);
            dv.setUint16(6, 0, true);
            dv.setUint16(8, 0, true); // sin compresión
            dv.setUint16(10, 0, true);
            dv.setUint16(12, 0, true);
            dv.setUint32(14, crc, true);
            dv.setUint32(18, data.length, true);
            dv.setUint32(22, data.length, true);
            dv.setUint16(26, nameBytes.length, true);
            dv.setUint16(28, 0, true);
            local.set(nameBytes, 30);
            fileParts.push(local, data);

            const central = new Uint8Array(46 + nameBytes.length);
            const cdv = new DataView(central.buffer);
            cdv.setUint32(0, 0x02014b50, true);
            cdv.setUint16(4, 20, true);
            cdv.setUint16(6, 20, true);
            cdv.setUint16(8, 0, true);
            cdv.setUint16(10, 0, true);
            cdv.setUint16(12, 0, true);
            cdv.setUint16(14, 0, true);
            cdv.setUint32(16, crc, true);
            cdv.setUint32(20, data.length, true);
            cdv.setUint32(24, data.length, true);
            cdv.setUint16(28, nameBytes.length, true);
            cdv.setUint16(30, 0, true);
            cdv.setUint16(32, 0, true);
            cdv.setUint16(34, 0, true);
            cdv.setUint16(36, 0, true);
            cdv.setUint32(38, 0, true);
            cdv.setUint32(42, offset, true);
            central.set(nameBytes, 46);
            centralParts.push(central);

            offset += local.length + data.length;
        }

        const centralDir = _concatUint8(centralParts);
        const end = new Uint8Array(22);
        const edv = new DataView(end.buffer);
        edv.setUint32(0, 0x06054b50, true);
        edv.setUint16(4, 0, true);
        edv.setUint16(6, 0, true);
        edv.setUint16(8, files.length, true);
        edv.setUint16(10, files.length, true);
        edv.setUint32(12, centralDir.length, true);
        edv.setUint32(16, offset, true);
        edv.setUint16(20, 0, true);

        const zipData = _concatUint8([...fileParts, centralDir, end]);
        return new Blob([zipData], { type: 'application/zip' });
    }


    // Exponer las funciones
    return {
        dataURLtoBlob,
        readFileAsDataURL,
        generateSimpleId,
        formatDate,
        sanitizeHTML,
        debounce,
        throttle,
        blobToDataURL,
        createZip
    };
})();