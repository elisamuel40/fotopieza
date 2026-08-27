// cameraPage.js - Camera page orchestration

document.addEventListener('DOMContentLoaded', () => {
    Navbar.render();
    UICommon.init();

    // --- DOM references ---
    const barcodeScannerInput = document.getElementById('barcodeScannerInput');
    const manualSkuInput = document.getElementById('manualSkuInput');
    const manualSkuBtn = document.getElementById('manualSkuBtn');
    const productInfoBar = document.getElementById('productInfoBar');
    const currentSkuDisplay = document.getElementById('currentSkuDisplay');
    const productDescriptionDisplay = document.getElementById('productDescriptionDisplay');
    const upcDisplay = document.getElementById('upcDisplay');
    const cameraFeed = document.getElementById('cameraFeed');
    const photoPreviewImg = document.getElementById('photoPreview');
    const photoCanvas = document.getElementById('photoCanvas');
    const takePhotoBtn = document.getElementById('takePhotoBtn');
    const photoCounterSpan = document.getElementById('photoCounter');
    const previewPhotoBtn = document.getElementById('previewPhotoBtn');
    const confirmPhotoBtn = document.getElementById('confirmPhotoBtn');
    const retakePhotoBtn = document.getElementById('retakePhotoBtn');
    const cancelPieceBtn = document.getElementById('cancelPieceBtn');
    const skipPieceBtn = document.getElementById('skipPieceBtn');
    const skipSecondPhotoBtn = document.getElementById('skipSecondPhotoBtn');
    const photoInstructionsDiv = document.getElementById('photoInstructions');

    // --- App state ---
    let appConfig = {};
    let productCatalog = [];
    let currentProcessingSKU = null;
    let currentStorageSKU = null;
    let photoBuffer = [];
    let isTakingSecondPhoto = false;
    let photographedSKUs = new Set();
    let processedPhotoCache = null; // { sources: [...photoBuffer], blob } del ultimo preview/guardado

    const PLACEHOLDER_SRC = 'assets/images/placeholder-image.svg';

    // --- Initialize ---
    async function init() {
        UICommon.showLoading("Cargando...");

        appConfig = await ConfigManager.loadSettings();

        const storedCatalog = await StorageHandler.getCSVData();
        if (storedCatalog && storedCatalog.length > 0) {
            productCatalog = storedCatalog;
            CSVParser.loadCSVToMemory(productCatalog);
        }

        const storedPhotographed = await StorageHandler.getAllPhotographedSKUs();
        photographedSKUs = new Set(storedPhotographed);

        CameraHandler.init(cameraFeed, photoCanvas, handlePhotoTaken);
        BarcodeScannerHandler.init(barcodeScannerInput, handleBarcodeScanned);
        SyncHandler.init(appConfig, (msg) => console.log('Sync:', msg));

        setupEventListeners();

        if (navigator.onLine) {
            SyncHandler.startAutoSync();
        }
        window.addEventListener('online', () => SyncHandler.startAutoSync());

        UICommon.hideLoading();
        focusBarcodeScanner();
        UICommon.registerServiceWorker();
    }

    function setupEventListeners() {
        takePhotoBtn.addEventListener('click', () => CameraHandler.takePhoto());
        previewPhotoBtn.addEventListener('click', handlePreviewPhoto);
        confirmPhotoBtn.addEventListener('click', handleConfirmAndSavePhoto);
        retakePhotoBtn.addEventListener('click', handleRetakePhoto);
        cancelPieceBtn.addEventListener('click', handleCancelPiece);
        skipPieceBtn.addEventListener('click', handleSkipPiece);
        skipSecondPhotoBtn.addEventListener('click', handleSkipSecondPhoto);
        manualSkuBtn.addEventListener('click', handleManualSkuEntry);
        manualSkuInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); handleManualSkuEntry(); }
        });
    }

    // --- UI helpers (camera-specific) ---
    function focusBarcodeScanner() {
        if (barcodeScannerInput) { barcodeScannerInput.focus(); barcodeScannerInput.value = ''; }
    }
    function focusManualSkuInput() {
        if (manualSkuInput) { manualSkuInput.value = ''; manualSkuInput.focus(); }
    }
    function displayProductInfo(sku, description, upc) {
        currentSkuDisplay.textContent = sku || '---';
        productDescriptionDisplay.innerHTML = description ? Utils.sanitizeHTML(description) : '';
        if (upc) {
            const upcSpan = upcDisplay.querySelector('span');
            if (upcSpan) upcSpan.textContent = upc;
            upcDisplay.style.display = 'inline';
        } else {
            upcDisplay.style.display = 'none';
        }
        productInfoBar.style.display = 'flex';
    }
    function showCameraView(showVideo) {
        cameraFeed.style.display = showVideo ? 'block' : 'none';
        photoPreviewImg.style.display = showVideo ? 'none' : 'block';
    }
    function setPhotoPreview(src) {
        photoPreviewImg.src = src || PLACEHOLDER_SRC;
    }
    function setButtonVisible(btn, visible) {
        btn.style.display = visible ? 'inline-block' : 'none';
    }

    function resetCaptureUI() {
        CameraHandler.stopCamera();
        showCameraView(false);
        setPhotoPreview(PLACEHOLDER_SRC);
        productInfoBar.style.display = 'none';
        currentSkuDisplay.textContent = '---';
        productDescriptionDisplay.innerHTML = '';
        [takePhotoBtn, previewPhotoBtn, confirmPhotoBtn, retakePhotoBtn, cancelPieceBtn, skipPieceBtn, skipSecondPhotoBtn].forEach(b => setButtonVisible(b, false));
        photoInstructionsDiv.textContent = 'Escanee el codigo de barras para comenzar.';
        photoCounterSpan.textContent = '';
        currentProcessingSKU = null;
        currentStorageSKU = null;
        photoBuffer = [];
        processedPhotoCache = null;
        isTakingSecondPhoto = false;
        barcodeScannerInput.value = '';
    }

    // --- Barcode / SKU handling ---
    async function handleBarcodeScanned(scannedSku) {
        if (currentProcessingSKU) {
            UICommon.showMessage("Ya hay una pieza en proceso.", "Advertencia", "warning");
            focusBarcodeScanner();
            return;
        }
        currentProcessingSKU = scannedSku.trim().toUpperCase();
        currentStorageSKU = currentProcessingSKU;

        let product = null;
        if (productCatalog.length > 0) {
            product = CSVParser.findByCode(currentProcessingSKU) || productCatalog.find(p => p.sku === currentProcessingSKU);
        }

        if (product) {
            currentStorageSKU = product.sku;
            const upcsDisplay = (product.upcs || []).join(', ');
            if (photographedSKUs.has(product.sku)) {
                UICommon.showMessageModal(
                    "Pieza ya Fotografiada",
                    `El SKU ${product.sku} ya tiene una foto. Desea tomarla de nuevo?`,
                    () => { displayProductInfo(product.sku, product.description, upcsDisplay); startPhotoSession(); },
                    () => { resetCaptureUI(); },
                    true
                );
                const btn = UICommon.getConfirmBtn();
                if (btn) btn.textContent = 'Reemplazar';
                return;
            }
            displayProductInfo(product.sku, product.description, upcsDisplay);
        } else {
            UICommon.showMessageModal(
                "SKU no encontrado",
                `El SKU ${currentProcessingSKU} no esta en el catalogo. Desea agregarlo?`,
                () => {
                    const newProduct = { sku: currentProcessingSKU, description: 'AGREGADO MANUALMENTE', upcs: [] };
                    productCatalog.push(newProduct);
                    currentStorageSKU = currentProcessingSKU;
                    displayProductInfo(currentProcessingSKU, newProduct.description, "");
                    startPhotoSession();
                },
                () => {
                    currentStorageSKU = currentProcessingSKU;
                    displayProductInfo(currentProcessingSKU, 'DESCRIPCION DESCONOCIDA', "");
                    startPhotoSession();
                },
                true
            );
            const btn = UICommon.getConfirmBtn();
            if (btn) btn.textContent = 'Si, agregar SKU';
            return;
        }
        startPhotoSession();
        focusBarcodeScanner();
    }

    function handleManualSkuEntry() {
        const sku = manualSkuInput.value.trim();
        if (sku) { handleBarcodeScanned(sku); manualSkuInput.value = ''; }
    }

    // --- Photo capture flow ---
    function startPhotoSession() {
        photoBuffer = [];
        isTakingSecondPhoto = false;
        setButtonVisible(previewPhotoBtn, false);
        setButtonVisible(skipSecondPhotoBtn, false);
        showCameraView(true);
        CameraHandler.startCamera()
            .then(() => {
                setButtonVisible(takePhotoBtn, true);
                photoCounterSpan.textContent = '(1)';
                photoInstructionsDiv.textContent = "Tome la primera foto de la pieza.";
            })
            .catch(error => {
                UICommon.showError("No se pudo acceder a la camara.");
                resetCaptureUI();
            });
    }

    function handlePhotoTaken(imageDataUrl) {
        photoBuffer.push(imageDataUrl);
        setPhotoPreview(imageDataUrl);
        setButtonVisible(takePhotoBtn, false);

        const photosToTake = appConfig.takeTwoPhotos ? 2 : 1;
        if (photoBuffer.length < photosToTake) {
            isTakingSecondPhoto = true;
            setButtonVisible(takePhotoBtn, true);
            photoCounterSpan.textContent = '(2)';
            photoInstructionsDiv.textContent = "Tome la segunda foto (miniatura).";
            setButtonVisible(retakePhotoBtn, true);
            setButtonVisible(skipSecondPhotoBtn, true);
        } else {
            CameraHandler.stopCamera();
            showCameraView(false);
            setButtonVisible(confirmPhotoBtn, true);
            setButtonVisible(previewPhotoBtn, true);
            setButtonVisible(skipSecondPhotoBtn, false);
            setButtonVisible(retakePhotoBtn, true);
            setButtonVisible(cancelPieceBtn, true);
            photoInstructionsDiv.textContent = "Revise la(s) foto(s). Confirme o retome.";
        }
    }

    // --- Photo processing pipeline (compartido por preview y guardar) ---

    function isProcessedCacheValid() {
        return !!processedPhotoCache
            && processedPhotoCache.sources.length === photoBuffer.length
            && processedPhotoCache.sources.every((src, i) => src === photoBuffer[i]);
    }

    // Quita el fondo de una foto (DataURL) y la devuelve aplanada sobre blanco como DataURL JPEG.
    // Si la API falla, avisa con un toast y devuelve la foto original: nunca bloquea el guardado.
    async function removeBackgroundDataUrl(dataUrl) {
        const provider = appConfig.bgRemovalProvider || 'myhandy';
        const apiKey = provider === 'photoroom' ? appConfig.photoroomApiKey : appConfig.myhandyApiKey;
        try {
            const sourceBlob = await Utils.dataURLtoBlob(dataUrl);
            const pngBlob = await PhotoEditor.removeBackground(sourceBlob, { provider, apiKey });
            const flatBlob = await PhotoEditor.processPhoto(pngBlob);
            return { dataUrl: await Utils.blobToDataURL(flatBlob), ok: true };
        } catch (error) {
            console.warn('Remocion de fondo omitida:', error);
            UICommon.showToast(`No se pudo quitar el fondo: ${error.message}. Se usa la foto original.`, 'warning', 6000);
            return { dataUrl, ok: false };
        }
    }

    // Pipeline completo: [quitar fondo] -> [combinar miniatura] -> [watermark] -> JPEG.
    // Reutiliza el resultado del preview al guardar para no repetir llamadas a la API
    // (el gateway limita a 10 por minuto).
    async function buildProcessedPhoto() {
        if (isProcessedCacheValid()) return processedPhotoCache.blob;

        const sources = [...photoBuffer];
        let firstImage = sources[0];
        let secondImage = sources.length > 1 && appConfig.takeTwoPhotos ? sources[1] : null;
        let bgFailures = 0;

        if (appConfig.enableBackgroundRemoval) {
            const first = await removeBackgroundDataUrl(firstImage);
            firstImage = first.dataUrl;
            if (!first.ok) bgFailures++;
            if (secondImage) {
                const second = await removeBackgroundDataUrl(secondImage);
                secondImage = second.dataUrl;
                if (!second.ok) bgFailures++;
            }
        }

        if (secondImage) {
            firstImage = await PhotoEditor.combineImages(firstImage, secondImage, {
                position: appConfig.thumbnailPosition || 'top-right'
            });
        }

        const blob = await PhotoEditor.processPhoto(await Utils.dataURLtoBlob(firstImage), {
            applyWatermark: appConfig.enableWatermark, watermarkSource: appConfig.watermarkDataUrl,
            watermarkPosition: appConfig.watermarkPosition || 'center',
            watermarkOpacity: appConfig.watermarkOpacity, watermarkScale: appConfig.watermarkScale
        });

        // Solo se cachea si todo salio bien; si fallo la API, guardar volvera a intentarlo.
        processedPhotoCache = bgFailures === 0 ? { sources, blob } : null;
        return blob;
    }

    async function handleConfirmAndSavePhoto() {
        if (!currentProcessingSKU || !currentStorageSKU || photoBuffer.length === 0) {
            UICommon.showError("No hay foto para guardar.");
            return;
        }
        UICommon.showLoading("Procesando y guardando...");
        try {
            const processedBlob = await buildProcessedPhoto();
            const storageSku = currentStorageSKU;
            const displaySku = currentProcessingSKU;
            const fileName = `${storageSku}.jpg`;
            await StorageHandler.savePhoto(storageSku, fileName, processedBlob);
            photographedSKUs.add(storageSku);

            UICommon.showMessage(`${displaySku} guardado como ${fileName}.`, "Exito", "success");
            resetCaptureUI();
            SyncHandler.addToSyncQueue(storageSku, fileName);
        } catch (error) {
            console.error('Error al guardar la foto:', error);
            UICommon.showError(`Error al guardar: ${error.message}`);
        } finally {
            UICommon.hideLoading();
            focusManualSkuInput();
        }
    }

    async function handlePreviewPhoto() {
        if (!currentProcessingSKU || photoBuffer.length === 0) { UICommon.showError("No hay foto para previsualizar."); return; }
        UICommon.showLoading("Procesando previsualizacion...");
        try {
            const processedBlob = await buildProcessedPhoto();
            setPhotoPreview(await Utils.blobToDataURL(processedBlob));
        } catch (err) {
            console.error('Error generando preview:', err);
            UICommon.showError('Error generando preview');
        } finally {
            UICommon.hideLoading();
        }
    }

    function handleRetakePhoto() {
        if (photoBuffer.length > 0) {
            if (isTakingSecondPhoto) {
                photoBuffer.pop();
                if (photoBuffer.length === 1 && appConfig.takeTwoPhotos) {
                    isTakingSecondPhoto = true;
                    setPhotoPreview(photoBuffer[0]);
                } else {
                    photoBuffer = [];
                    isTakingSecondPhoto = false;
                }
            } else {
                photoBuffer = [];
                isTakingSecondPhoto = false;
            }
        }
        CameraHandler.stopCamera();
        startPhotoSession();
        setButtonVisible(confirmPhotoBtn, false);
    }

    function handleCancelPiece() {
        UICommon.showMessageModal("Omitir Pieza",
            `Desea omitir la captura para ${currentProcessingSKU || 'la pieza actual'}?`,
            () => { resetCaptureUI(); focusBarcodeScanner(); }, null, true);
        const btn = UICommon.getConfirmBtn();
        if (btn) btn.textContent = 'Si, Omitir';
    }

    function handleSkipPiece() {
        if (currentProcessingSKU) {
            UICommon.showMessageModal("Omitir Pieza",
                `Marcar ${currentProcessingSKU} como omitido?`,
                async () => {
                    await StorageHandler.markAsSkipped(currentProcessingSKU);
                    resetCaptureUI(); focusBarcodeScanner();
                });
        }
    }

    function handleSkipSecondPhoto() {
        if (isTakingSecondPhoto && photoBuffer.length === 1) {
            isTakingSecondPhoto = false;
            CameraHandler.stopCamera();
            showCameraView(false);
            setButtonVisible(confirmPhotoBtn, true);
            setButtonVisible(previewPhotoBtn, true);
            setButtonVisible(retakePhotoBtn, true);
            setButtonVisible(cancelPieceBtn, true);
            setButtonVisible(skipSecondPhotoBtn, false);
            photoInstructionsDiv.textContent = "Revise la foto. Confirme o retome.";
        }
    }

    // --- Start ---
    init();
});
