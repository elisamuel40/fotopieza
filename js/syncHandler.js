// syncHandler.js - Módulo para sincronizar fotos con servicios en la nube

const SyncHandler = (() => {
    let syncMethod = 'none'; // 'none', 'gdrive', 'dropbox', 'ftp'
    let credentials = {};
    let isSyncing = false;
    let syncIntervalId = null;
    let uiUpdateCallback = null; // Para notificar a app.js sobre el estado de la sincronización

    const DEFAULT_SYNC_INTERVAL = 5 * 60 * 1000; // 5 minutos por defecto

    /**
     * Inicializa el SyncHandler.
     * @param {object} initialConfig - Configuración inicial de app.js (puede incluir syncMethod, credentials).
     * @param {Function} [updateCallback] - Función para actualizar la UI con el estado de la sincronización.
     */
    function init(initialConfig = {}, updateCallback) {
        if (initialConfig.cloudService && initialConfig.cloudService !== 'none') {
            setSyncMethod(initialConfig.cloudService, {
                gdrive: { accessToken: initialConfig.cloudApiKey },
                dropbox: { accessToken: initialConfig.cloudApiKey },
                ftp: {
                    host: initialConfig.ftpConfig?.host,
                    user: initialConfig.ftpConfig?.user,
                    password: initialConfig.ftpConfig?.pass, // CUIDADO: manejar con seguridad
                    path: initialConfig.ftpConfig?.path || 'uploads/', // Directorio remoto por defecto
                    backendUrl: initialConfig.ftpConfig?.backendUrl || '/api/upload-ftp.php' // URL del script backend
                },
                erp: {
                    baseUrl: (initialConfig.erpBaseUrl || '').replace(/\/+$/, ''),
                    apiKey: initialConfig.erpApiKey || ''
                }
            }[initialConfig.cloudService] || {});
        }
        if (typeof updateCallback === 'function') {
            uiUpdateCallback = updateCallback;
        }
        console.log("SyncHandler inicializado.");
        // Considerar iniciar autoSync si hay conexión aquí o en app.js
    }

    /**
     * Actualiza la configuración del SyncHandler si cambia en la app.
     * @param {object} newConfig - La nueva configuración de app.js.
     */
    function updateConfig(newConfig) {
         if (newConfig.cloudService && newConfig.cloudService !== 'none') {
            setSyncMethod(newConfig.cloudService, {
                gdrive: { accessToken: newConfig.cloudApiKey },
                dropbox: { accessToken: newConfig.cloudApiKey },
                ftp: {
                    host: newConfig.ftpConfig?.host,
                    user: newConfig.ftpConfig?.user,
                    password: newConfig.ftpConfig?.pass,
                    path: newConfig.ftpConfig?.path || 'uploads/',
                    backendUrl: newConfig.ftpConfig?.backendUrl || '/api/upload-ftp.php'
                },
                erp: {
                    baseUrl: (newConfig.erpBaseUrl || '').replace(/\/+$/, ''),
                    apiKey: newConfig.erpApiKey || ''
                }
            }[newConfig.cloudService] || {});
        } else {
            setSyncMethod('none', {});
        }
        console.log("Configuración de SyncHandler actualizada:", syncMethod);
    }


    /**
     * Establece el método de sincronización y las credenciales.
     * @param {string} method - 'none', 'gdrive', 'dropbox', 'ftp'.
     * @param {object} creds - Credenciales específicas del método.
     */
    function setSyncMethod(method, creds = {}) {
        syncMethod = method;
        credentials = creds;
        console.log(`Método de sincronización establecido a: ${method}`);
        if (method === 'none' && syncIntervalId) {
            stopAutoSync();
        }
    }

    /**
     * Intenta subir una foto pendiente.
     * @param {object} photoRecord - El registro de la foto desde StorageHandler.
     * @returns {Promise<boolean>} True si la subida y el marcado son exitosos, false de lo contrario.
     */
    async function _uploadSinglePhoto(photoRecord) {
        const { sku, photoBlob, description } = photoRecord; // description podría usarse en metadatos
        const filename = `${sku}.jpg`; // Asumiendo que siempre es jpg después del PhotoEditor

        if (!photoBlob || photoBlob.size === 0) {
            console.warn(`SKU ${sku}: El Blob está vacío o no es válido. Marcando como no sincronizable o error.`);
            // Podríamos tener una forma de marcarlo como "error de sincronización" para no reintentar indefinidamente
            // Por ahora, lo dejamos como no sincronizado.
            return false;
        }

        _notifyUI(`Sincronizando ${filename}...`);

        try {
            let success = false;
            switch (syncMethod) {
                case 'gdrive':
                    if (!credentials.accessToken) throw new Error("Falta accessToken de Google Drive.");
                    success = await uploadToGoogleDrive(photoBlob, filename, credentials.accessToken);
                    break;
                case 'dropbox':
                    if (!credentials.accessToken) throw new Error("Falta accessToken de Dropbox.");
                    success = await uploadToDropbox(photoBlob, filename, credentials.accessToken);
                    break;
                case 'ftp':
                    if (!credentials.backendUrl) throw new Error("Falta URL del backend para FTP.");
                    success = await uploadToFTP(photoBlob, filename, credentials);
                    break;
                case 'erp':
                    if (!credentials.baseUrl || !credentials.apiKey) {
                        throw new Error("Falta URL del ERP o API key.");
                    }
                    success = await uploadToERP(photoBlob, sku, credentials);
                    break;
                default:
                    console.warn("Método de sincronización no válido o no configurado.");
                    return false; // No se puede sincronizar
            }

            if (success) {
                await StorageHandler.markAsSynced(sku);
                _logSyncEvent('success', sku, `${filename} sincronizado via ${syncMethod}`);
                _notifyUI(`${filename} sincronizado y marcado.`);
                console.log(`${filename} subido y marcado como sincronizado.`);

                // Opcional: Borrar foto local después de sincronizar
                // if (appConfig.deleteAfterSync) { // Suponiendo una config global
                //     await StorageHandler.deletePhotoRecord(sku);
                //     console.log(`${filename} borrado localmente después de sincronizar.`);
                // }
                return true;
            } else {
                _notifyUI(`Fallo al sincronizar ${filename}. Se reintentará.`);
                _logSyncEvent('error', sku, `Fallo al sincronizar ${filename} via ${syncMethod}`);
                console.error(`Fallo al subir ${filename} al servicio: ${syncMethod}.`);
                return false;
            }
        } catch (error) {
            _notifyUI(`Error sincronizando ${filename}: ${error.message}.`);
            _logSyncEvent('error', sku, `Error sincronizando ${filename}: ${error.message}`);
            console.error(`Error durante la subida de ${filename} (${syncMethod}):`, error);
            return false;
        }
    }


    /**
     * Inicia la sincronización de todas las fotos pendientes.
     * @returns {Promise<object>} Un resumen de la operación.
     */
    async function syncPendingPhotos() {
        if (isSyncing) {
            _notifyUI("Sincronización ya en progreso.");
            console.log("syncPendingPhotos: Ya hay una sincronización en curso.");
            return { total: 0, success: 0, failed: 0, message: "Sincronización ya en progreso." };
        }
        if (syncMethod === 'none' || !navigator.onLine) {
            _notifyUI(navigator.onLine ? "Servicio de sincronización no configurado." : "Offline. No se puede sincronizar.");
            console.log("syncPendingPhotos: No configurado o offline.");
            return { total: 0, success: 0, failed: 0, message: navigator.onLine ? "Servicio no configurado." : "Offline." };
        }

        isSyncing = true;
        _notifyUI("Iniciando sincronización de pendientes...");
        _logSyncEvent('info', null, `Sincronizacion iniciada: ${syncMethod}`);

        const pendingPhotos = await StorageHandler.getPendingPhotos();
        if (pendingPhotos.length === 0) {
            isSyncing = false;
            _notifyUI("No hay fotos pendientes para sincronizar.");
            console.log("syncPendingPhotos: No hay fotos pendientes.");
            return { total: 0, success: 0, failed: 0, message: "No hay fotos pendientes." };
        }

        _notifyUI(`Sincronizando ${pendingPhotos.length} foto(s) pendiente(s)...`);
        console.log(`Intentando sincronizar ${pendingPhotos.length} fotos.`);

        let successCount = 0;
        let failedCount = 0;

        // Procesar una por una para no sobrecargar y facilitar el manejo de errores individuales
        for (const photoRecord of pendingPhotos) {
            if (!navigator.onLine) { // Verificar conexión antes de cada subida
                _notifyUI("Se perdió la conexión. Sincronización pausada.");
                console.log("Conexión perdida durante la sincronización.");
                failedCount = pendingPhotos.length - successCount; // Las restantes fallaron por offline
                break;
            }
            const uploaded = await _uploadSinglePhoto(photoRecord);
            if (uploaded) {
                successCount++;
            } else {
                failedCount++;
            }
        }

        isSyncing = false;
        const summary = {
            total: pendingPhotos.length,
            success: successCount,
            failed: failedCount,
            message: `Sincronización completada. Éxito: ${successCount}, Fallos: ${failedCount}`
        };
        _notifyUI(summary.message);
        _logSyncEvent('info', null, summary.message);
        console.log("Resumen de sincronización:", summary);
        return summary;
    }

    /**
     * Fuerza un intento de sincronización ahora mismo.
     */
    async function forceSyncNow() {
        if (isSyncing) {
            _notifyUI("Forzar Sinc: Sincronización ya en progreso.");
            return;
        }
        _notifyUI("Forzando sincronización...");
        _logSyncEvent('info', null, 'Sincronizacion forzada manualmente');
        return await syncPendingPhotos();
    }


    /**
     * Añade un SKU a una cola interna para ser sincronizado.
     * (Simplificado: por ahora, syncPendingPhotos toma todo de la DB)
     * Si se quisiera una cola más explícita o priorización, se podría implementar aquí.
     * @param {string} sku
     * @param {string} filename
     */
    function addToSyncQueue(sku, filename) {
        console.log(`SKU ${sku} (${filename}) añadido a la "cola" (será recogido por syncPendingPhotos).`);
        // En una implementación más compleja, podríamos tener una cola en memoria aquí
        // y el startAutoSync la procesaría.
        // Por ahora, solo es un log y confiamos en que syncPendingPhotos lo tomará.
        // Podríamos disparar un sync inmediato si hay conexión y no está sincronizando.
        if (navigator.onLine && !isSyncing && syncMethod !== 'none') {
            console.log("Detectado nuevo item en cola y hay conexión, intentando sincronizar...");
            syncPendingPhotos(); // Intentar sincronizar inmediatamente si es posible
        }
    }


    /**
     * Inicia el ciclo de sincronización automática.
     * @param {number} interval - Intervalo en milisegundos.
     */
    function startAutoSync(interval = DEFAULT_SYNC_INTERVAL) {
        if (syncIntervalId) {
            console.log("Auto-sync ya está activo.");
            return;
        }
        if (syncMethod === 'none') {
            console.log("Auto-sync no iniciado: no hay método de sincronización configurado.");
            return;
        }

        console.log(`Iniciando auto-sincronización cada ${interval / 1000 / 60} minutos.`);
        // Sincronizar inmediatamente al iniciar si hay conexión
        if (navigator.onLine) {
            syncPendingPhotos();
        }

        syncIntervalId = setInterval(async () => {
            if (navigator.onLine && !isSyncing) {
                await syncPendingPhotos();
            } else if (!navigator.onLine) {
                _notifyUI("Offline. Auto-sincronización pausada.");
            } else if (isSyncing) {
                console.log("Auto-sync: Sincronización manual en progreso, saltando ciclo automático.");
            }
        }, interval);
    }

    /**
     * Detiene el ciclo de sincronización automática.
     */
    function stopAutoSync() {
        if (syncIntervalId) {
            clearInterval(syncIntervalId);
            syncIntervalId = null;
            console.log("Auto-sincronización detenida.");
            _notifyUI("Auto-sincronización detenida.");
        }
    }


    // --- Funciones de Subida Específicas ---

    async function uploadToGoogleDrive(photoBlob, filename, accessToken) {
        const metadata = {
            name: filename,
            mimeType: photoBlob.type || 'image/jpeg',
            // 'parents': ['FOLDER_ID'] // Opcional: para subir a una carpeta específica
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', photoBlob);

        try {
            const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                },
                body: form,
            });

            if (response.ok) {
                const result = await response.json();
                console.log(`Archivo ${filename} subido a Google Drive. ID: ${result.id}`);
                return true;
            } else {
                const errorData = await response.json().catch(() => ({ message: response.statusText }));
                console.error(`Error al subir a Google Drive (${response.status}):`, errorData.error?.message || errorData.message);
                // Si el error es 401 (Unauthorized), el token puede haber expirado.
                if (response.status === 401) {
                    _notifyUI("Error de autenticación con Google Drive. El token puede haber expirado.");
                    // Aquí se podría disparar un evento para que app.js maneje la re-autenticación.
                }
                return false;
            }
        } catch (error) {
            console.error("Error de red o conexión subiendo a Google Drive:", error);
            throw error; // Relanzar para que _uploadSinglePhoto lo maneje
        }
    }

    async function uploadToDropbox(photoBlob, filename, accessToken) {
        const dropboxApiArg = JSON.stringify({
            path: `/${credentials.path || 'AppPhotos'}/${filename}`, // Ruta en Dropbox, configurable
            mode: 'overwrite', // o 'add'
            autorename: false,
            mute: false,
        });

        try {
            const response = await fetch('https://content.dropboxapi.com/2/files/upload', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Dropbox-API-Arg': dropboxApiArg,
                    'Content-Type': 'application/octet-stream', // Para datos binarios
                },
                body: photoBlob,
            });

            if (response.ok) {
                const result = await response.json();
                console.log(`Archivo ${filename} subido a Dropbox. Path: ${result.path_display}`);
                return true;
            } else {
                const errorData = await response.json().catch(() => ({ error_summary: response.statusText }));
                console.error(`Error al subir a Dropbox (${response.status}):`, errorData.error_summary || errorData.error?.['.tag'] || errorData);
                if (response.status === 401) {
                    _notifyUI("Error de autenticación con Dropbox. El token puede haber expirado.");
                }
                return false;
            }
        } catch (error) {
            console.error("Error de red o conexión subiendo a Dropbox:", error);
            throw error;
        }
    }

    async function uploadToFTP(photoBlob, filename, ftpCredentials) {
        // ftpCredentials debe incluir: backendUrl, host, user, password, path
        if (!ftpCredentials.backendUrl) {
            console.error("URL del backend para FTP no configurada.");
            return false;
        }

        const formData = new FormData();
        formData.append('file', photoBlob, filename); // El tercer argumento de append es el nombre de archivo para el backend
        formData.append('filename', filename); // Enviar el nombre explícitamente también
        formData.append('ftp_host', ftpCredentials.host);
        formData.append('ftp_user', ftpCredentials.user);
        formData.append('ftp_password', ftpCredentials.password); // CUIDADO: Enviar pass así no es ideal.
        formData.append('ftp_path', ftpCredentials.path || 'uploads/');


        try {
            const response = await fetch(ftpCredentials.backendUrl, {
                method: 'POST',
                body: formData,
                // No 'Content-Type' header para FormData, el navegador lo pone con el boundary correcto.
            });

            if (response.ok) {
                const result = await response.json().catch(() => ({ success: true, message: "Subido (respuesta no JSON)" }));
                if (result.success) {
                    console.log(`Archivo ${filename} enviado al backend para subida FTP.`);
                    return true;
                } else {
                    console.error(`Error del backend FTP: ${result.message || 'Error desconocido del backend.'}`);
                    _notifyUI(`Error del backend FTP: ${result.message || 'Desconocido'}`);
                    return false;
                }
            } else {
                const errorText = await response.text();
                console.error(`Error HTTP (${response.status}) al contactar backend FTP: ${errorText}`);
                _notifyUI(`Error ${response.status} del backend FTP.`);
                return false;
            }
        } catch (error) {
            console.error("Error de red o conexión con backend FTP:", error);
            throw error;
        }
    }

    async function uploadToERP(photoBlob, sku, erpCredentials) {
        if (!erpCredentials?.baseUrl || !erpCredentials?.apiKey) {
            console.error("uploadToERP: faltan credenciales ERP.");
            return false;
        }
        if (!sku) {
            console.error("uploadToERP: SKU vacío.");
            return false;
        }

        const url = `${erpCredentials.baseUrl}/fotopieza_api.php?a=photo&sku=${encodeURIComponent(sku)}`;
        const formData = new FormData();
        formData.append('photo', photoBlob, `${sku}.jpg`);

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${erpCredentials.apiKey}`
                    // No setear Content-Type: el browser lo hace con el boundary correcto
                },
                body: formData
            });

            const result = await response.json().catch(() => null);

            if (response.ok && result?.success) {
                console.log(`Foto ${sku} subida al ERP. Path: ${result.path}`);
                return true;
            }

            const errMsg = result?.error || `HTTP ${response.status}`;
            console.error(`Error al subir foto al ERP (${response.status}): ${errMsg}`);
            _notifyUI(`Error ERP: ${errMsg}`);

            // 401: avisar de credenciales inválidas
            if (response.status === 401) {
                _notifyUI("API key del ERP inválida o expirada.");
            }
            // 429: rate limit — devolver false para reintentar después
            return false;
        } catch (error) {
            console.error("Error de red subiendo al ERP:", error);
            throw error;
        }
    }

    function _notifyUI(message) {
        if (uiUpdateCallback) {
            uiUpdateCallback(message);
        }
    }

    // --- Sync Log ---
    const SYNC_LOG_KEY = 'fotopieza_sync_log';
    const SYNC_LOG_MAX = 100;

    function _logSyncEvent(type, sku, message) {
        try {
            const log = JSON.parse(localStorage.getItem(SYNC_LOG_KEY) || '[]');
            log.push({
                timestamp: new Date().toISOString(),
                type: type, // 'success', 'error', 'info'
                sku: sku || null,
                message: message
            });
            // Circular: keep only last SYNC_LOG_MAX entries
            while (log.length > SYNC_LOG_MAX) {
                log.shift();
            }
            localStorage.setItem(SYNC_LOG_KEY, JSON.stringify(log));
        } catch (e) {
            console.warn('Error writing sync log:', e);
        }
    }

    function getSyncLog() {
        try {
            return JSON.parse(localStorage.getItem(SYNC_LOG_KEY) || '[]');
        } catch (e) {
            return [];
        }
    }

    function clearSyncLog() {
        localStorage.removeItem(SYNC_LOG_KEY);
    }

    // Exponer la interfaz pública del módulo
    return {
        init,
        updateConfig,
        setSyncMethod,
        syncPendingPhotos,
        forceSyncNow,
        addToSyncQueue,
        startAutoSync,
        stopAutoSync,
        getSyncLog,
        clearSyncLog,
        uploadToGoogleDrive,
        uploadToDropbox,
        uploadToFTP,
        uploadToERP
    };
})();