// uiCommon.js - Shared UI utilities (modal, toast, loading) for all pages

const UICommon = (() => {
    let elements = {};

    function init() {
        elements = {
            toastContainer: document.getElementById('toastContainer'),
            messageModal: null,
            messageModalTitle: document.getElementById('messageModalLabel'),
            messageModalBody: document.getElementById('messageModalBody'),
            messageModalConfirmBtn: document.getElementById('messageModalConfirmBtn'),
            loadingOverlay: null,
            loadingMessage: null
        };
        const modalEl = document.getElementById('messageModal');
        if (modalEl) {
            elements.messageModal = new bootstrap.Modal(modalEl);
        }
        _createLoadingOverlay();
    }

    function _createLoadingOverlay() {
        if (document.getElementById('loadingOverlay')) {
            elements.loadingOverlay = document.getElementById('loadingOverlay');
            elements.loadingMessage = document.getElementById('loadingMessage');
            return;
        }
        const overlay = document.createElement('div');
        overlay.id = 'loadingOverlay';
        overlay.className = 'hidden';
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

    function showLoading(message = "Cargando...") {
        if (elements.loadingOverlay) {
            elements.loadingMessage.textContent = message;
            elements.loadingOverlay.classList.remove('hidden');
            elements.loadingOverlay.style.display = 'flex';
        }
    }

    function hideLoading() {
        if (elements.loadingOverlay) {
            elements.loadingOverlay.classList.add('hidden');
            elements.loadingOverlay.style.display = 'none';
        }
    }

    function showToast(message, type = 'info', delay = 3000) {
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

    function showMessage(message, title = "Informacion", type = "info") {
        showToast(message, type);
    }

    function showError(message) {
        showToast(message, 'error');
    }

    function showMessageModal(title, body, confirmCallback = null, cancelCallback = null, showConfirmBtn = false) {
        if (!elements.messageModal) return;
        elements.messageModalTitle.textContent = title;
        elements.messageModalBody.innerHTML = Utils.sanitizeHTML(body);

        if (showConfirmBtn && typeof confirmCallback === 'function') {
            elements.messageModalConfirmBtn.style.display = 'inline-block';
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

        const closeButton = elements.messageModal._dialog
            ? elements.messageModal._dialog.querySelector('.btn-secondary[data-bs-dismiss="modal"]')
            : null;
        if (closeButton && typeof cancelCallback === 'function') {
            const newCloseButton = closeButton.cloneNode(true);
            closeButton.parentNode.replaceChild(newCloseButton, closeButton);
            newCloseButton.onclick = () => { cancelCallback(); };
        }

        elements.messageModal.show();
    }

    function getConfirmBtn() {
        return elements.messageModalConfirmBtn;
    }

    function setConnectionStatus(isOnline) {
        const badge = document.getElementById('connectionStatus');
        if (!badge) return;
        badge.textContent = isOnline ? 'Online' : 'Offline';
        badge.classList.toggle('bg-success', isOnline);
        badge.classList.toggle('bg-danger', !isOnline);
    }

    function registerServiceWorker(onUpdateCallback) {
        if (!('serviceWorker' in navigator)) {
            console.log('Service Worker no soportado en este navegador.');
            return;
        }
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('service-worker.js')
                .then(registration => {
                    console.log('ServiceWorker registrado con scope:', registration.scope);

                    const forceUpdateBtn = document.getElementById('forceUpdateBtn');
                    if (forceUpdateBtn) {
                        forceUpdateBtn.addEventListener('click', () => {
                            forceUpdateBtn.disabled = true;
                            forceUpdateBtn.textContent = 'Buscando...';
                            registration.update().then(() => {
                                if (!registration.waiting) {
                                    showMessage('La app ya esta actualizada.');
                                }
                                forceUpdateBtn.disabled = false;
                                forceUpdateBtn.textContent = 'Buscar Actualizacion';
                            });
                        });
                    }

                    registration.onupdatefound = () => {
                        const installingWorker = registration.installing;
                        if (installingWorker == null) return;
                        installingWorker.onstatechange = () => {
                            if (installingWorker.state === 'installed') {
                                if (navigator.serviceWorker.controller) {
                                    console.log('Nuevo contenido disponible, activando automaticamente...');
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

                    registration.update().catch(err => console.warn('SW update check fallo:', err));
                })
                .catch(error => {
                    console.error('Fallo en el registro del ServiceWorker:', error);
                });
        });
    }

    return {
        init,
        showLoading,
        hideLoading,
        showToast,
        showMessage,
        showError,
        showMessageModal,
        getConfirmBtn,
        setConnectionStatus,
        registerServiceWorker
    };
})();
