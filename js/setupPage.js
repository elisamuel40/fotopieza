// setupPage.js - Setup/configuration page orchestration

document.addEventListener('DOMContentLoaded', () => {
    Navbar.render();
    UICommon.init();

    // --- DOM references ---
    const csvFileInput = document.getElementById('csvFile');
    const csvStatusDiv = document.getElementById('csvStatus');
    const erpBaseUrlInput = document.getElementById('erpBaseUrl');
    const erpApiKeyInput = document.getElementById('erpApiKey');
    const downloadCatalogBtn = document.getElementById('downloadCatalogBtn');
    const erpStatusDiv = document.getElementById('erpStatus');
    const cloudServiceSelect = document.getElementById('cloudService');
    const cloudApiServiceKeySection = document.getElementById('cloudApiServiceKeySection');
    const cloudApiKeyInput = document.getElementById('cloudApiKey');
    const ftpConfigSection = document.getElementById('ftpConfigSection');
    const ftpHostInput = document.getElementById('ftpHost');
    const ftpUserInput = document.getElementById('ftpUser');
    const ftpPasswordInput = document.getElementById('ftpPassword');
    const selectedServiceStatusDiv = document.getElementById('selectedServiceStatus');
    const enableWatermarkCheckbox = document.getElementById('enableWatermark');
    const watermarkSettingsDiv = document.getElementById('watermarkSettings');
    const watermarkFileInput = document.getElementById('watermarkFile');
    const watermarkPreviewImg = document.getElementById('watermarkPreview');
    const watermarkPositionSelect = document.getElementById('watermarkPosition');
    const watermarkScaleRange = document.getElementById('watermarkScale');
    const watermarkScaleValue = document.getElementById('watermarkScaleValue');
    const watermarkOpacityRange = document.getElementById('watermarkOpacity');
    const watermarkOpacityValue = document.getElementById('watermarkOpacityValue');
    const watermarkPreviewCanvas = document.getElementById('watermarkPreviewCanvas');
    const enableBgRemovalCheckbox = document.getElementById('enableBackgroundRemoval');
    const bgRemovalSettingsDiv = document.getElementById('bgRemovalSettings');
    const bgRemovalProviderSelect = document.getElementById('bgRemovalProvider');
    const bgApiKeyLabel = document.getElementById('bgApiKeyLabel');
    const bgApiKeyInput = document.getElementById('bgApiKey');
    const bgApiKeyHelp = document.getElementById('bgApiKeyHelp');
    const takeTwoPhotosCheckbox = document.getElementById('takeTwoPhotos');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    const resetSettingsBtn = document.getElementById('resetSettingsBtn');

    const PLACEHOLDER_IMAGE_SRC = 'assets/images/placeholder-image.png';
    const BG_PROVIDER_UI = {
        myhandy: {
            label: 'API Key de myhandy.tools (opcional):',
            placeholder: 'Vacio = usar la key del servidor',
            help: 'Si se deja vacio, se usa la key configurada en el servidor de fotopieza.'
        },
        photoroom: {
            label: 'Photoroom API Key:',
            placeholder: 'API Key de Photoroom',
            help: 'Obligatoria para usar Photoroom.'
        }
    };
    let appConfig = {};
    // Keys por proveedor; el campo de texto muestra la del proveedor seleccionado.
    let bgApiKeys = { myhandy: '', photoroom: '' };
    let bgCurrentProvider = 'myhandy';

    async function init() {
        UICommon.showLoading("Cargando configuracion...");
        appConfig = await ConfigManager.loadSettings();
        applySettingsToUI(appConfig);
        setupEventListeners();
        UICommon.hideLoading();
        UICommon.registerServiceWorker();

        // Show catalog count if loaded
        const catalog = await StorageHandler.getCSVData();
        if (catalog && catalog.length > 0) {
            setCSVStatus(true, catalog.length);
        }
    }

    function setupEventListeners() {
        csvFileInput.addEventListener('change', handleCSVFileSelect);
        downloadCatalogBtn.addEventListener('click', handleDownloadCatalogFromERP);
        cloudServiceSelect.addEventListener('change', () => updateCloudServiceUI(cloudServiceSelect.value));
        enableBgRemovalCheckbox.addEventListener('change', () => {
            bgRemovalSettingsDiv.style.display = enableBgRemovalCheckbox.checked ? 'block' : 'none';
        });
        bgRemovalProviderSelect.addEventListener('change', () => {
            bgApiKeys[bgCurrentProvider] = bgApiKeyInput.value.trim();
            bgCurrentProvider = bgRemovalProviderSelect.value;
            applyBgProviderUI(bgCurrentProvider);
        });
        enableWatermarkCheckbox.addEventListener('change', () => {
            watermarkSettingsDiv.style.display = enableWatermarkCheckbox.checked ? 'block' : 'none';
            if (enableWatermarkCheckbox.checked) drawWatermarkPreview();
        });
        watermarkFileInput.addEventListener('change', handleWatermarkFileSelect);
        watermarkPositionSelect.addEventListener('change', () => drawWatermarkPreview());
        watermarkScaleRange.addEventListener('input', () => {
            watermarkScaleValue.textContent = watermarkScaleRange.value;
            drawWatermarkPreview();
        });
        watermarkOpacityRange.addEventListener('input', () => {
            watermarkOpacityValue.textContent = watermarkOpacityRange.value;
            drawWatermarkPreview();
        });
        saveSettingsBtn.addEventListener('click', saveCurrentSettings);
        resetSettingsBtn.addEventListener('click', async () => {
            UICommon.showMessageModal("Restablecer", "Restablecer toda la configuracion a valores por defecto?",
                async () => {
                    await ConfigManager.resetSettings();
                    appConfig = await ConfigManager.loadSettings();
                    applySettingsToUI(appConfig);
                    UICommon.showMessage("Configuracion restablecida.", "Info", "info");
                }, null, true);
        });
    }

    // --- UI functions ---
    function applySettingsToUI(config) {
        cloudServiceSelect.value = config.cloudService || 'none';
        cloudApiKeyInput.value = config.cloudApiKey || '';
        ftpHostInput.value = config.ftpConfig?.host || '';
        ftpUserInput.value = config.ftpConfig?.user || '';
        ftpPasswordInput.value = config.ftpConfig?.pass || '';
        erpBaseUrlInput.value = config.erpBaseUrl || '';
        erpApiKeyInput.value = config.erpApiKey || '';
        enableBgRemovalCheckbox.checked = !!config.enableBackgroundRemoval;
        bgApiKeys = { myhandy: config.myhandyApiKey || '', photoroom: config.photoroomApiKey || '' };
        bgCurrentProvider = BG_PROVIDER_UI[config.bgRemovalProvider] ? config.bgRemovalProvider : 'myhandy';
        bgRemovalProviderSelect.value = bgCurrentProvider;
        applyBgProviderUI(bgCurrentProvider);
        enableWatermarkCheckbox.checked = !!config.enableWatermark;
        takeTwoPhotosCheckbox.checked = !!config.takeTwoPhotos;
        if (config.watermarkDataUrl) {
            watermarkPreviewImg.src = config.watermarkDataUrl;
            watermarkPreviewImg.style.display = 'block';
        }
        watermarkPositionSelect.value = config.watermarkPosition || 'center';
        watermarkScaleRange.value = config.watermarkScale || 0.15;
        watermarkScaleValue.textContent = config.watermarkScale || 0.15;
        watermarkOpacityRange.value = config.watermarkOpacity || 0.4;
        watermarkOpacityValue.textContent = config.watermarkOpacity || 0.4;

        updateCloudServiceUI(config.cloudService);
        bgRemovalSettingsDiv.style.display = config.enableBackgroundRemoval ? 'block' : 'none';
        watermarkSettingsDiv.style.display = config.enableWatermark ? 'block' : 'none';
        drawWatermarkPreview();
    }

    function applyBgProviderUI(provider) {
        const ui = BG_PROVIDER_UI[provider] || BG_PROVIDER_UI.myhandy;
        bgApiKeyLabel.textContent = ui.label;
        bgApiKeyInput.placeholder = ui.placeholder;
        bgApiKeyHelp.textContent = ui.help;
        bgApiKeyInput.value = bgApiKeys[provider] || '';
    }

    function updateCloudServiceUI(service) {
        cloudApiServiceKeySection.style.display = (service === 'gdrive' || service === 'dropbox') ? 'block' : 'none';
        ftpConfigSection.style.display = (service === 'ftp') ? 'block' : 'none';
        selectedServiceStatusDiv.textContent = `Servicio actual: ${service === 'none' ? 'Ninguno' : service.toUpperCase()}`;
    }

    function setCSVStatus(isLoaded, count) {
        if (isLoaded) {
            csvStatusDiv.textContent = `CSV Cargado: ${count} productos.`;
            csvStatusDiv.classList.remove('text-danger');
            csvStatusDiv.classList.add('text-success');
        } else {
            csvStatusDiv.textContent = 'Estado: No cargado.';
            csvStatusDiv.classList.remove('text-success');
        }
    }

    function setErpStatus(message, type) {
        if (!erpStatusDiv) return;
        erpStatusDiv.textContent = message || '';
        erpStatusDiv.classList.remove('text-success', 'text-danger', 'text-muted');
        if (type === 'success') erpStatusDiv.classList.add('text-success');
        else if (type === 'error') erpStatusDiv.classList.add('text-danger');
        else erpStatusDiv.classList.add('text-muted');
    }

    async function drawWatermarkPreview() {
        const canvas = watermarkPreviewCanvas;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const baseImg = new Image();
        baseImg.src = PLACEHOLDER_IMAGE_SRC;
        await baseImg.decode().catch(() => {});
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(baseImg, 0, 0, canvas.width, canvas.height);

        const dataUrl = appConfig.watermarkDataUrl;
        if (!dataUrl) return;
        const wmImg = new Image();
        wmImg.src = dataUrl;
        await wmImg.decode().catch(() => {});
        const scale = parseFloat(watermarkScaleRange.value);
        const opacity = parseFloat(watermarkOpacityRange.value);
        const position = watermarkPositionSelect.value;
        const padding = canvas.width * 0.02;
        const wmWidth = canvas.width * scale;
        const wmHeight = wmImg.naturalHeight * (wmWidth / (wmImg.naturalWidth || 1));
        let wmX, wmY;
        switch (position) {
            case 'top-left': wmX = padding; wmY = padding; break;
            case 'top-right': wmX = canvas.width - wmWidth - padding; wmY = padding; break;
            case 'bottom-left': wmX = padding; wmY = canvas.height - wmHeight - padding; break;
            case 'bottom-right': wmX = canvas.width - wmWidth - padding; wmY = canvas.height - wmHeight - padding; break;
            default: wmX = (canvas.width - wmWidth) / 2; wmY = (canvas.height - wmHeight) / 2; break;
        }
        ctx.globalAlpha = opacity;
        ctx.drawImage(wmImg, wmX, wmY, wmWidth, wmHeight);
        ctx.globalAlpha = 1.0;
    }

    // --- Handlers ---
    async function saveCurrentSettings() {
        UICommon.showLoading("Guardando...");
        appConfig.cloudService = cloudServiceSelect.value;
        appConfig.cloudApiKey = cloudApiKeyInput.value.trim();
        appConfig.erpBaseUrl = erpBaseUrlInput.value.trim().replace(/\/+$/, '');
        appConfig.erpApiKey = erpApiKeyInput.value.trim();
        if (appConfig.erpBaseUrl && appConfig.erpApiKey) { appConfig.cloudService = 'erp'; }
        appConfig.ftpConfig = { host: ftpHostInput.value.trim(), user: ftpUserInput.value.trim(), pass: ftpPasswordInput.value };
        appConfig.enableBackgroundRemoval = enableBgRemovalCheckbox.checked;
        bgApiKeys[bgCurrentProvider] = bgApiKeyInput.value.trim();
        appConfig.bgRemovalProvider = bgCurrentProvider;
        appConfig.myhandyApiKey = bgApiKeys.myhandy;
        appConfig.photoroomApiKey = bgApiKeys.photoroom;
        appConfig.enableWatermark = enableWatermarkCheckbox.checked;
        appConfig.takeTwoPhotos = takeTwoPhotosCheckbox.checked;
        appConfig.watermarkPosition = watermarkPositionSelect.value;
        appConfig.watermarkScale = parseFloat(watermarkScaleRange.value);
        appConfig.watermarkOpacity = parseFloat(watermarkOpacityRange.value);
        await ConfigManager.saveSettings(appConfig);
        UICommon.hideLoading();
        UICommon.showMessage("Configuracion Guardada", "Exito", "success");
    }

    async function handleCSVFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;
        UICommon.showLoading("Procesando CSV...");
        try {
            const catalog = await CSVParser.parseCSVFile(file);
            if (catalog && catalog.length > 0) {
                CSVParser.loadCSVToMemory(catalog);
                await StorageHandler.saveCSVData(catalog);
                setCSVStatus(true, catalog.length);
                UICommon.showMessage(`CSV cargado: ${catalog.length} productos.`, "Exito", "success");
            } else {
                setCSVStatus(false, 0);
                UICommon.showError("CSV vacio o formato incorrecto.");
            }
        } catch (error) {
            UICommon.showError(`Error CSV: ${error.message}`);
            setCSVStatus(false, 0);
        } finally {
            UICommon.hideLoading();
        }
    }

    async function handleDownloadCatalogFromERP() {
        const baseUrl = (erpBaseUrlInput.value || '').trim().replace(/\/+$/, '');
        const apiKey = (erpApiKeyInput.value || '').trim();
        if (!baseUrl || !apiKey) {
            setErpStatus("Falta URL o API key.", 'error');
            UICommon.showError("Configura la URL y API key del ERP.");
            return;
        }
        UICommon.showLoading("Descargando catalogo...");
        setErpStatus("Conectando al ERP...", 'info');
        try {
            const url = `${baseUrl}/fotopieza_api.php?a=catalog&only_pending=1`;
            const response = await fetch(url, { method: 'GET', headers: { 'Authorization': `Bearer ${apiKey}` } });
            if (!response.ok) {
                let errMsg = `HTTP ${response.status}`;
                try { const e = await response.json(); if (e?.error) errMsg += `: ${e.error}`; } catch (_) {}
                throw new Error(errMsg);
            }
            const data = await response.json();
            const products = Array.isArray(data?.products) ? data.products : [];
            const normalized = products.map(p => ({
                sku: (p.sku || '').toString().trim().toUpperCase(),
                description: (p.description || '').toString().trim(),
                upcs: Array.isArray(p.upcs) ? p.upcs.map(u => (u || '').toString().trim().toUpperCase()).filter(Boolean) : []
            })).filter(p => p.sku);

            CSVParser.loadCSVToMemory(normalized);
            await StorageHandler.saveCSVData(normalized);
            setCSVStatus(true, normalized.length);

            appConfig.erpBaseUrl = baseUrl;
            appConfig.erpApiKey = apiKey;
            appConfig.cloudService = 'erp';
            await ConfigManager.saveSettings(appConfig);

            setErpStatus(`Catalogo: ${normalized.length} productos pendientes.`, 'success');
            UICommon.showMessage(`Catalogo ERP: ${normalized.length} productos.`, "Exito", "success");
        } catch (error) {
            setErpStatus(`Error: ${error.message}`, 'error');
            UICommon.showError(`Error: ${error.message}`);
        } finally {
            UICommon.hideLoading();
        }
    }

    async function handleWatermarkFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;
        try {
            const dataUrl = await Utils.readFileAsDataURL(file);
            appConfig.watermarkDataUrl = dataUrl;
            await ConfigManager.saveSettings(appConfig);
            watermarkPreviewImg.src = dataUrl;
            watermarkPreviewImg.style.display = 'block';
            drawWatermarkPreview();
            UICommon.showMessage("Logo cargado.", "Info", "info");
        } catch (error) {
            UICommon.showError("Error al cargar logo.");
        }
    }

    init();
});
