// navbar.js - Shared navigation bar injected into each page

const Navbar = (() => {
    const PAGES = [
        { href: 'camera.html', label: 'Camara', icon: '&#128247;' },
        { href: 'setup.html', label: 'Config', icon: '&#9881;' },
        { href: 'data.html', label: 'Datos', icon: '&#128202;' }
    ];

    function render() {
        const container = document.getElementById('navbar-container');
        if (!container) return;

        const currentPage = window.location.pathname.split('/').pop() || 'camera.html';

        const navItems = PAGES.map(p => {
            const active = currentPage === p.href ? 'active' : '';
            const ariaCurrent = active ? 'aria-current="page"' : '';
            return `<li class="nav-item">
                <a class="nav-link ${active}" href="${p.href}" ${ariaCurrent}>
                    <span class="navbar-icon">${p.icon}</span> ${p.label}
                </a>
            </li>`;
        }).join('');

        container.innerHTML = `
        <nav class="navbar navbar-expand navbar-dark bg-dark fixed-top">
            <div class="container-fluid">
                <span class="navbar-brand mb-0 h1" style="font-size:1rem;">FotoPieza</span>
                <ul class="navbar-nav ms-auto">
                    ${navItems}
                </ul>
            </div>
        </nav>`;
    }

    return { render };
})();
