// uiHandler.js - Módulo para manipular el DOM y actualizar la interfaz de usuario

const UIHandler = (() => {
    // --- Referencias a Elementos del DOM (se inicializarán en init) ---
    let elements = {};

    // --- Constantes ---
    const PLACEHOLDER_IMAGE_SRC = 'assets/images/placeholder-image.png'; // Asegúrate que esta ruta sea correcta

    /**
     * Inicializa el UIHandler obteniendo referencias a los elementos del DOM.
     * Debe llamarse una vez que el DOM esté listo.
     */
    function init() {
        elements = {
            // Configuración
            csvFileInput: document.getElementById('csvFile'),
            csvStatusDiv: document.getElementById('csvStatus'),
            cloudServiceSelect: document.getElementById('cloudService'),
            cloudApiServiceKeySection: document.getElementById('cloudApiServiceKeySection'),
            cloudApiKeyInput: document.getElementById('cloudApiKey'),
            ftpConfigSection: document.getElementById('ftpConfigSection'),
            ftpHostInput: document.getElementById('ftpHost'),
            ftpUserInput: document.getElementById('ftpUser'),
            ftpPasswordInput: document.getElementById('ftpPassword'),
            erpBaseUrlInput: document.getElementById('erpBaseUrl'),
            erpApiKeyInput: document.getElementById('erpApiKey'),
            downloadCatalogBtn: document.getElementById('downloadCatalogBtn'),
            erpStatusDiv: document.getElementById('erpStatus'),
            selectedServiceStatusDiv: document.getElementById('selectedServiceStatus'),
            watermarkFileInput: document.getElementById('watermarkFile'),
            watermarkPreviewImg: document.getElementById('watermarkPreview'),
            watermarkSettingsDiv: document.getElementById('watermarkSettings'),
            watermarkPositionSelect: document.getElementById('watermarkPosition'),
            watermarkScaleRange: document.getElementById('watermarkScale'),
            watermarkScaleValue: document.getElementById('watermarkScaleValue'),
            watermarkOpacityRange: document.getElementById('watermarkOpacity'),
            watermarkOpacityValue: document.getElementById('watermarkOpacityValue'),
            watermarkPreviewCanvas: document.getElementById('watermarkPreviewCanvas'),
            enableBgRemovalCheckbox: document.getElementById('enableBackgroundRemoval'),
            photoroomApiKeySection: document.getElementById('photoroomApiKeySection'),
            photoroomApiKeyInput: document.getElementById('photoroomApiKey'),
            enableWatermarkCheckbox: document.getElementById('enableWatermark'),
            takeTwoPhotosCheckbox: document.getElementById('takeTwoPhotos'),
            saveSettingsBtn: document.getElementById('saveSettingsBtn'),

            // Captura
            barcodeScannerInput: document.getElementById('barcodeScannerInput'),
            manualSkuInput: document.getElementById('manualSkuInput'),
            manualSkuBtn: document.getElementById('manualSkuBtn'),
            captureSection: document.getElementById('captureSection'),
            productInfoDiv: document.getElementById('productInfo'),
            currentSkuDisplay: document.getElementById('currentSkuDisplay'),
            productDescriptionDisplay: document.getElementById('productDescriptionDisplay'),
            upcDisplay: document.getElementById('upcDisplay'),
            upcDisplaySpan: document.querySelector('#upcDisplay span'), // Span dentro del p
            cameraArea: document.getElementById('cameraArea'),
            cameraFeed: document.getElementById('cameraFeed'),
            photoPreviewImg: document.getElementById('photoPreview'),
            takePhotoBtn: document.getElementById('takePhotoBtn'),
            photoCounterSpan: document.getElementById('photoCounter'),
            previewPhotoBtn: document.getElementById('previewPhotoBtn'),
            confirmPhotoBtn: document.getElementById('confirmPhotoBtn'),
            retakePhotoBtn: document.getElementById('retakePhotoBtn'),
            cancelPieceBtn: document.getElementById('cancelPieceBtn'),
            skipPieceBtn: document.getElementById('skipPieceBtn'),
            skipSecondPhotoBtn: document.getElementById('skipSecondPhotoBtn'),
            photoInstructionsDiv: document.getElementById('photoInstructions'),

            // Estado y Listas
            connectionStatusSpan: document.getElementById('connectionStatus'),
            forceSyncBtn: document.getElementById('forceSyncBtn'),
            syncStatusDiv: document.getElementById('syncStatus'),
            overallProgressBar: document.getElementById('overallProgress'),
            progressCountsDiv: document.getElementById('progressCounts'),
            photographedCountSpan: document.getElementById('photographedCount'),
            totalSkuCountSpan: document.getElementById('totalSkuCount'),
            pendingSkuListDiv: document.getElementById('pendingSkuList'),
            photographedSkuListDiv: document.getElementById('photographedSkuList'),
            pendingCountDisplay: document.getElementById('pendingCountDisplay'),
            photographedCountDisplay: document.getElementById('photographedCountDisplay'),

            toastContainer: document.getElementById('toastContainer'),

            // Modal
            messageModal: new bootstrap.Modal(document.getElementById('messageModal')), // Instancia del modal de Bootstrap
            messageModalTitle: document.getElementById('messageModalLabel'),
            messageModalBody: document.getElementById('messageModalBody'),
            messageModalConfirmBtn: document.getElementById('messageModalConfirmBtn'),

            // Loading Overlay (si se crea dinámicamente o se añade al HTML)
            loadingOverlay: null, // Se creará si no existe
            loadingMessage: null
        };
        _createLoadingOverlay(); // Crear el overlay de carga
        console.log("UIHandler inicializado y elementos DOM referenciados.");
    }

    function _createLoadingOverlay() {
        if (document.getElementById('loadingOverlay')) {
            elements.loadingOverlay = document.getElementById('loadingOverlay');
            elements.loadingMessage = document.getElementById('loadingMessage');
            return;
        }
        const overlay = document.createElement('div');
        overlay.id = 'loadingOverlay';
        overlay.className = 'hidden'; // Oculto por defecto
        overlay.innerHTML = `
            <div class="spinner-border text-light" role="status">
                <span class="visually-hidden">Cargando...</span>
            </div>
            <span id="loadingMessage" class="ms-3">Cargando...</span>
        `;
        document.body.appendChild(overlay);
        elements.loadingOverlay = overlay;
        elements.loadingMessage = document.getElementById('loadingMessage');
    }

    function _showToast(message, type = 'info', delay = 3000) {
        if (!elements.toastContainer) return;
        const toastEl = document.createElement('div');
        const bsType = type === 'error' ? 'danger' : type;
        toastEl.className = `toast align-items-center text-bg-${bsType} border-0`;
        toastEl.setAttribute('role', 'alert');
        toastEl.setAttribute('aria-live', 'assertive');
        toastEl.setAttribute('aria-atomic', 'true');
        toastEl.innerHTML = `<div class="d-flex"><div class="toast-body">${Utils.sanitizeHTML(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
        elements.toastContainer.appendChild(toastEl);
        const toast = new bootstrap.Toast(toastEl, { delay });
        toast.show();
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    }

    // --- Funciones de Feedback General ---
    function showLoading(message = "Cargando...") {
        if (elements.loadingOverlay) {
            elements.loadingMessage.textContent = message;
            elements.loadingOverlay.classList.remove('hidden');
            elements.loadingOverlay.style.display = 'flex'; // Asegurar display flex
        }
    }

    function hideLoading() {
        if (elements.loadingOverlay) {
            elements.loadingOverlay.classList.add('hidden');
            elements.loadingOverlay.style.display = 'none'; // Asegurar ocultación
        }
    }

    function showMessageModal(title, body, confirmCallback = null, cancelCallback = null, showConfirmBtn = false) {
        elements.messageModalTitle.textContent = title;
        elements.messageModalBody.innerHTML = Utils.sanitizeHTML(body); // Sanitizar HTML

        if (showConfirmBtn && typeof confirmCallback === 'function') {
            elements.messageModalConfirmBtn.style.display = 'inline-block';
            // Clonar y reemplazar para evitar múltiples listeners acumulados
            const newConfirmBtn = elements.messageModalConfirmBtn.cloneNode(true);
            elements.messageModalConfirmBtn.parentNode.replaceChild(newConfirmBtn, elements.messageModalConfirmBtn);
            elements.messageModalConfirmBtn = newConfirmBtn;

            elements.messageModalConfirmBtn.onclick = () => {
                confirmCallback();
                elements.messageModal.hide();
            };
        } else {
            elements.messageModalConfirmBtn.style.display = 'none';
        }
        // Configurar el botón de cerrar/cancelar del modal si hay un callback
        const closeButton = elements.messageModal._dialog.querySelector('.btn-secondary[data-bs-dismiss="modal"]');
        if (closeButton && typeof cancelCallback === 'function') {
             const newCloseButton = closeButton.cloneNode(true);
             closeButton.parentNode.replaceChild(newCloseButton, closeButton);
             newCloseButton.onclick = () => {
                cancelCallback();
                // elements.messageModal.hide(); // Bootstrap ya lo hace con data-bs-dismiss
             };
        }

        elements.messageModal.show();
    }

    function showMessage(message, title = "Información", type = "info") {
        _showToast(message, type);
    }

    function showError(message) {
        _showToast(message, 'error');
    }

    function showUpdateNotification(confirmCallback) {
        if (!elements.toastContainer) return;
        const toastEl = document.createElement('div');
        toastEl.className = 'toast align-items-center text-bg-info border-0';
        toastEl.setAttribute('role', 'alert');
        toastEl.setAttribute('aria-live', 'assertive');
        toastEl.setAttribute('aria-atomic', 'true');
        toastEl.innerHTML = `
            <div class="d-flex">
                <div class="toast-body">Nueva versión disponible.</div>
                <button type="button" class="btn btn-primary btn-sm me-2" id="toastUpdateBtn">Actualizar</button>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
            </div>`;
        elements.toastContainer.appendChild(toastEl);
        const toast = new bootstrap.Toast(toastEl, { autohide: false });
        toast.show();
        toastEl.querySelector('#toastUpdateBtn').addEventListener('click', () => {
            if (typeof confirmCallback === 'function') confirmCallback();
            toast.hide();
        });
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    }


    // --- Funciones de UI para Configuración ---
    function applySettingsToUI(config) {
        if (elements.cloudServiceSelect) elements.cloudServiceSelect.value = config.cloudService || 'none';
        if (elements.cloudApiKeyInput) elements.cloudApiKeyInput.value = config.cloudApiKey || '';
        if (elements.ftpHostInput) elements.ftpHostInput.value = config.ftpConfig?.host || '';
        if (elements.ftpUserInput) elements.ftpUserInput.value = config.ftpConfig?.user || '';
        if (elements.ftpPasswordInput) elements.ftpPasswordInput.value = config.ftpConfig?.pass || '';
        if (elements.erpBaseUrlInput) elements.erpBaseUrlInput.value = config.erpBaseUrl || '';
        if (elements.erpApiKeyInput) elements.erpApiKeyInput.value = config.erpApiKey || '';
        if (elements.enableBgRemovalCheckbox) elements.enableBgRemovalCheckbox.checked = !!config.enableBackgroundRemoval;
        if (elements.photoroomApiKeyInput) elements.photoroomApiKeyInput.value = config.photoroomApiKey || '';
        if (elements.enableWatermarkCheckbox) elements.enableWatermarkCheckbox.checked = !!config.enableWatermark;
        if (elements.takeTwoPhotosCheckbox) elements.takeTwoPhotosCheckbox.checked = !!config.takeTwoPhotos;
        setWatermarkPreview(config.watermarkDataUrl);
        if (elements.watermarkPositionSelect) elements.watermarkPositionSelect.value = config.watermarkPosition || 'center';
        if (elements.watermarkScaleRange) {
            elements.watermarkScaleRange.value = config.watermarkScale;
            if (elements.watermarkScaleValue) elements.watermarkScaleValue.textContent = config.watermarkScale;
        }
        if (elements.watermarkOpacityRange) {
            elements.watermarkOpacityRange.value = config.watermarkOpacity;
            if (elements.watermarkOpacityValue) elements.watermarkOpacityValue.textContent = config.watermarkOpacity;
        }

        updateCloudServiceUI(config.cloudService);
        updatePhotoroomUI(config.enableBackgroundRemoval);
        updateWatermarkUI(config.enableWatermark);
        drawWatermarkPreview(config.watermarkDataUrl, config.watermarkPosition, config.watermarkScale, config.watermarkOpacity);
    }

    function updateCloudServiceUI(serviceName) {
        elements.cloudApiServiceKeySection.style.display = (serviceName === 'gdrive' || serviceName === 'dropbox') ? 'block' : 'none';
        elements.ftpConfigSection.style.display = (serviceName === 'ftp') ? 'block' : 'none';
        elements.selectedServiceStatusDiv.textContent = `Servicio actual: ${serviceName === 'none' ? 'Ninguno' : serviceName.toUpperCase()}`;
    }

    function updatePhotoroomUI(isEnabled) {
        elements.photoroomApiKeySection.style.display = isEnabled ? 'block' : 'none';
    }

    function setErpStatus(message, type = 'info') {
        if (!elements.erpStatusDiv) return;
        elements.erpStatusDiv.textContent = message || '';
        elements.erpStatusDiv.classList.remove('text-success', 'text-danger', 'text-muted');
        if (type === 'success') elements.erpStatusDiv.classList.add('text-success');
        else if (type === 'error') elements.erpStatusDiv.classList.add('text-danger');
        else elements.erpStatusDiv.classList.add('text-muted');
    }

    function setCSVStatus(isLoaded, count = 0) {
        if (isLoaded) {
            elements.csvStatusDiv.textContent = `CSV Cargado: ${count} productos encontrados.`;
            elements.csvStatusDiv.classList.remove('text-danger');
            elements.csvStatusDiv.classList.add('text-success');
        } else {
            elements.csvStatusDiv.textContent = 'Estado: No cargado. Columnas: SKU, Descripción, UPC.';
            elements.csvStatusDiv.classList.remove('text-success');
            elements.csvStatusDiv.classList.add('text-danger');
        }
    }

    function setWatermarkPreview(dataUrl) {
        if (dataUrl) {
            elements.watermarkPreviewImg.src = dataUrl;
            elements.watermarkPreviewImg.style.display = 'block';
        } else {
            elements.watermarkPreviewImg.src = '#';
            elements.watermarkPreviewImg.style.display = 'none';
        }
    }

    function updateWatermarkUI(isEnabled) {
        if (elements.watermarkSettingsDiv) {
            elements.watermarkSettingsDiv.style.display = isEnabled ? 'block' : 'none';
        }
    }

    async function drawWatermarkPreview(dataUrl, position = 'center', scale = 0.15, opacity = 0.4) {
        const canvas = elements.watermarkPreviewCanvas;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const baseImg = new Image();
        baseImg.src = PLACEHOLDER_IMAGE_SRC;
        await baseImg.decode().catch(() => {});
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(baseImg, 0, 0, canvas.width, canvas.height);

        if (!dataUrl) return;

        const wmImg = new Image();
        wmImg.src = dataUrl;
        await wmImg.decode().catch(() => {});

        const padding = canvas.width * 0.02;
        const wmWidth = canvas.width * scale;
        const wmHeight = wmImg.naturalHeight * (wmWidth / (wmImg.naturalWidth || 1));

        let wmX, wmY;
        switch (position) {
            case 'top-left':
                wmX = padding; wmY = padding; break;
            case 'top-right':
                wmX = canvas.width - wmWidth - padding; wmY = padding; break;
            case 'bottom-left':
                wmX = padding; wmY = canvas.height - wmHeight - padding; break;
            case 'bottom-right':
                wmX = canvas.width - wmWidth - padding; wmY = canvas.height - wmHeight - padding; break;
            case 'center':
            default:
                wmX = (canvas.width - wmWidth) / 2; wmY = (canvas.height - wmHeight) / 2; break;
        }

        ctx.globalAlpha = opacity;
        ctx.drawImage(wmImg, wmX, wmY, wmWidth, wmHeight);
        ctx.globalAlpha = 1.0;
    }

    // --- Funciones de UI para Captura ---
    function showCaptureSection() {
        elements.captureSection.style.display = 'block';
    }
    function hideCaptureSection() {
        elements.captureSection.style.display = 'none';
    }

    function focusBarcodeScanner() {
        if (elements.barcodeScannerInput) {
            elements.barcodeScannerInput.focus();
            elements.barcodeScannerInput.value = ''; // Limpiar por si acaso
        }
    }

    function focusManualSkuInput() {
        if (elements.manualSkuInput) {
            elements.manualSkuInput.value = '';
            elements.manualSkuInput.focus();
        }
    }

    function displayProductInfo(sku, description, upc) {
        elements.currentSkuDisplay.textContent = sku || '---';
        elements.productDescriptionDisplay.innerHTML = description ? Utils.sanitizeHTML(description) : '<em>Descripción no disponible</em>';
        if (upc && elements.upcDisplaySpan) {
            elements.upcDisplaySpan.textContent = upc;
            elements.upcDisplay.style.display = 'block';
        } else {
            elements.upcDisplay.style.display = 'none';
        }
    }

    function clearProductInfo() {
        displayProductInfo('---', 'Esperando escaneo...', '');
        elements.photoPreviewImg.src = PLACEHOLDER_IMAGE_SRC;
    }

    function showCameraView(showVideo) {
        elements.cameraFeed.style.display = showVideo ? 'block' : 'none';
        elements.photoPreviewImg.style.display = showVideo ? 'none' : 'block';
    }

    function setPhotoPreview(imageDataUrl) {
        elements.photoPreviewImg.src = imageDataUrl || PLACEHOLDER_IMAGE_SRC;
    }

    function setTakePhotoButtonState(visible, photoNumber = 0) {
        elements.takePhotoBtn.style.display = visible ? 'inline-block' : 'none';
        if (visible && photoNumber > 0) {
            elements.photoCounterSpan.textContent = `(${photoNumber})`;
        } else {
            elements.photoCounterSpan.textContent = '';
        }
    }

    function setConfirmButtonState(visible) {
        elements.confirmPhotoBtn.style.display = visible ? 'inline-block' : 'none';
    }

    function setPreviewButtonState(visible) {
        elements.previewPhotoBtn.style.display = visible ? 'inline-block' : 'none';
    }

    function setRetakeCancelButtonState(retakeVisible, cancelVisible, skipBtnVisible = false) {
        elements.retakePhotoBtn.style.display = retakeVisible ? 'inline-block' : 'none';
        elements.cancelPieceBtn.style.display = cancelVisible ? 'inline-block' : 'none';
        elements.skipPieceBtn.style.display = skipBtnVisible ? 'inline-block' : 'none'; // Para el caso "No encontrado"
    }

    function setSkipSecondPhotoButtonState(visible) {
        if (elements.skipSecondPhotoBtn) {
            elements.skipSecondPhotoBtn.style.display = visible ? 'inline-block' : 'none';
        }
    }

    function setPhotoInstructions(text) {
        elements.photoInstructionsDiv.textContent = text;
    }

    function resetCaptureUI() {
        clearProductInfo();
        setPhotoPreview(PLACEHOLDER_IMAGE_SRC);
        showCameraView(false); // Mostrar placeholder
        setTakePhotoButtonState(false);
        setConfirmButtonState(false);
        setPreviewButtonState(false);
        setRetakeCancelButtonState(false, false, false);
        setSkipSecondPhotoButtonState(false);
        setPhotoInstructions('Escanee el código de barras de la pieza para comenzar.');
    }

    function showProductNotFound(sku, continueCallback, skipCallback) {
        showMessageModal(
            "Producto No Encontrado",
            `El SKU "${Utils.sanitizeHTML(sku)}" no se encuentra en el catálogo cargado. ¿Desea continuar y tomar la foto de todas formas o saltar esta pieza?`,
            () => { // Confirmar (Continuar)
                if(continueCallback) continueCallback();
            },
            () => { // Cancelar (Omitir)
                if(skipCallback) skipCallback();
                resetCaptureUI(); // Limpiar UI ya que se omite
            },
            true // Mostrar botón de confirmar (que será "Continuar")
        );
        // Cambiar texto del botón de confirmar si es necesario
        elements.messageModalConfirmBtn.textContent = 'Continuar Igualmente';
    }


    // --- Funciones de UI para Estado y Listas ---
    function setConnectionStatus(isOnline) {
        elements.connectionStatusSpan.textContent = isOnline ? 'Online' : 'Offline';
        elements.connectionStatusSpan.classList.toggle('bg-success', isOnline);
        elements.connectionStatusSpan.classList.toggle('bg-danger', !isOnline);
        elements.forceSyncBtn.disabled = !isOnline; // Deshabilitar si está offline
    }

    function updateSyncStatus(message) {
        elements.syncStatusDiv.textContent = `Sincronización: ${message}`;
    }

    function updateProgress(photographedCount, totalCount) {
        const percentage = totalCount > 0 ? Math.round((photographedCount / totalCount) * 100) : 0;
        elements.overallProgressBar.style.width = `${percentage}%`;
        elements.overallProgressBar.textContent = `${percentage}%`;
        elements.overallProgressBar.setAttribute('aria-valuenow', percentage);
        elements.photographedCountSpan.textContent = photographedCount;
        elements.totalSkuCountSpan.textContent = totalCount;
    }

    function updateAllLists(productCatalog = [], photographedSKUsSet = new Set(), pendingSKUsSet = new Set()) {
        _renderList(elements.pendingSkuListDiv, pendingSKUsSet, productCatalog, false);
        _renderList(elements.photographedSkuListDiv, photographedSKUsSet, productCatalog, true);
        elements.pendingCountDisplay.textContent = pendingSKUsSet.size;
        elements.photographedCountDisplay.textContent = photographedSKUsSet.size;
    }

    function _renderList(listElement, skuSet, productCatalog, isPhotographedList) {
        listElement.innerHTML = ''; // Limpiar lista existente
        if (skuSet.size === 0) {
            const li = document.createElement('li');
            li.className = 'list-group-item text-muted';
            li.textContent = isPhotographedList ? 'Ninguna pieza fotografiada aún.' : 'Todas las piezas fotografiadas o ninguna cargada.';
            listElement.appendChild(li);
            return;
        }

        // Crear un mapa del catálogo para búsqueda rápida de descripciones
        const catalogMap = new Map(productCatalog.map(p => [p.sku, p.description]));

        skuSet.forEach(sku => {
            const description = catalogMap.get(sku) || 'Descripción no disponible';
            const li = document.createElement('li');
            li.className = `list-group-item ${isPhotographedList ? 'list-group-item-success sku-item-photographed' : 'sku-item-pending'}`;
            
            let content = `<strong>${Utils.sanitizeHTML(sku)}</strong> - ${Utils.sanitizeHTML(description)}`;
            
            // Si es la lista de fotografiados, podríamos intentar mostrar un thumbnail si lo tuviéramos
            // Por ahora, solo el texto. En app.js, `addPhotoToPhotographedList` podría manejar thumbnails.
            // O, si `StorageHandler` puede dar un thumbnail rápido, se podría cargar aquí.

            li.innerHTML = content;
            listElement.appendChild(li);
        });
    }

    // Esta función podría usarse si se quiere añadir dinámicamente sin redibujar todo,
    // pero `updateAllLists` es más simple de mantener para este caso.
    function addPhotoToPhotographedList(sku, description, thumbnailUrl) {
        const li = document.createElement('li');
        li.className = 'list-group-item list-group-item-success sku-item-photographed';
        let content = `<strong>${Utils.sanitizeHTML(sku)}</strong> - ${Utils.sanitizeHTML(description)}`;
        if (thumbnailUrl) {
            content += `<img src="${thumbnailUrl}" class="float-end" alt="Miniatura ${sku}" style="max-height:30px; border: 1px solid #ddd;">`;
        }
        li.innerHTML = content;

        // Remover el "Ninguna pieza fotografiada" si es el primer item
        const firstItem = elements.photographedSkuListDiv.querySelector('.text-muted');
        if (firstItem) firstItem.remove();

        elements.photographedSkuListDiv.prepend(li); // Añadir al inicio
        elements.photographedCountDisplay.textContent = parseInt(elements.photographedCountDisplay.textContent || '0') + 1;
    }


    // Exponer la interfaz pública del módulo
    // Asegurarse de llamar a init() desde app.js después de DOMContentLoaded
    return {
        init,
        showLoading,
        hideLoading,
        showMessageModal,
        showMessage,
        showError,
        applySettingsToUI,
        updateCloudServiceUI,
        updatePhotoroomUI,
        setCSVStatus,
        setErpStatus,
        setWatermarkPreview,
        showCaptureSection,
        hideCaptureSection,
        focusBarcodeScanner,
        focusManualSkuInput,
        displayProductInfo,
        clearProductInfo,
        showCameraView,
        setPhotoPreview,
        setTakePhotoButtonState,
        setConfirmButtonState,
        setPreviewButtonState,
        setRetakeCancelButtonState,
        setSkipSecondPhotoButtonState,
        setPhotoInstructions,
        resetCaptureUI,
        showProductNotFound,
        setConnectionStatus,
        updateSyncStatus,
        updateProgress,
        updateAllLists,
        addPhotoToPhotographedList,
        showUpdateNotification,
        updateWatermarkUI,
        drawWatermarkPreview
    };
})();
