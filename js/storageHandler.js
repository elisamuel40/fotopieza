// storageHandler.js - Módulo para gestionar el almacenamiento local con IndexedDB

const StorageHandler = (() => {
    const DB_NAME = 'photoCaptureDB';
    const DB_VERSION = 1; // Incrementar si cambias el esquema
    const PHOTO_STORE_NAME = 'photos';
    const CSV_DATA_STORE_NAME = 'csvData'; // Para guardar el catálogo
    const CONFIG_STORE_NAME = 'appConfig'; // Para guardar configuración

    let db = null;

    /**
     * Abre y configura la base de datos IndexedDB.
     * @returns {Promise<IDBDatabase>} Promesa que se resuelve con la instancia de la BD.
     */
    function _openDB() {
        return new Promise((resolve, reject) => {
            if (db) {
                resolve(db);
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error("Error al abrir IndexedDB:", event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                db = event.target.result;
                console.log("IndexedDB abierta exitosamente:", db);
                resolve(db);
            };

            request.onupgradeneeded = (event) => {
                console.log("Actualizando IndexedDB...");
                const tempDb = event.target.result;

                // Object Store para Fotos
                if (!tempDb.objectStoreNames.contains(PHOTO_STORE_NAME)) {
                    const photoStore = tempDb.createObjectStore(PHOTO_STORE_NAME, { keyPath: 'sku' });
                    photoStore.createIndex('synced_idx', 'synced', { unique: false });
                    photoStore.createIndex('timestamp_idx', 'timestamp', { unique: false });
                    console.log(`Object store "${PHOTO_STORE_NAME}" creado.`);
                }

                // Object Store para Datos del CSV
                if (!tempDb.objectStoreNames.contains(CSV_DATA_STORE_NAME)) {
                     // Usaremos una clave fija para guardar el array completo del catálogo
                    tempDb.createObjectStore(CSV_DATA_STORE_NAME);
                    console.log(`Object store "${CSV_DATA_STORE_NAME}" creado.`);
                }

                // Object Store para Configuración de la App (opcional, localStorage también es viable)
                if (!tempDb.objectStoreNames.contains(CONFIG_STORE_NAME)) {
                    // Usaremos una clave fija para guardar el objeto de configuración
                    tempDb.createObjectStore(CONFIG_STORE_NAME);
                    console.log(`Object store "${CONFIG_STORE_NAME}" creado.`);
                }

                // Aquí se manejarían migraciones futuras si DB_VERSION cambia
            };
        });
    }

    /**
     * Inicializa el StorageHandler (esencialmente abre la BD).
     * Esta función es llamada desde app.js para asegurar que la BD esté lista.
     * @returns {Promise<void>}
     */
    async function initStorage() {
        try {
            await _openDB();
            console.log("StorageHandler inicializado y DB lista.");
        } catch (error) {
            console.error("Fallo al inicializar StorageHandler:", error);
            // Considerar notificar al usuario que la app no funcionará correctamente
            throw error; // Relanzar para que app.js lo maneje
        }
    }

    /**
     * Guarda o reemplaza un registro de foto en la base de datos.
     * @param {object} record - El objeto a guardar.
     * @param {string} record.sku - SKU de la pieza.
     * @param {Blob} record.photoBlob - Blob de la foto.
     * @param {string} [record.description] - Descripción opcional.
     * @returns {Promise<string>} Promesa que se resuelve con el SKU guardado.
     */
    async function savePhotoRecord({ sku, photoBlob, description }) {
        if (!sku || !(photoBlob instanceof Blob)) {
            return Promise.reject(new Error("SKU y photoBlob son requeridos para guardar."));
        }
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readwrite');
            const store = transaction.objectStore(PHOTO_STORE_NAME);

            const photoData = {
                sku: sku.trim().toUpperCase(),
                timestamp: new Date(),
                photoBlob: photoBlob,
                synced: false,
                description: description || ''
            };

            const request = store.put(photoData);

            request.onsuccess = () => resolve(sku);
            request.onerror = (event) => {
                console.error("Error al guardar foto:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    /**
     * Alias sencillo para guardar una foto con la firma esperada por app.js.
     * @param {string} sku - SKU de la pieza.
     * @param {string} filename - Nombre de archivo (no utilizado actualmente).
     * @param {Blob} photoBlob - Imagen a almacenar.
     * @returns {Promise<string>} Promesa con el SKU guardado.
     */
    async function savePhoto(sku, filename, photoBlob) {
        return savePhotoRecord({ sku, photoBlob });
    }

    /**
     * Obtiene un registro de foto por su SKU.
     * @param {string} sku - El SKU a buscar.
     * @returns {Promise<object|undefined>} Promesa que se resuelve con el registro o undefined si no se encuentra.
     */
    async function getPhotoRecord(sku) {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readonly');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            const request = store.get(sku.trim().toUpperCase());

            request.onsuccess = () => resolve(request.result);
            request.onerror = (event) => {
                console.error("Error al obtener foto:", event.target.error);
                reject(event.target.error);
            };
        });
    }


    /**
     * Devuelve una lista de todos los registros de fotos donde synced === false.
     * @returns {Promise<Array<object>>} Promesa que se resuelve con un array de registros pendientes.
     */
    async function getPendingPhotos() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readonly');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            // Booleanos no son keys válidas en IndexedDB, así que filtramos en memoria
            const request = store.getAll();

            request.onsuccess = () => {
                const all = request.result || [];
                resolve(all.filter(r => r && r.synced === false));
            };
            request.onerror = (event) => {
                console.error("Error al obtener fotos pendientes:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    /**
     * Marca el registro del SKU como synced: true.
     * @param {string} sku - El SKU a marcar.
     * @returns {Promise<string>} Promesa que se resuelve con el SKU marcado.
     */
    async function markAsSynced(sku) {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readwrite');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            const getRequest = store.get(sku.trim().toUpperCase());

            getRequest.onsuccess = () => {
                const record = getRequest.result;
                if (record) {
                    record.synced = true;
                    record.timestamp = new Date(); // Opcional: actualizar timestamp al sincronizar
                    const updateRequest = store.put(record);
                    updateRequest.onsuccess = () => resolve(sku);
                    updateRequest.onerror = (event) => {
                        console.error("Error al marcar como sincronizado (update):", event.target.error);
                        reject(event.target.error);
                    };
                } else {
                    reject(new Error(`SKU ${sku} no encontrado para marcar como sincronizado.`));
                }
            };
            getRequest.onerror = (event) => {
                console.error("Error al marcar como sincronizado (get):", event.target.error);
                reject(event.target.error);
            };
        });
    }

    /**
     * Borra completamente el registro del SKU del store.
     * @param {string} sku - El SKU a borrar.
     * @returns {Promise<string>} Promesa que se resuelve con el SKU borrado.
     */
    async function deletePhotoRecord(sku) {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readwrite');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            const request = store.delete(sku.trim().toUpperCase());

            request.onsuccess = () => resolve(sku);
            request.onerror = (event) => {
                console.error("Error al borrar foto:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    /**
     * Devuelve un arreglo de objetos: { sku, synced, timestamp, description } para todas las fotos.
     * @returns {Promise<Array<object>>} Promesa que se resuelve con el estado de todas las fotos.
     */
    async function getAllPhotosStatus() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readonly');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            const request = store.openCursor(); // Usar cursor para no cargar todos los Blobs en memoria
            const statuses = [];

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    statuses.push({
                        sku: cursor.value.sku,
                        synced: cursor.value.synced,
                        timestamp: cursor.value.timestamp,
                        description: cursor.value.description // Podría ser útil para la UI
                    });
                    cursor.continue();
                } else {
                    resolve(statuses);
                }
            };
            request.onerror = (event) => {
                console.error("Error al obtener el estado de todas las fotos:", event.target.error);
                reject(event.target.error);
            };
        });
    }

     /**
     * Devuelve una lista de todos los SKUs que han sido fotografiados.
     * @returns {Promise<Array<string>>}
     */
    async function getAllPhotographedSKUs() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([PHOTO_STORE_NAME], 'readonly');
            const store = transaction.objectStore(PHOTO_STORE_NAME);
            // getAllKeys() es eficiente para esto
            const request = store.getAllKeys();

            request.onsuccess = () => {
                resolve(request.result || []);
            };
            request.onerror = (event) => {
                console.error("Error al obtener todos los SKUs fotografiados:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    /**
     * Marca un SKU como "omitido" (skipped).
     * Podríamos crear un campo 'status' o simplemente borrarlo si "omitido" significa no procesar más.
     * Por ahora, lo guardaremos con un estado especial.
     * Si no se necesita información detallada de los omitidos, simplemente no guardar nada para ese SKU.
     * @param {string} sku
     * @returns {Promise<string>}
     */
    async function markAsSkipped(sku) {
        // Opción 1: Guardar un registro con estado 'skipped'
        // return savePhotoRecord({ sku: sku, photoBlob: new Blob(), description: "OMITIDO", status: "skipped" });
        // (necesitaría modificar savePhotoRecord y el esquema)

        // Opción 2: Simplemente no hacer nada o borrar si existía una foto previa.
        // Si la pieza ya fue fotografiada y luego se "omite", podría quererse borrar.
        console.log(`SKU ${sku} marcado como omitido. No se realiza acción en DB por defecto.`);
        // Si se quiere borrar explícitamente si existe:
        // try {
        //     await deletePhotoRecord(sku);
        // } catch (error) {
        //     // Ignorar si no existía
        // }
        return Promise.resolve(sku);
    }


    // --- MANEJO DE DATOS DEL CSV ---
    const CSV_DATA_KEY = 'fullCatalog'; // Clave fija para los datos del CSV

    async function saveCSVData(catalogData) {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([CSV_DATA_STORE_NAME], 'readwrite');
            const store = transaction.objectStore(CSV_DATA_STORE_NAME);
            const request = store.put(catalogData, CSV_DATA_KEY); // Guardar el array completo

            request.onsuccess = () => resolve();
            request.onerror = (event) => {
                console.error("Error al guardar datos del CSV:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    async function getCSVData() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const transaction = dbInstance.transaction([CSV_DATA_STORE_NAME], 'readonly');
            const store = transaction.objectStore(CSV_DATA_STORE_NAME);
            const request = store.get(CSV_DATA_KEY);

            request.onsuccess = () => resolve(request.result || []); // Devuelve array vacío si no hay nada
            request.onerror = (event) => {
                console.error("Error al obtener datos del CSV:", event.target.error);
                reject(event.target.error);
            };
        });
    }

    async function getAllPhotoRecords() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const tx = dbInstance.transaction([PHOTO_STORE_NAME], 'readonly');
            const store = tx.objectStore(PHOTO_STORE_NAME);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = (event) => reject(event.target.error);
        });
    }

    async function clearAllData() {
        const dbInstance = await _openDB();
        return new Promise((resolve, reject) => {
            const tx = dbInstance.transaction([PHOTO_STORE_NAME, CSV_DATA_STORE_NAME], 'readwrite');
            tx.objectStore(PHOTO_STORE_NAME).clear();
            tx.objectStore(CSV_DATA_STORE_NAME).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = (event) => reject(event.target.error);
        });
    }

    // Exponer la interfaz pública del módulo
    return {
        initStorage,
        savePhoto,
        savePhotoRecord,
        getPhotoRecord,
        getPendingPhotos,
        markAsSynced,
        deletePhotoRecord,
        getAllPhotosStatus,
        getAllPhotographedSKUs,
        markAsSkipped,
        saveCSVData,
        getCSVData,
        getAllPhotoRecords,
        clearAllData
    };
})();