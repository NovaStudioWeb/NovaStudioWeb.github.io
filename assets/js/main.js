/**
 * NOVA STUDIO WEB - Core Engine v3.0
 * Componentes compartidos, navegación, scroll suave, portafolio dinámico y newsletter.
 */

// 1. CARGA DE COMPONENTES (Header y Footer)
async function includeComponent(idContainer, url) {
    const container = document.getElementById(idContainer);
    if (!container) return;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Error ${response.status}: No se pudo obtener ${url}`);
        container.innerHTML = await response.text();
    } catch (error) {
        console.error("Error al cargar el componente:", error);
    }
}

// 2. GESTIÓN RÁPIDA DEL PRELOADER (No bloquea Core Web Vitals / LCP)
function handlePreloader() {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;

    const loaderLine = document.querySelector('.loader-line');
    const percentageText = document.getElementById('load-percentage');

    if (loaderLine) loaderLine.style.width = '100%';
    if (percentageText) percentageText.innerText = '100';

    preloader.classList.add('fade-out');
    preloader.style.opacity = '0';
    setTimeout(() => {
        preloader.style.display = 'none';
    }, 250);
}

// 3. GENERADOR DE SKELETONS
function injectSkeletons(containerId, count, type = 'card') {
    const container = document.getElementById(containerId);
    if (!container) return;

    let skeletonsHTML = type === 'list' ? '<div class="projects-featured-grid">' : '';

    for (let i = 0; i < count; i++) {
        if (type === 'card') {
            skeletonsHTML += `
                <div class="portfolio-card" style="opacity: 0.7; pointer-events: none;">
                    <div class="skeleton skeleton-img" style="height: 240px; width: 100%;"></div>
                    <div class="portfolio-info">
                        <div class="skeleton skeleton-title" style="height: 24px; width: 60%; margin-bottom: 12px; border-radius: 4px;"></div>
                        <div class="skeleton skeleton-text" style="height: 14px; width: 95%; margin-bottom: 8px; border-radius: 4px;"></div>
                        <div class="skeleton skeleton-text" style="height: 14px; width: 75%; border-radius: 4px;"></div>
                    </div>
                </div>`;
        } else {
            skeletonsHTML += `
                <article class="project-item-premium" style="opacity: 0.6; pointer-events: none;">
                    <div class="card-visual">
                        <div class="skeleton skeleton-img" style="height: 100%; width: 100%;"></div>
                    </div>
                    <div class="card-body">
                        <div class="skeleton skeleton-title" style="height: 26px; width: 70%; margin-bottom: 15px; border-radius: 6px;"></div>
                        <div class="skeleton skeleton-text" style="height: 15px; width: 100%; margin-bottom: 10px; border-radius: 4px;"></div>
                        <div class="skeleton skeleton-text" style="height: 15px; width: 85%; margin-bottom: 25px; border-radius: 4px;"></div>
                        <div class="card-actions" style="margin-top: auto; display: flex; flex-direction: column; gap: 12px;">
                            <div class="skeleton skeleton-img" style="height: 42px; width: 100%; border-radius: 8px;"></div>
                            <div class="skeleton skeleton-img" style="height: 42px; width: 100%; border-radius: 8px;"></div>
                        </div>
                    </div>
                </article>`;
        }
    }

    if (type === 'list') {
        skeletonsHTML += '</div>';
    }

    container.innerHTML = skeletonsHTML;
}

// 4. RENDERIZADO DE PROYECTOS (Página Portafolio)
async function renderProjects() {
    const container = document.getElementById('projects-loader');
    if (!container) return;

    injectSkeletons('projects-loader', 3, 'list');

    try {
        const response = await fetch('/assets/data/proyectos.json');
        const projects = (await response.json()).reverse();

        let htmlContent = '<div class="projects-featured-grid">';
        projects.forEach((project) => {
            htmlContent += `
                <article class="project-item-premium">
                    <div class="card-visual">
                        <img src="${project.image}" alt="${project.title}" loading="lazy"
                             onload="this.style.opacity=1"
                             style="opacity:0; transition: opacity 0.35s ease-in-out;">
                        <div class="card-tags">
                            ${project.tags.slice(0, 3).map(tag => `<span class="badge-tech">${tag}</span>`).join('')}
                        </div>
                    </div>
                    <div class="card-body">
                        <h3>${project.title}</h3>
                        <p>${project.description}</p>
                        <div class="card-actions">
                            <a href="${project.caselink}" class="btn-project-more">
                                Ver Caso de Éxito <i class="fa-solid fa-arrow-right"></i>
                            </a>
                            <a href="${project.link}" target="_blank" rel="noopener noreferrer" class="btn-project-more" style="background: transparent; border-color: rgba(255,255,255,0.1); color: #aaa;">
                                Visitar Web <i class="fa-solid fa-globe"></i>
                            </a>
                        </div>
                    </div>
                </article>
            `;
        });
        htmlContent += '</div>';
        container.innerHTML = htmlContent;
    } catch (error) {
        console.error("Error cargando proyectos:", error);
        container.innerHTML = '<p style="color: #fff; text-align: center;">Hubo un error al cargar los proyectos. Por favor, intenta recargar la página.</p>';
    }
}

// 5. RENDERIZADO DE PROYECTOS EN INICIO (Cards)
async function renderHomeProjects() {
    const container = document.getElementById('home-portfolio-grid');
    if (!container) return;

    injectSkeletons('home-portfolio-grid', 3, 'card');

    try {
        const response = await fetch('/assets/data/proyectos.json');
        const projects = (await response.json()).reverse();
        const homeProjects = projects.slice(0, 3);

        container.innerHTML = homeProjects.map(project => `
            <div class="portfolio-card">
                <div class="portfolio-image">
                    <img src="${project.image}" alt="${project.title}" loading="lazy"
                         onload="this.style.opacity=1"
                         style="opacity:0; transition: opacity 0.35s ease-in-out;">
                    <div class="portfolio-overlay">
                        <span class="tech-tag">${project.tags[0]}</span>
                    </div>
                </div>
                <div class="portfolio-info">
                    <h3>${project.title}</h3>
                    <p>${project.description}</p>
                    <a href="${project.caselink}" class="btn-card-link">Ver caso de éxito &rarr;</a>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error("Error cargando proyectos en home:", error);
    }
}

// 6. BOTÓN VOLVER ARRIBA
function initBackToTop() {
    const backToTopBtn = document.getElementById("backToTopBtn");
    if (!backToTopBtn) return;

    window.addEventListener("scroll", () => {
        if (window.scrollY > 300) {
            backToTopBtn.classList.add("show");
        } else {
            backToTopBtn.classList.remove("show");
        }
    }, { passive: true });

    backToTopBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

// 7. MENÚ MÓVIL, ENLACE ACTIVO Y BARRA DE PROGRESO
function initMobileMenu() {
    const mobileMenu = document.getElementById('mobile-menu');
    const navMenu = document.getElementById('nav-menu');
    const header = document.getElementById("navbar");

    const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
    document.querySelectorAll('.nav-link').forEach(link => {
        const href = link.getAttribute('href');
        const normalizedHref = href === '/' ? '/' : href.replace(/\/$/, '');
        if (currentPath === normalizedHref || (currentPath === '/index' && normalizedHref === '/')) {
            link.classList.add('active');
        }
    });

    if (mobileMenu && navMenu) {
        mobileMenu.addEventListener('click', () => {
            const isOpen = navMenu.classList.toggle('active');
            mobileMenu.classList.toggle('active');
            mobileMenu.setAttribute('aria-expanded', String(isOpen));
        });

        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                mobileMenu.classList.remove('active');
                navMenu.classList.remove('active');
                mobileMenu.setAttribute('aria-expanded', 'false');
            });
        });
    }

    if (header) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                header.classList.add("scrolled");
            } else {
                header.classList.remove("scrolled");
            }

            const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            const scrolled = height > 0 ? (window.scrollY / height) * 100 : 0;
            const myBar = document.getElementById("myBar");
            if (myBar) myBar.style.width = scrolled + "%";
        }, { passive: true });
    }
}

// 8. SCROLL SUAVE CENTRALIZADO (#scroll-down-btn)
function initSmoothScrollButtons() {
    const scrollDownBtn = document.getElementById('scroll-down-btn');
    if (!scrollDownBtn) return;

    scrollDownBtn.addEventListener('click', (e) => {
        const targetId = scrollDownBtn.getAttribute('href');
        if (!targetId || !targetId.startsWith('#')) return;
        const target = document.querySelector(targetId);
        if (!target) return;

        e.preventDefault();
        const targetPosition = target.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top: targetPosition, behavior: 'smooth' });
    });
}

// 9. NEWSLETTER AJAX (SIN window.alert)
function initNewsletterAJAX() {
    document.addEventListener("submit", async (event) => {
        if (!event.target || event.target.id !== "nova-newsletter-form") return;

        event.preventDefault();
        const form = event.target;
        const btnSubmit = document.getElementById("btn-newsletter-submit");
        const statusEl = document.getElementById("newsletter-status");
        const originalBtnHtml = btnSubmit.innerHTML;

        if (statusEl) {
            statusEl.textContent = "";
            statusEl.className = "newsletter-status";
        }

        btnSubmit.innerHTML = '<span>Enviando...</span> <i class="fa-solid fa-spinner fa-spin"></i>';
        btnSubmit.disabled = true;

        try {
            const response = await fetch(form.action, {
                method: form.method || "POST",
                body: new FormData(form),
                headers: { "Accept": "application/json" }
            });

            if (response.ok) {
                window.location.href = "/gracias";
                return;
            }
            throw new Error("Form submission failed");
        } catch {
            if (statusEl) {
                statusEl.textContent = "No pudimos enviar tu solicitud en este momento. Intenta de nuevo o escríbenos por WhatsApp.";
                statusEl.classList.add("is-error");
            }
            btnSubmit.innerHTML = originalBtnHtml;
            btnSubmit.disabled = false;
        }
    });
}

// 10. INICIALIZADOR ÚNICO
document.addEventListener("DOMContentLoaded", async () => {
    handlePreloader();
    initSmoothScrollButtons();

    await Promise.all([
        includeComponent('header-container', '/assets/pages/layouts/header.html'),
        includeComponent('footer-container', '/assets/pages/layouts/footer.html')
    ]);

    initMobileMenu();
    initBackToTop();
    initNewsletterAJAX();

    renderProjects();
    renderHomeProjects();
});