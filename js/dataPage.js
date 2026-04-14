// dataPage.js - Data management page orchestration

document.addEventListener('DOMContentLoaded', () => {
    Navbar.render();
    UICommon.init();

    // --- DOM references ---
    const totalPhotosEl = document.getElementById('totalPhotos');
    const syncedCountEl = document.getElementById('syncedCount');
    const pendingSyncCountEl = document.getElementById('pendingSyncCount');
    const catalogCountEl = document.getElementById('catalogCount');
    const forceSyncBtn = document.getElementById('forceSyncBtn');
    const syncQueueList = document.getElementById('syncQueueList');
    const syncLogList = document.getElementById('syncLogList');
    const refreshLogBtn = document.getElementById('refreshLogBtn');
    const clearLogBtn = document.getElementById('clearLogBtn');
    const overallProgressBar = document.getElementById('overallProgress');
    const photographedCountSpan = document.getElementById('photographedCount');
    const totalSkuCountSpan = document.getElementById('totalSkuCount');
    const pendingSkuListDiv = document.getElementById('pendingSkuList');
    const photographedSkuListDiv = document.getElementById('photographedSkuList');
    const pendingCountDisplay = document.getElementById('pendingCountDisplay');
    const photographedCountDisplay = document.getElementById('photographedCountDisplay');
    const exportDataBtn = document.getElementById('exportDataBtn');
    const clearListBtn = document.getElementById('clearListBtn');
    const forceUpdateBtn = document.getElementById('forceUpdateBtn');

    let appConfig = {};

    async function init() {
        UICommon.showLoading("Cargando datos...");

        appConfig = await ConfigManager.loadSettings();
        SyncHandler.init(appConfig, (msg) => console.log('Sync:', msg));

        await loadSummary();
        await loadSyncQueue();
        loadSyncLog();
        await loadSkuLists();

        setupEventListeners();
        updateNetworkStatus();
        window.addEventListener('online', updateNetworkStatus);
        window.addEventListener('offline', updateNetworkStatus);

        UICommon.hideLoading();
        UICommon.registerServiceWorker();
    }

    function setupEventListeners() {
        forceSyncBtn.addEventListener('click', async () => {
            forceSyncBtn.disabled = true;
            forceSyncBtn.textContent = 'Sincronizando...';
            await SyncHandler.forceSyncNow();
            await loadSummary();
            await loadSyncQueue();
            loadSyncLog();
            forceSyncBtn.disabled = false;
            forceSyncBtn.textContent = 'Forzar Sync';
        });
        refreshLogBtn.addEventListener('click', () => { loadSyncLog(); loadSummary(); loadSyncQueue(); });
        clearLogBtn.addEventListener('click', () => {
            SyncHandler.clearSyncLog();
            loadSyncLog();
            UICommon.showMessage("Log limpiado.", "Info", "info");
        });
        exportDataBtn.addEventListener('click', handleExportData);
        clearListBtn.addEventListener('click', handleClearList);
        forceUpdateBtn.addEventListener('click', handleForceUpdate);
    }

    function updateNetworkStatus() {
        const online = navigator.onLine;
        UICommon.setConnectionStatus(online);
        forceSyncBtn.disabled = !online;
    }

    // --- Data loading ---
    async function loadSummary() {
        const allPhotos = await StorageHandler.getAllPhotoRecords();
        const pending = await StorageHandler.getPendingPhotos();
        const catalog = await StorageHandler.getCSVData();
        const synced = allPhotos.length - pending.length;

        totalPhotosEl.textContent = allPhotos.length;
        syncedCountEl.textContent = synced;
        pendingSyncCountEl.textContent = pending.length;
        catalogCountEl.textContent = (catalog || []).length;
    }

    async function loadSyncQueue() {
        const pending = await StorageHandler.getPendingPhotos();
        syncQueueList.innerHTML = '';
        if (pending.length === 0) {
            syncQueueList.innerHTML = '<div class="list-group-item text-muted">Sin fotos pendientes de sync.</div>';
            return;
        }
        for (const rec of pending) {
            const li = document.createElement('div');
            li.className = 'list-group-item d-flex justify-content-between align-items-center';
            const ts = rec.timestamp ? new Date(rec.timestamp).toLocaleString() : '';
            li.innerHTML = `<div><strong>${Utils.sanitizeHTML(rec.sku)}</strong> <small class="text-muted">${ts}</small></div><span class="badge bg-warning text-dark">Pendiente</span>`;
            syncQueueList.appendChild(li);
        }
    }

    function loadSyncLog() {
        const log = SyncHandler.getSyncLog();
        syncLogList.innerHTML = '';
        if (log.length === 0) {
            syncLogList.innerHTML = '<div class="list-group-item text-muted">Sin eventos de sync.</div>';
            return;
        }
        // Show newest first
        for (let i = log.length - 1; i >= 0; i--) {
            const entry = log[i];
            const li = document.createElement('div');
            const typeClass = entry.type === 'success' ? 'list-group-item-success' : entry.type === 'error' ? 'list-group-item-danger' : '';
            const ts = new Date(entry.timestamp).toLocaleString();
            const skuStr = entry.sku ? `[${Utils.sanitizeHTML(entry.sku)}] ` : '';
            li.className = `list-group-item ${typeClass}`;
            li.innerHTML = `<small class="text-muted">${ts}</small> ${skuStr}${Utils.sanitizeHTML(entry.message)}`;
            syncLogList.appendChild(li);
        }
    }

    async function loadSkuLists() {
        const catalog = await StorageHandler.getCSVData() || [];
        const photographedArr = await StorageHandler.getAllPhotographedSKUs();
        const photographedSet = new Set(photographedArr);
        const pendingSet = new Set();
        catalog.forEach(p => { if (!photographedSet.has(p.sku)) pendingSet.add(p.sku); });

        const catalogMap = new Map(catalog.map(p => [p.sku, p.description]));

        // Progress
        const total = catalog.length;
        const done = photographedSet.size;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        overallProgressBar.style.width = `${pct}%`;
        overallProgressBar.textContent = `${pct}%`;
        photographedCountSpan.textContent = done;
        totalSkuCountSpan.textContent = total;

        // Pending list
        pendingSkuListDiv.innerHTML = '';
        pendingCountDisplay.textContent = pendingSet.size;
        if (pendingSet.size === 0) {
            pendingSkuListDiv.innerHTML = '<div class="list-group-item text-muted">Todas fotografiadas o ninguna cargada.</div>';
        } else {
            pendingSet.forEach(sku => {
                const desc = catalogMap.get(sku) || '';
                const li = document.createElement('div');
                li.className = 'list-group-item';
                li.innerHTML = `<strong>${Utils.sanitizeHTML(sku)}</strong> - ${Utils.sanitizeHTML(desc)}`;
                pendingSkuListDiv.appendChild(li);
            });
        }

        // Photographed list
        photographedSkuListDiv.innerHTML = '';
        photographedCountDisplay.textContent = photographedSet.size;
        if (photographedSet.size === 0) {
            photographedSkuListDiv.innerHTML = '<div class="list-group-item text-muted">Ninguna pieza fotografiada.</div>';
        } else {
            photographedSet.forEach(sku => {
                const desc = catalogMap.get(sku) || '';
                const li = document.createElement('div');
                li.className = 'list-group-item list-group-item-success';
                li.innerHTML = `<strong>${Utils.sanitizeHTML(sku)}</strong> - ${Utils.sanitizeHTML(desc)}`;
                photographedSkuListDiv.appendChild(li);
            });
        }
    }

    // --- Actions ---
    async function handleExportData() {
        UICommon.showLoading("Preparando exportacion...");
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
            UICommon.showError('Error al exportar datos.');
            UICommon.hideLoading();
            return;
        }
        UICommon.hideLoading();
        UICommon.showMessageModal("Descarga iniciada",
            "Verifique que fotopieza_export.zip se guardo. Presione 'Borrar datos' para eliminar datos locales.",
            async () => {
                await StorageHandler.clearAllData();
                if (url) URL.revokeObjectURL(url);
                if (a) a.remove();
                location.reload();
            },
            () => { if (url) URL.revokeObjectURL(url); if (a) a.remove(); },
            true);
        const btn = UICommon.getConfirmBtn();
        if (btn) btn.textContent = 'Borrar datos';
    }

    async function handleClearList() {
        UICommon.showMessageModal("Limpiar Lista", "Seguro que desea limpiar la lista de piezas?",
            async () => {
                await StorageHandler.saveCSVData([]);
                await loadSummary();
                await loadSkuLists();
                UICommon.showMessage("Lista limpiada.", "Info", "info");
            }, null, true);
    }

    function handleForceUpdate() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration().then(reg => {
                if (reg) {
                    reg.update();
                    UICommon.showMessage("Buscando actualizaciones...", "Info", "info");
                } else {
                    UICommon.showMessage("No hay service worker registrado.", "Info", "info");
                }
            });
        }
    }

    init();
});
