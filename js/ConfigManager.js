// configManager.js - Módulo para gestionar la configuración persistente de la aplicación

const ConfigManager = (() => {
    const CONFIG_KEY = 'autopartesPwaAppConfig';

    const DEFAULT_CONFIG = {
        csvLoaded: false, // Para saber si ya se cargó un CSV alguna vez
        cloudService: 'none', // 'none', 'gdrive', 'dropbox', 'ftp', 'erp'
        cloudApiKey: '', // Para Google Drive o Dropbox accessToken, Photoroom API Key
        erpBaseUrl: '', // Base URL del tenant ERP, ej. https://cliente1.eliterp.com
        erpApiKey: '', // Bearer token del tenant
        ftpConfig: {
            host: '',
            user: '',
            pass: '', // Considerar no guardar passwords directamente o usar mecanismos más seguros
            path: 'uploads/',
            backendUrl: '/api/upload-ftp.php' // URL del script backend para FTP
        },
        enableBackgroundRemoval: false,
        bgRemovalProvider: 'myhandy', // 'myhandy' (proxy /api/bg/remove) o 'photoroom'
        myhandyApiKey: '', // Opcional: si está vacío, nginx usa la key configurada en el servidor
        photoroomApiKey: '', // Obligatoria si bgRemovalProvider es 'photoroom'
        enableWatermark: false,
        watermarkPosition: 'center', // 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'tile'
        watermarkOpacity: 0.4, // 0.0 a 1.0
        watermarkScale: 0.15, // 0.01 a 1.0 (escala relativa al ancho de la imagen base)
        watermarkDataUrl: null, // DataURL del logo para el watermark
        takeTwoPhotos: false, // Configuración para tomar una o dos fotos
        thumbnailPosition: 'top-right' // Para la segunda foto si takeTwoPhotos es true
        // ... otras configuraciones futuras pueden ir aquí
    };

    /**
     * Carga la configuración desde localStorage.
     * Si no existe, guarda y devuelve la configuración por defecto.
     * @returns {object} El objeto de configuración.
     */
    function loadSettings() {
        try {
            const storedConfig = localStorage.getItem(CONFIG_KEY);
            if (storedConfig) {
                // Fusionar con defaults para asegurar que todas las claves existan si se añaden nuevas
                const parsedConfig = JSON.parse(storedConfig);
                return { ...DEFAULT_CONFIG, ...parsedConfig };
            } else {
                // Guardar la configuración por defecto si no hay nada almacenado
                localStorage.setItem(CONFIG_KEY, JSON.stringify(DEFAULT_CONFIG));
                return { ...DEFAULT_CONFIG }; // Devuelve una copia
            }
        } catch (error) {
            console.error("Error al cargar configuración desde localStorage:", error);
            // En caso de error (ej. JSON corrupto), retornar defaults y intentar guardarlos
            try {
                localStorage.setItem(CONFIG_KEY, JSON.stringify(DEFAULT_CONFIG));
            } catch (saveError) {
                console.error("Error al intentar guardar configuración por defecto tras fallo de carga:", saveError);
            }
            return { ...DEFAULT_CONFIG }; // Devuelve una copia
        }
    }

    /**
     * Guarda el objeto de configuración completo en localStorage.
     * @param {object} configToSave - El objeto de configuración completo a guardar.
     * @returns {boolean} True si se guardó correctamente, false de lo contrario.
     */
    function saveSettings(configToSave) {
        if (typeof configToSave !== 'object' || configToSave === null) {
            console.error("saveSettings: Se esperaba un objeto de configuración.");
            return false;
        }
        try {
            localStorage.setItem(CONFIG_KEY, JSON.stringify(configToSave));
            console.log("Configuración guardada:", configToSave);
            return true;
        } catch (error) {
            console.error("Error al guardar configuración en localStorage:", error);
            // Podría ser por localStorage lleno, aunque es raro para JSON pequeños.
            return false;
        }
    }

    /**
     * Actualiza parcialmente la configuración.
     * Carga la configuración actual, fusiona los cambios y guarda.
     * @param {object} partialConfig - Un objeto con las claves y valores a actualizar.
     * @returns {object|null} El nuevo objeto de configuración completo o null si falla.
     */
    function updateSettings(partialConfig) {
        if (typeof partialConfig !== 'object' || partialConfig === null) {
            console.error("updateSettings: Se esperaba un objeto con la configuración parcial.");
            return null;
        }

        try {
            const currentConfig = loadSettings(); // Carga la configuración actual o los defaults
            const newConfig = { ...currentConfig, ...partialConfig };
            if (saveSettings(newConfig)) {
                return newConfig;
            }
            return null; // Falló el guardado
        } catch (error) {
            // Este catch es más por si loadSettings o la fusión fallan, aunque es poco probable
            console.error("Error al actualizar configuración:", error);
            return null;
        }
    }

    /**
     * Restablece la configuración a los valores por defecto.
     * @returns {object} La configuración por defecto.
     */
    function resetSettings() {
        try {
            localStorage.setItem(CONFIG_KEY, JSON.stringify(DEFAULT_CONFIG));
            console.log("Configuración restablecida a valores por defecto.");
            return { ...DEFAULT_CONFIG }; // Devuelve una copia de los defaults
        } catch (error) {
            console.error("Error al restablecer configuración en localStorage:", error);
            // Incluso si falla el guardado, se devuelve la estructura por defecto para que la app continúe
            return { ...DEFAULT_CONFIG };
        }
    }

    /**
     * Elimina toda la configuración de la aplicación de localStorage.
     * Útil para una limpieza completa, aunque resetSettings es generalmente preferido.
     */
    function clearAllSettings() {
        try {
            localStorage.removeItem(CONFIG_KEY);
            console.log("Toda la configuración ha sido eliminada de localStorage.");
        } catch (error) {
            console.error("Error al eliminar la configuración de localStorage:", error);
        }
    }

    // Exponer la interfaz pública del módulo
    return {
        // Renombrar para coincidir con la solicitud original del usuario:
        getConfig: loadSettings,      // Antes loadSettings
        setConfig: saveSettings,      // Antes saveSettings
        updateConfig: updateSettings, // Antes updateSettings
        resetConfig: resetSettings,   // Antes resetSettings
        // Mantener también las funciones con nombres más descriptivos si se prefiere
        loadSettings,
        saveSettings,
        updateSettings,
        resetSettings,
        clearAllSettings
    };
})();