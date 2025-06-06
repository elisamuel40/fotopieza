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


    // Exponer las funciones
    return {
        dataURLtoBlob,
        readFileAsDataURL,
        generateSimpleId,
        formatDate,
        sanitizeHTML,
        debounce,
        throttle,
        blobToDataURL
    };
})();