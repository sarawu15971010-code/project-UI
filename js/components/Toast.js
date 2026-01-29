/**
 * Toast Component
 * Global toast notification system
 */

const Toast = {
    container: null,
    toasts: [],
    counter: 0,

    /**
     * Initialize toast container
     */
    init() {
        if (this.container) return;

        this.container = document.createElement('div');
        this.container.className = 'toast-container';
        document.body.appendChild(this.container);
    },

    /**
     * Show a toast notification
     * @param {string} message - Message to display
     * @param {string} type - success|warning|error|info
     * @param {number} duration - Duration in ms (0 for permanent)
     * @returns {number} Toast ID
     */
    show(message, type = 'info', duration = 4000) {
        this.init();

        const id = ++this.counter;
        const icons = {
            success: Icons.check,
            warning: Icons.alertTriangle,
            error: Icons.alertCircle,
            info: Icons.info
        };

        const toastEl = document.createElement('div');
        toastEl.className = `toast toast--${type}`;
        toastEl.id = `toast-${id}`;
        toastEl.innerHTML = `
      <span class="toast__icon">${icons[type] || icons.info}</span>
      <span class="toast__message">${message}</span>
      <button class="toast__close" onclick="Toast.dismiss(${id})">${Icons.x}</button>
    `;

        this.container.appendChild(toastEl);
        this.toasts.push({ id, el: toastEl });

        // Auto dismiss
        if (duration > 0) {
            setTimeout(() => this.dismiss(id), duration);
        }

        return id;
    },

    /**
     * Dismiss a toast
     */
    dismiss(id) {
        const index = this.toasts.findIndex(t => t.id === id);
        if (index === -1) return;

        const toast = this.toasts[index];
        toast.el.classList.add('toast--hiding');

        setTimeout(() => {
            toast.el.remove();
            this.toasts.splice(index, 1);
        }, 250);
    },

    /**
     * Shorthand methods
     */
    success(message, duration) {
        return this.show(message, 'success', duration);
    },

    warning(message, duration) {
        return this.show(message, 'warning', duration);
    },

    error(message, duration) {
        return this.show(message, 'error', duration);
    },

    info(message, duration) {
        return this.show(message, 'info', duration);
    },

    /**
     * Dismiss all toasts
     */
    dismissAll() {
        [...this.toasts].forEach(t => this.dismiss(t.id));
    }
};

// Make globally available
window.Toast = Toast;
