// scanInput.js
// -----------------------------------------------------------------------------
// Zebra scanner UX helper.
//
// Why this exists:
//   This PWA runs on Zebra Android handheld scanners (Chrome). When the user
//   focuses a text input on Android, Chrome auto-pops the soft keyboard, which
//   covers the screen and gets in the way of barcode scanning — the hardware
//   scanner emits key events into the focused input, so the IME is not needed
//   most of the time.
//
//   Setting `inputmode="none"` suppresses the auto-popup while still allowing
//   the hardware scanner to type into the field. For the rare cases where the
//   user actually needs to type (e.g. manual SKU entry), we render a small
//   keyboard toggle button next to the input that temporarily removes
//   `inputmode` and re-focuses the field, forcing Chrome to show the IME.
//
//   Please don't rip this out without reading the above — it's a deliberate
//   workaround, not dead code.
// -----------------------------------------------------------------------------

const ScanInput = (() => {
    const ENABLED_CLASS = 'scan-input-keyboard-on';

    /**
     * Wraps a text input with a keyboard toggle button and wires up the
     * suppress / manual-invoke behavior. Idempotent: calling twice on the
     * same element is a no-op.
     *
     * @param {HTMLInputElement} input
     */
    function enable(input) {
        if (!input || input.dataset.scanInputReady === '1') return;
        input.dataset.scanInputReady = '1';

        // Default state: no soft keyboard on focus.
        input.setAttribute('inputmode', 'none');

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'scan-input-toggle';
        toggle.setAttribute('aria-label', 'Mostrar/ocultar teclado');
        toggle.setAttribute('aria-pressed', 'false');
        toggle.title = 'Mostrar teclado';
        toggle.textContent = '\u2328\uFE0F'; // keyboard emoji

        // If the input lives inside a Bootstrap .input-group, drop the toggle
        // in as a sibling so it joins the group flush. Otherwise wrap the
        // input + toggle in a span so the toggle can be positioned at the
        // right edge of the field.
        const parent = input.parentNode;
        if (parent && parent.classList && parent.classList.contains('input-group')) {
            toggle.classList.add('btn', 'btn-outline-secondary', 'scan-input-toggle--group');
            input.insertAdjacentElement('afterend', toggle);
        } else {
            const wrapper = document.createElement('span');
            wrapper.className = 'scan-input-wrapper';
            parent.insertBefore(wrapper, input);
            wrapper.appendChild(input);
            wrapper.appendChild(toggle);
        }

        let keyboardOn = false;

        function showKeyboard() {
            keyboardOn = true;
            toggle.classList.add('active');
            toggle.setAttribute('aria-pressed', 'true');
            input.classList.add(ENABLED_CLASS);

            // Chrome on Android won't re-evaluate inputmode while the field is
            // focused. Blur, drop the attribute, then re-focus on the next tick
            // so the IME actually appears.
            input.blur();
            input.removeAttribute('inputmode');
            setTimeout(() => {
                input.focus();
                input.click();
            }, 50);
        }

        function hideKeyboard() {
            keyboardOn = false;
            toggle.classList.remove('active');
            toggle.setAttribute('aria-pressed', 'false');
            input.classList.remove(ENABLED_CLASS);
            input.setAttribute('inputmode', 'none');
        }

        toggle.addEventListener('mousedown', (e) => {
            // Prevent the button press from stealing focus before we've had a
            // chance to toggle state.
            e.preventDefault();
        });

        toggle.addEventListener('click', (e) => {
            e.preventDefault();
            if (keyboardOn) {
                hideKeyboard();
                input.blur();
            } else {
                showKeyboard();
            }
        });

        // When the field loses focus, restore the suppressed state so the next
        // focus event (e.g. from the hardware scanner) doesn't pop the IME.
        input.addEventListener('blur', () => {
            if (keyboardOn) hideKeyboard();
        });
    }

    /**
     * Convenience: enable every element matching `selector` (default
     * `.scan-input`). Safe to call after DOMContentLoaded.
     */
    function enableAll(selector = '.scan-input') {
        document.querySelectorAll(selector).forEach(enable);
    }

    return { enable, enableAll };
})();

document.addEventListener('DOMContentLoaded', () => ScanInput.enableAll());
