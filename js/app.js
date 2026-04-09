// app.js - Controlador Principal de la Aplicación

document.addEventListener('DOMContentLoaded', () => {
    // --- Referencias a Elementos del DOM ---
    // Configuración
    const csvFileInput = document.getElementById('csvFile');
    const csvStatusDiv = document.getElementById('csvStatus');
    const cloudServiceSelect = document.getElementById('cloudService');
    const cloudApiServiceKeySection = document.getElementById('cloudApiServiceKeySection');
    const cloudApiKeyInput = document.getElementById('cloudApiKey');
    const ftpConfigSection = document.getElementById('ftpConfigSection');
    const ftpHostInput = document.getElementById('ftpHost');
    const ftpUserInput = document.getElementById('ftpUser');
    const ftpPasswordInput = document.getElementById('ftpPassword');
    const erpBaseUrlInput = document.getElementById('erpBaseUrl');
    const erpApiKeyInput = document.getElementById('erpApiKey');
    const downloadCatalogBtn = document.getElementById('downloadCatalogBtn');
    const selectedServiceStatusDiv = document.getElementById('selectedServiceStatus');
    const watermarkFileInput = document.getElementById('watermarkFile');
    const watermarkPreviewImg = document.getElementById('watermarkPreview');
    const watermarkSettingsDiv = document.getElementById('watermarkSettings');
    const watermarkPositionSelect = document.getElementById('watermarkPosition');
    const watermarkScaleRange = document.getElementById('watermarkScale');
    const watermarkScaleValue = document.getElementById('watermarkScaleValue');
    const watermarkOpacityRange = document.getElementById('watermarkOpacity');
    const watermarkOpacityValue = document.getElementById('watermarkOpacityValue');
    const watermarkPreviewCanvas = document.getElementById('watermarkPreviewCanvas');
    const enableBgRemovalCheckbox = document.getElementById('enableBackgroundRemoval');
    const photoroomApiKeySection = document.getElementById('photoroomApiKeySection');
    const photoroomApiKeyInput = document.getElementById('photoroomApiKey');
    const enableWatermarkCheckbox = document.getElementById('enableWatermark');
    const takeTwoPhotosCheckbox = document.getElementById('takeTwoPhotos');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');

    // Captura
    const barcodeScannerInput = document.getElementById('barcodeScannerInput');
    const manualSkuInput = document.getElementById('manualSkuInput');
    const manualSkuBtn = document.getElementById('manualSkuBtn');
    const captureSection = document.getElementById('captureSection');
    const productInfoDiv = document.getElementById('productInfo');
    const currentSkuDisplay = document.getElementById('currentSkuDisplay');
    const productDescriptionDisplay = document.getElementById('productDescriptionDisplay');
    const upcDisplay = document.getElementById('upcDisplay');
    const cameraFeed = document.getElementById('cameraFeed');
    const photoPreviewImg = document.getElementById('photoPreview');
    const photoCanvas = document.getElementById('photoCanvas'); // Para procesamiento
    const takePhotoBtn = document.getElementById('takePhotoBtn');
    const photoCounterSpan = document.getElementById('photoCounter');
    const previewPhotoBtn = document.getElementById('previewPhotoBtn');
    const confirmPhotoBtn = document.getElementById('confirmPhotoBtn');
    const retakePhotoBtn = document.getElementById('retakePhotoBtn');
    const cancelPieceBtn = document.getElementById('cancelPieceBtn');
    const skipPieceBtn = document.getElementById('skipPieceBtn');
    const skipSecondPhotoBtn = document.getElementById('skipSecondPhotoBtn');
    const photoInstructionsDiv = document.getElementById('photoInstructions');


    // Estado y Listas
    const connectionStatusSpan = document.getElementById('connectionStatus');
    const forceSyncBtn = document.getElementById('forceSyncBtn');
    const syncStatusDiv = document.getElementById('syncStatus');
    const overallProgressBar = document.getElementById('overallProgress');
    const progressCountsDiv = document.getElementById('progressCounts');
    const photographedCountSpan = document.getElementById('photographedCount');
    const totalSkuCountSpan = document.getElementById('totalSkuCount');
    const pendingSkuListDiv = document.getElementById('pendingSkuList');
    const photographedSkuListDiv = document.getElementById('photographedSkuList');
    const pendingCountDisplay = document.getElementById('pendingCountDisplay');
    const photographedCountDisplay = document.getElementById('photographedCountDisplay');
    const exportDataBtn = document.getElementById('exportDataBtn');
    const clearListBtn = document.getElementById('clearListBtn');


    // Modal
    const messageModal = new bootstrap.Modal(document.getElementById('messageModal'));
    const messageModalLabel = document.getElementById('messageModalLabel');
    const messageModalBody = document.getElementById('messageModalBody');
    const messageModalConfirmBtn = document.getElementById('messageModalConfirmBtn');

    // --- Estado de la Aplicación ---
    let appConfig = {};
    let productCatalog = []; // Array de objetos { sku, description, upc }
    let currentProcessingSKU = null;
    let currentStorageSKU = null;
    let photoBuffer = []; // Para almacenar 1 o 2 fotos temporalmente
    let isTakingSecondPhoto = false;
    let photographedSKUs = new Set(); // SKUs con fotos guardadas
    let pendingSKUs = new Set(); // SKUs del CSV que faltan

    // --- Inicialización de Módulos (se asumirá que estos objetos/módulos existen globalmente o se importan) ---
    // Estos objetos tendrán métodos como .init(), .loadSettings(), .savePhoto(), etc.
    // const ConfigManager = window.ConfigManager; // Ejemplo si estuvieran en el scope global
    // const CameraHandler = window.CameraHandler;
    // const StorageHandler = window.StorageHandler;
    // ... y así sucesivamente. Por ahora, definiremos funciones placeholder o interacciones directas.

    /**
     * Inicializa la aplicación: carga configuraciones, adjunta listeners.
     */
    async function initializeApp() {
        UIHandler.init();
        console.log('App inicializando...');
        UIHandler.showLoading("Cargando configuración...");

        // 1. Cargar Configuración
        appConfig = await ConfigManager.loadSettings();
        UIHandler.applySettingsToUI(appConfig);
        UIHandler.updateCloudServiceUI(appConfig.cloudService); // Actualiza visibilidad de API keys/FTP
        UIHandler.updatePhotoroomUI(appConfig.enableBackgroundRemoval); // Actualiza visibilidad de API key
        UIHandler.updateWatermarkUI(appConfig.enableWatermark);
        UIHandler.drawWatermarkPreview(appConfig.watermarkDataUrl, appConfig.watermarkPosition, appConfig.watermarkScale, appConfig.watermarkOpacity);

        // 2. Cargar datos del CSV si ya existen en storage
        const storedCatalog = await StorageHandler.getCSVData();
        if (storedCatalog && storedCatalog.length > 0) {
            productCatalog = storedCatalog;
            CSVParser.loadCSVToMemory(productCatalog); // Populate in-memory catalog
            await processLoadedCatalog(); // Carga listas y actualiza UI
            UIHandler.setCSVStatus(true, productCatalog.length);
        } else {
            UIHandler.setCSVStatus(false, 0);
        }
        UIHandler.showCaptureSection(); // Siempre mostrar la sección de captura
        console.log("Verificando para CameraHandler.init:");
        console.log("cameraFeed:", cameraFeed); // Debería ser un objeto HTMLVideoElement
        console.log("photoCanvas:", photoCanvas); // Debería ser un objeto HTMLCanvasElement
        console.log("typeof handlePhotoTaken:", typeof handlePhotoTaken); // Debería ser "function"
        // 3. Inicializar manejadores
        CameraHandler.init(cameraFeed, photoCanvas, handlePhotoTaken);
        BarcodeScannerHandler.init(barcodeScannerInput, handleBarcodeScanned); // Pasa callback
        SyncHandler.init(appConfig, UIHandler.updateSyncStatus); // Pasa config y callback de UI

        // 4. Adjuntar Event Listeners Principales
        setupEventListeners();

        // 5. Estado de conexión
        updateNetworkStatus();
        window.addEventListener('online', updateNetworkStatus);
        window.addEventListener('offline', updateNetworkStatus);

        // 6. Intentar sincronización inicial si hay conexión y fotos pendientes
        if (navigator.onLine) {
            SyncHandler.startAutoSync();
        }

        UIHandler.hideLoading();
        UIHandler.focusBarcodeScanner(); // Dar foco al input oculto para el escáner
        console.log('App lista.');
        // --- REGISTRO DEL SERVICE WORKER ---
        // Se registra después de que la app principal está inicializada
        // para no bloquear la carga inicial si el SW tiene problemas.
        registerServiceWorker();
    }

    /**
     * Configura los event listeners para los elementos de la UI.
     */
    function setupEventListeners() {
        csvFileInput.addEventListener('change', handleCSVFileSelect);
        cloudServiceSelect.addEventListener('change', handleCloudServiceChange);
        enableBgRemovalCheckbox.addEventListener('change', handleBackgroundRemovalToggle);
        enableWatermarkCheckbox.addEventListener('change', handleWatermarkToggle);
        takeTwoPhotosCheckbox.addEventListener('change', () => {
            appConfig.takeTwoPhotos = takeTwoPhotosCheckbox.checked;
        });
        watermarkFileInput.addEventListener('change', handleWatermarkFileSelect);
        if (watermarkPositionSelect) {
            watermarkPositionSelect.addEventListener('change', () => {
                appConfig.watermarkPosition = watermarkPositionSelect.value;
                UIHandler.drawWatermarkPreview(appConfig.watermarkDataUrl, appConfig.watermarkPosition, parseFloat(watermarkScaleRange.value), parseFloat(watermarkOpacityRange.value));
            });
        }
        if (watermarkScaleRange) {
            watermarkScaleRange.addEventListener('input', () => {
                const val = parseFloat(watermarkScaleRange.value);
                appConfig.watermarkScale = val;
                if (watermarkScaleValue) watermarkScaleValue.textContent = val;
                UIHandler.drawWatermarkPreview(appConfig.watermarkDataUrl, watermarkPositionSelect.value, val, parseFloat(watermarkOpacityRange.value));
            });
        }
        if (watermarkOpacityRange) {
            watermarkOpacityRange.addEventListener('input', () => {
                const val = parseFloat(watermarkOpacityRange.value);
                appConfig.watermarkOpacity = val;
                if (watermarkOpacityValue) watermarkOpacityValue.textContent = val;
                UIHandler.drawWatermarkPreview(appConfig.watermarkDataUrl, watermarkPositionSelect.value, parseFloat(watermarkScaleRange.value), val);
            });
        }
        saveSettingsBtn.addEventListener('click', saveCurrentSettings);

        takePhotoBtn.addEventListener('click', () => CameraHandler.takePhoto());
        previewPhotoBtn.addEventListener('click', handlePreviewPhoto);
        confirmPhotoBtn.addEventListener('click', handleConfirmAndSavePhoto);
        retakePhotoBtn.addEventListener('click', handleRetakePhoto);
        cancelPieceBtn.addEventListener('click', handleCancelPiece);
        skipPieceBtn.addEventListener('click', handleSkipPiece);
        skipSecondPhotoBtn.addEventListener('click', handleSkipSecondPhoto);

        manualSkuBtn.addEventListener('click', handleManualSkuEntry);
        manualSkuInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleManualSkuEntry();
            }
        });

        exportDataBtn.addEventListener('click', handleExportData);
        clearListBtn.addEventListener('click', handleClearList);

        forceSyncBtn.addEventListener('click', () => SyncHandler.forceSyncNow());

        if (downloadCatalogBtn) {
            downloadCatalogBtn.addEventListener('click', handleDownloadCatalogFromERP);
        }

        // Listeners para los inputs de API keys/FTP
        [cloudApiKeyInput, photoroomApiKeyInput, ftpHostInput, ftpUserInput, ftpPasswordInput].forEach(input => {
            input.addEventListener('change', (e) => {
                // Actualiza appConfig directamente o llama a una función que lo haga.
                // Esto es para que al guardar, se guarden los valores más recientes.
                // Se podría hacer más granular, pero para el ejemplo es suficiente.
                console.log(`Input ${e.target.id} cambiado a: ${e.target.value}`);
            });
        });
    }

    // --- MANEJO DE CONFIGURACIÓN ---
    async function saveCurrentSettings() {
        UIHandler.showLoading("Guardando configuración...");
        appConfig.cloudService = cloudServiceSelect.value;
        appConfig.cloudApiKey = cloudApiKeyInput.value.trim();
        appConfig.erpBaseUrl = erpBaseUrlInput.value.trim().replace(/\/+$/, '');
        appConfig.erpApiKey = erpApiKeyInput.value.trim();
        // Si el usuario llenó la config del ERP, activar el método de sync 'erp'
        if (appConfig.erpBaseUrl && appConfig.erpApiKey) {
            appConfig.cloudService = 'erp';
        }
        appConfig.ftpConfig = {
            host: ftpHostInput.value.trim(),
            user: ftpUserInput.value.trim(),
            pass: ftpPasswordInput.value // No trim passwords
        };
        appConfig.enableBackgroundRemoval = enableBgRemovalCheckbox.checked;
        appConfig.photoroomApiKey = photoroomApiKeyInput.value.trim();
        appConfig.enableWatermark = enableWatermarkCheckbox.checked;
        appConfig.takeTwoPhotos = takeTwoPhotosCheckbox.checked;
        appConfig.watermarkPosition = watermarkPositionSelect.value;
        appConfig.watermarkScale = parseFloat(watermarkScaleRange.value);
        appConfig.watermarkOpacity = parseFloat(watermarkOpacityRange.value);
        // El watermark file (logo) se maneja en handleWatermarkFileSelect

        await ConfigManager.saveSettings(appConfig);
        SyncHandler.updateConfig(appConfig); // Notificar al sync handler de cambios
        UIHandler.applySettingsToUI(appConfig); // Refrescar UI con lo guardado
        UIHandler.hideLoading();
        UIHandler.showMessage("Configuración Guardada", "Éxito");
    }

    function handleCloudServiceChange() {
        const selectedService = cloudServiceSelect.value;
        UIHandler.updateCloudServiceUI(selectedService);
    }

    function handleBackgroundRemovalToggle() {
        UIHandler.updatePhotoroomUI(enableBgRemovalCheckbox.checked);
    }
    function handleWatermarkToggle() {
        UIHandler.updateWatermarkUI(enableWatermarkCheckbox.checked);
        if (enableWatermarkCheckbox.checked) {
            UIHandler.drawWatermarkPreview(appConfig.watermarkDataUrl, watermarkPositionSelect.value, parseFloat(watermarkScaleRange.value), parseFloat(watermarkOpacityRange.value));
        }
    }

    async function handleWatermarkFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            try {
                const watermarkDataUrl = await Utils.readFileAsDataURL(file);
                appConfig.watermarkDataUrl = watermarkDataUrl; // Guardar como Data URL para persistencia fácil
                await ConfigManager.saveSettings(appConfig); // Guardar inmediatamente
                UIHandler.setWatermarkPreview(watermarkDataUrl);
                UIHandler.drawWatermarkPreview(watermarkDataUrl, watermarkPositionSelect.value, parseFloat(watermarkScaleRange.value), parseFloat(watermarkOpacityRange.value));
                UIHandler.showMessage("Logo para watermark cargado.", "Info");
            } catch (error) {
                console.error("Error al cargar watermark:", error);
                UIHandler.showError("Error al cargar el logo para watermark.");
                UIHandler.setWatermarkPreview(null); // Limpiar preview
            }
        }
    }

    // --- MANEJO DE CSV ---
    async function handleCSVFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;

        UIHandler.showLoading("Procesando CSV...");
        try {
            productCatalog = await CSVParser.parseCSVFile(file);
            if (productCatalog && productCatalog.length > 0) {
                CSVParser.loadCSVToMemory(productCatalog);
                await StorageHandler.saveCSVData(productCatalog); // Guardar en IndexedDB
                await processLoadedCatalog();
                UIHandler.setCSVStatus(true, productCatalog.length);
                UIHandler.showCaptureSection();
                UIHandler.focusBarcodeScanner();
            } else {
                UIHandler.setCSVStatus(false, 0);
                UIHandler.showError("El archivo CSV está vacío o no tiene el formato esperado.");
            }
        } catch (error) {
            console.error("Error al procesar CSV:", error);
            UIHandler.showError(`Error al procesar CSV: ${error.message}`);
            UIHandler.setCSVStatus(false, 0);
        } finally {
            UIHandler.hideLoading();
        }
    }

    // --- DESCARGA DE CATÁLOGO DESDE ERP ---
    async function handleDownloadCatalogFromERP() {
        // Tomar valores actuales de la UI (puede no estar guardado todavía)
        const baseUrl = (erpBaseUrlInput.value || '').trim().replace(/\/+$/, '');
        const apiKey = (erpApiKeyInput.value || '').trim();

        if (!baseUrl || !apiKey) {
            UIHandler.setErpStatus("Falta URL del ERP o API key.", 'error');
            UIHandler.showError("Configura la URL del ERP y la API key antes de descargar el catálogo.");
            return;
        }

        UIHandler.showLoading("Descargando catálogo del ERP...");
        UIHandler.setErpStatus("Conectando al ERP...", 'info');
        try {
            const url = `${baseUrl}/fotopieza_api.php?a=catalog&only_pending=1`;
            const response = await fetch(url, {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${apiKey}` }
            });

            if (!response.ok) {
                let errMsg = `HTTP ${response.status}`;
                try {
                    const errBody = await response.json();
                    if (errBody?.error) errMsg = `${errMsg}: ${errBody.error}`;
                } catch (_) { /* respuesta no JSON */ }
                throw new Error(errMsg);
            }

            const data = await response.json();
            const products = Array.isArray(data?.products) ? data.products : [];

            // Normalizar al formato que csvParser espera: { sku, description, upcs[] }
            // El sku del ERP YA viene como "{LINE} {SKU}", lo tratamos como string opaco.
            const normalized = products.map(p => ({
                sku: (p.sku || '').toString().trim().toUpperCase(),
                description: (p.description || '').toString().trim(),
                upcs: Array.isArray(p.upcs)
                    ? p.upcs.map(u => (u || '').toString().trim().toUpperCase()).filter(Boolean)
                    : []
            })).filter(p => p.sku);

            productCatalog = normalized;
            CSVParser.loadCSVToMemory(productCatalog);
            await StorageHandler.saveCSVData(productCatalog);
            await processLoadedCatalog();
            UIHandler.setCSVStatus(true, productCatalog.length);
            UIHandler.showCaptureSection();

            // Persistir credenciales y activar el método 'erp'
            appConfig.erpBaseUrl = baseUrl;
            appConfig.erpApiKey = apiKey;
            appConfig.cloudService = 'erp';
            await ConfigManager.saveSettings(appConfig);
            SyncHandler.updateConfig(appConfig);

            UIHandler.setErpStatus(`Catálogo cargado: ${productCatalog.length} productos pendientes.`, 'success');
            UIHandler.showMessage(`Catálogo del ERP descargado: ${productCatalog.length} productos.`, "Éxito");
            UIHandler.focusManualSkuInput();
        } catch (error) {
            console.error("Error al descargar catálogo del ERP:", error);
            UIHandler.setErpStatus(`Error: ${error.message}`, 'error');
            UIHandler.showError(`No se pudo descargar el catálogo: ${error.message}`);
        } finally {
            UIHandler.hideLoading();
        }
    }

    async function processLoadedCatalog() {
        // Cargar SKUs ya fotografiados desde StorageHandler
        const storedPhotographed = await StorageHandler.getAllPhotographedSKUs();
        photographedSKUs = new Set(storedPhotographed);

        pendingSKUs.clear();
        productCatalog.forEach(p => {
            if (!photographedSKUs.has(p.sku)) {
                pendingSKUs.add(p.sku);
            }
        });

        UIHandler.updateAllLists(productCatalog, photographedSKUs, pendingSKUs);
        UIHandler.updateProgress(photographedSKUs.size, productCatalog.length);
    }


    // --- MANEJO DE ESCÁNER DE CÓDIGO DE BARRAS ---
    async function handleBarcodeScanned(scannedSku) {
        if (currentProcessingSKU) {
            UIHandler.showMessage("Ya hay una pieza en proceso. Cancele o confirme la actual.", "Advertencia");
            UIHandler.focusBarcodeScanner();
            return;
        }

        console.log("Código escaneado:", scannedSku);
        currentProcessingSKU = scannedSku.trim().toUpperCase();
        currentStorageSKU = currentProcessingSKU; // fallback si no se encuentra el producto

        let product = null;
        if (productCatalog && productCatalog.length > 0) {
            product = CSVParser.findByCode(currentProcessingSKU) || productCatalog.find(p => p.sku === currentProcessingSKU);
        }

        if (product) {
            // Cuando el código escaneado es un UPC, guardar bajo el SKU real del catálogo
            currentStorageSKU = product.sku;
            const upcsDisplay = (product.upcs || []).join(', ');
            if (photographedSKUs.has(product.sku)) {
                UIHandler.showMessageModal(
                    "Pieza ya Fotografiada",
                    `El SKU ${product.sku} ya tiene una foto. ¿Desea tomarla de nuevo? Si confirma, la foto anterior será reemplazada.`,
                    async () => { // Confirm callback
                        UIHandler.displayProductInfo(product.sku, product.description, upcsDisplay);
                        startPhotoSession();
                    },
                    () => { // Cancel callback
                        resetCaptureState();
                    },
                    true
                );
                messageModalConfirmBtn.textContent = 'Reemplazar';
                return;
            }
            UIHandler.displayProductInfo(product.sku, product.description, upcsDisplay);
        } else {
            UIHandler.showMessageModal(
                "SKU no encontrado",
                `El SKU ${currentProcessingSKU} no está en el catálogo. ¿Desea agregarlo para guardarlo como ${currentProcessingSKU}.jpg? Si elige que no, también se guardará como ${currentProcessingSKU}.jpg pero sin agregarlo al catálogo.`,
                () => {
                    const newProduct = {
                        sku: currentProcessingSKU,
                        description: 'AGREGADO MANUALMENTE',
                        upcs: []
                    };
                    productCatalog.push(newProduct);
                    pendingSKUs.add(currentProcessingSKU);
                    currentStorageSKU = currentProcessingSKU;
                    UIHandler.displayProductInfo(currentProcessingSKU, newProduct.description, "");
                    startPhotoSession();
                    UIHandler.focusBarcodeScanner();
                },
                () => {
                    currentStorageSKU = currentProcessingSKU;
                    UIHandler.displayProductInfo(currentProcessingSKU, `DESCRIPCIÓN DESCONOCIDA (SE GUARDARÁ COMO ${currentProcessingSKU}.jpg)`, "");
                    startPhotoSession();
                    UIHandler.focusBarcodeScanner();
                },
                true
            );
            messageModalConfirmBtn.textContent = 'Sí, agregar SKU';
            return;
        }

        startPhotoSession();
        UIHandler.focusBarcodeScanner();
    }

    // --- MANEJO DE CAPTURA DE FOTOS ---
    function startPhotoSession() {
        photoBuffer = [];
        isTakingSecondPhoto = false;
        UIHandler.setPreviewButtonState(false);
        UIHandler.setSkipSecondPhotoButtonState(false);
        // Mostrar el video de la cámara antes de solicitar el stream para
        // evitar que algunos navegadores bloqueen el evento `onplaying` si el
        // elemento está oculto.
        UIHandler.showCameraView(true);
        CameraHandler.startCamera()
            .then(() => {
                UIHandler.setTakePhotoButtonState(true, 1); // Tomar foto 1
                UIHandler.setPhotoInstructions("Tome la primera foto de la pieza.");
            })
            .catch(error => {
                console.error("Error al iniciar cámara:", error);
                UIHandler.showError("No se pudo acceder a la cámara. Verifique permisos.");
                resetCaptureState();
            });
    }

    function handlePhotoTaken(imageDataUrl) {
        photoBuffer.push(imageDataUrl);
        UIHandler.setPhotoPreview(imageDataUrl); // Mostrar la última foto tomada
        UIHandler.setTakePhotoButtonState(false); // Ocultar botón "Tomar foto"

        const photosToTake = appConfig.takeTwoPhotos ? 2 : 1; // Suponiendo que appConfig tiene esta opción

        if (photoBuffer.length < photosToTake) {
            isTakingSecondPhoto = true;
            UIHandler.setTakePhotoButtonState(true, 2); // Preparar para tomar foto 2
            UIHandler.setPhotoInstructions("Tome la segunda foto (miniatura).");
            UIHandler.setRetakeCancelButtonState(true, false);
            UIHandler.setSkipSecondPhotoButtonState(true);
        } else {
            // Se han tomado todas las fotos necesarias
            CameraHandler.stopCamera();
            UIHandler.showCameraView(false); // Ocultar video, mostrar preview final (se procesará)
            UIHandler.setConfirmButtonState(true);
            UIHandler.setPreviewButtonState(true);
            UIHandler.setSkipSecondPhotoButtonState(false);
            UIHandler.setRetakeCancelButtonState(true, true); // Mostrar retomar y cancelar
            UIHandler.setPhotoInstructions("Revise la(s) foto(s). Confirme o retome.");
            // Aquí se podría mostrar un preview combinado si son dos fotos, antes de procesar
            // Por ahora, solo muestra la última
        }
    }

    async function handleConfirmAndSavePhoto() {
        if (!currentProcessingSKU || !currentStorageSKU || photoBuffer.length === 0) {
            UIHandler.showError("No hay foto para guardar o SKU definido.");
            return;
        }

        UIHandler.showLoading("Procesando y guardando foto...");
        try {
            let finalImageBlob;
            let firstImage = photoBuffer[0];
            let secondImage = photoBuffer.length > 1 ? photoBuffer[1] : null;

            // 1. Remover fondo individualmente si está habilitado
            if (appConfig.enableBackgroundRemoval && appConfig.photoroomApiKey) {
                let firstBlob = await Utils.dataURLtoBlob(firstImage);
                firstBlob = await PhotoEditor.processPhoto(firstBlob, {
                    removeBackground: true,
                    photoroomApiKey: appConfig.photoroomApiKey,
                    applyWatermark: false
                });
                firstImage = await Utils.blobToDataURL(firstBlob);

                if (secondImage && appConfig.takeTwoPhotos) {
                    let secondBlob = await Utils.dataURLtoBlob(secondImage);
                    secondBlob = await PhotoEditor.processPhoto(secondBlob, {
                        removeBackground: true,
                        photoroomApiKey: appConfig.photoroomApiKey,
                        applyWatermark: false
                    });
                    secondImage = await Utils.blobToDataURL(secondBlob);
                }
            }

            // 2. Combinar si hay dos fotos (ya con fondo removido)
            if (secondImage && appConfig.takeTwoPhotos) { // takeTwoPhotos debe ser una config
                firstImage = await PhotoEditor.combineImages(firstImage, secondImage, appConfig.thumbnailPosition || 'top-right');
            }

            // 3. Aplicar watermark (sin volver a remover fondo)
            let processingBlob = await Utils.dataURLtoBlob(firstImage);
            processingBlob = await PhotoEditor.processPhoto(processingBlob, {
                removeBackground: false,
                photoroomApiKey: appConfig.photoroomApiKey,
                applyWatermark: appConfig.enableWatermark,
                watermarkSource: appConfig.watermarkDataUrl,
                watermarkPosition: appConfig.watermarkPosition || 'center',
                watermarkOpacity: appConfig.watermarkOpacity,
                watermarkScale: appConfig.watermarkScale
            });

            finalImageBlob = processingBlob;
            firstImage = await Utils.blobToDataURL(processingBlob);

            // 4. Guardar en IndexedDB
            const fileName = `${currentStorageSKU}.jpg`;
            await StorageHandler.savePhoto(currentStorageSKU, fileName, finalImageBlob);

            // 5. Actualizar estado y UI
            photographedSKUs.add(currentStorageSKU);
            pendingSKUs.delete(currentStorageSKU); // Remover de pendientes

            UIHandler.updateAllLists(productCatalog, photographedSKUs, pendingSKUs);
            UIHandler.updateProgress(photographedSKUs.size, productCatalog.length);
            UIHandler.addPhotoToPhotographedList(currentStorageSKU, CSVParser.findByCode(currentStorageSKU)?.description, firstImage); // firstImage es el preview

            UIHandler.showMessage(`${currentProcessingSKU} guardado localmente como ${fileName}.`, "Éxito");
            resetCaptureState();

            // 6. Iniciar sincronización
            SyncHandler.addToSyncQueue(currentStorageSKU, fileName); // El SyncHandler se encargará de obtener el blob de StorageHandler

        } catch (error) {
            console.error("Error al procesar/guardar foto:", error);
            UIHandler.showError(`Error al guardar: ${error.message}`);
        } finally {
            UIHandler.hideLoading();
            UIHandler.focusManualSkuInput();
        }
    }

    function handleRetakePhoto() {
        if (photoBuffer.length > 0) {
            if (isTakingSecondPhoto) { // Si estaba por tomar la segunda y quiere retomar la primera
                photoBuffer.pop(); // Elimina la primera (si solo hay una) o la segunda si ya se tomó.
                                   // Este flujo necesita ser más preciso según la UX deseada.
                                   // Para simplificar, si hay 2, retoma la 2da. Si hay 1, retoma la 1ra.
                if (photoBuffer.length === 1 && (appConfig.takeTwoPhotos)) { // Si había 2, ahora hay 1. Retoma la 2da
                    isTakingSecondPhoto = true; // Sigue en modo de tomar la segunda
                    UIHandler.setPhotoPreview(photoBuffer[0]); // Muestra la primera
                } else { // Si solo había 1, o si no son 2 fotos, retoma la primera
                    photoBuffer = [];
                    isTakingSecondPhoto = false;
                }

            } else { // Estaba revisando la foto final (1 o 2) y quiere retomar todo
                photoBuffer = [];
                isTakingSecondPhoto = false;
            }
        }
        // Reiniciar la cámara para el SKU actual
        CameraHandler.stopCamera(); // Asegurarse que esté detenida
        startPhotoSession(); // Reinicia el proceso de foto para currentProcessingSKU
        UIHandler.setConfirmButtonState(false);
        UIHandler.setRetakeCancelButtonState(true, true); // Puede cancelar o retomar
    }

    function handleCancelPiece() {
        UIHandler.showMessageModal(
            "Omitir Pieza",
            `¿Está seguro que desea omitir la captura para ${currentProcessingSKU || 'la pieza actual'}? Las fotos no guardadas se perderán.`,
            () => { // Confirm
                resetCaptureState();
                UIHandler.focusBarcodeScanner();
            },
            null,
            true
        );
        // Ajustar texto del botón de confirmación para mayor claridad
        messageModalConfirmBtn.textContent = 'Sí, Omitir';
    }

    function handleSkipPiece() {
        // Esto se usa cuando el SKU no se encuentra y el usuario decide omitirlo.
        // O si el usuario quiere marcar un SKU del CSV como "omitido" sin foto.
        if (currentProcessingSKU) {
            UIHandler.showMessageModal(
                "Omitir Pieza",
                `¿Marcar ${currentProcessingSKU} como omitido (sin foto)?`,
                async () => {
                    // Opcionalmente, guardar este SKU en una lista de "omitidos" si se quiere diferenciar
                    // de los "pendientes" o "fotografiados". Por ahora, solo lo limpia.
                    console.log(`Pieza ${currentProcessingSKU} omitida.`);
                    await StorageHandler.markAsSkipped(currentProcessingSKU); // Implementar en StorageHandler
                    // Actualizar listas para reflejar el "omitido" si es necesario en UI.
                    // Por simplicidad, lo tratamos como si no se procesara.
                    resetCaptureState();
                    UIHandler.focusBarcodeScanner();
                }
            );
        } else {
            UIHandler.showMessage("No hay pieza activa para omitir.", "Info");
        }
    }

    function handleSkipSecondPhoto() {
        if (isTakingSecondPhoto && photoBuffer.length === 1) {
            isTakingSecondPhoto = false;
            CameraHandler.stopCamera();
            UIHandler.showCameraView(false);
            UIHandler.setConfirmButtonState(true);
            UIHandler.setPreviewButtonState(true);
            UIHandler.setRetakeCancelButtonState(true, true);
            UIHandler.setSkipSecondPhotoButtonState(false);
            UIHandler.setPhotoInstructions("Revise la foto. Confirme o retome.");
        }
    }

    function handleManualSkuEntry() {
        const sku = manualSkuInput.value.trim();
        if (sku) {
            handleBarcodeScanned(sku);
            manualSkuInput.value = '';
        }
    }

    async function handlePreviewPhoto() {
        if (!currentProcessingSKU || photoBuffer.length === 0) {
            UIHandler.showError("No hay foto para previsualizar.");
            return;
        }

        UIHandler.showLoading("Procesando previsualización...");
        try {
            let firstImage = photoBuffer[0];
            let secondImage = photoBuffer.length > 1 ? photoBuffer[1] : null;

            if (appConfig.enableBackgroundRemoval && appConfig.photoroomApiKey) {
                let firstBlob = await Utils.dataURLtoBlob(firstImage);
                firstBlob = await PhotoEditor.processPhoto(firstBlob, {
                    removeBackground: true,
                    photoroomApiKey: appConfig.photoroomApiKey,
                    applyWatermark: false
                });
                firstImage = await Utils.blobToDataURL(firstBlob);

                if (secondImage && appConfig.takeTwoPhotos) {
                    let secondBlob = await Utils.dataURLtoBlob(secondImage);
                    secondBlob = await PhotoEditor.processPhoto(secondBlob, {
                        removeBackground: true,
                        photoroomApiKey: appConfig.photoroomApiKey,
                        applyWatermark: false
                    });
                    secondImage = await Utils.blobToDataURL(secondBlob);
                }
            }

            if (secondImage && appConfig.takeTwoPhotos) {
                firstImage = await PhotoEditor.combineImages(firstImage, secondImage, appConfig.thumbnailPosition || 'top-right');
            }

            let processingBlob = await Utils.dataURLtoBlob(firstImage);
            processingBlob = await PhotoEditor.processPhoto(processingBlob, {
                removeBackground: false,
                photoroomApiKey: appConfig.photoroomApiKey,
                applyWatermark: appConfig.enableWatermark,
                watermarkSource: appConfig.watermarkDataUrl,
                watermarkPosition: appConfig.watermarkPosition || 'center',
                watermarkOpacity: appConfig.watermarkOpacity,
                watermarkScale: appConfig.watermarkScale
            });

            const previewDataUrl = await Utils.blobToDataURL(processingBlob);
            UIHandler.setPhotoPreview(previewDataUrl);
        } catch (err) {
            console.error('Error generando preview:', err);
            UIHandler.showError('Error generando preview');
        } finally {
            UIHandler.hideLoading();
        }
    }

function resetCaptureState() {
        CameraHandler.stopCamera();
        UIHandler.showCameraView(false);
        UIHandler.resetCaptureUI();
        currentProcessingSKU = null;
        currentStorageSKU = null;
        photoBuffer = [];
        isTakingSecondPhoto = false;
        barcodeScannerInput.value = ""; // Limpiar el input del escáner por si acaso
    }

    async function handleExportData() {
        UIHandler.showLoading("Preparando exportación...");
        let url, a;
        try {
            const photoRecords = await StorageHandler.getAllPhotoRecords();
            const catalog = await StorageHandler.getCSVData();
            const files = [];
            for (const rec of photoRecords) {
                files.push({ name: `photos/${rec.sku}.jpg`, blob: rec.photoBlob });
            }
            files.push({ name: 'catalog.json', blob: new Blob([JSON.stringify(catalog)], { type: 'application/json' }) });
            const zipBlob = await Utils.createZip(files);
            url = URL.createObjectURL(zipBlob);
            a = document.createElement('a');
            a.href = url;
            a.download = 'fotopieza_export.zip';
            document.body.appendChild(a);
            a.click();
        } catch (err) {
            console.error('Error exportando datos:', err);
            UIHandler.showError('Error al exportar datos');
            UIHandler.hideLoading();
            return;
        }
        UIHandler.hideLoading();

        // No borramos los datos hasta que el usuario confirme explícitamente que el zip
        // ya se guardó. Mantenemos el blob URL vivo hasta entonces para que la descarga no se rompa.
        UIHandler.showMessageModal(
            "Descarga iniciada",
            "Verifique que el archivo fotopieza_export.zip se guardó correctamente. SOLO DESPUÉS de confirmar la descarga, presione 'Borrar datos' para eliminar las fotos y el catálogo locales. Si no desea borrar nada, cierre este mensaje.",
            async () => {
                await StorageHandler.clearAllData();
                if (url) URL.revokeObjectURL(url);
                if (a) a.remove();
                location.reload();
            },
            () => {
                if (url) URL.revokeObjectURL(url);
                if (a) a.remove();
            },
            true
        );
        // Cambiar el texto del botón de confirmación
        if (messageModalConfirmBtn) {
            messageModalConfirmBtn.textContent = 'Borrar datos';
        }
    }

    async function handleClearList() {
        if (!confirm('¿Seguro que desea limpiar la lista de piezas?')) return;
        await StorageHandler.saveCSVData([]);
        productCatalog = [];
        photographedSKUs.clear();
        pendingSKUs.clear();
        UIHandler.updateAllLists(productCatalog, photographedSKUs, pendingSKUs);
        UIHandler.updateProgress(0, 0);
        UIHandler.setCSVStatus(false, 0);
        UIHandler.resetCaptureUI();
        UIHandler.showCaptureSection();
    }


    // --- ESTADO DE CONEXIÓN Y SINCRONIZACIÓN ---
    function updateNetworkStatus() {
        const online = navigator.onLine;
        UIHandler.setConnectionStatus(online);
        if (online) {
            console.log("Sistema Online. Iniciando sincronización automática si hay pendientes.");
            SyncHandler.startAutoSync(); // Intentará sincronizar lo pendiente
        } else {
            console.log("Sistema Offline.");
            // SyncHandler podría tener un método para pausar, si es necesario.
        }
    }

    /**
     * Registra el Service Worker.
     */
    function registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('service-worker.js')
                    .then(registration => {
                        console.log('ServiceWorker registrado con éxito con scope:', registration.scope);

                        // Botón de forzar actualización
                        const forceUpdateBtn = document.getElementById('forceUpdateBtn');
                        if (forceUpdateBtn) {
                            forceUpdateBtn.addEventListener('click', () => {
                                forceUpdateBtn.disabled = true;
                                forceUpdateBtn.textContent = 'Buscando...';
                                registration.update().then(() => {
                                    if (!registration.waiting) {
                                        UIHandler.showMessage('La app ya está actualizada.');
                                    }
                                    forceUpdateBtn.disabled = false;
                                    forceUpdateBtn.textContent = 'Buscar Actualización';
                                });
                            });
                        }

                        // Handlers primero, update() al final para evitar race condition
                        registration.onupdatefound = () => {
                            const installingWorker = registration.installing;
                            if (installingWorker == null) return;
                            installingWorker.onstatechange = () => {
                                if (installingWorker.state === 'installed') {
                                    if (navigator.serviceWorker.controller) {
                                        console.log('Nuevo contenido disponible, activando automáticamente...');
                                        installingWorker.postMessage({ type: 'SKIP_WAITING' });
                                    }
                                }
                            };
                        };

                        let refreshing = false;
                        navigator.serviceWorker.addEventListener('controllerchange', () => {
                            if (refreshing) return;
                            refreshing = true;
                            window.location.reload();
                        });

                        // Verificar actualizaciones — al final, después de todos los handlers
                        registration.update().catch(err => console.warn('SW update check falló:', err));
                    })
                    .catch(error => {
                        console.error('Fallo en el registro del ServiceWorker:', error);
                    });
            });
        } else {
            console.log('Service Worker no soportado en este navegador.');
        }
    }

    // --- Inicializar la App ---
    initializeApp();

}); // Fin DOMContentLoaded

// NOTA: UIHandler, ConfigManager, CameraHandler, StorageHandler, SyncHandler, CSVParser, PhotoEditor, BarcodeScannerHandler y Utils
// son objetos/módulos que se espera existan y tengan los métodos invocados.
// Su implementación se hará en archivos separados.
