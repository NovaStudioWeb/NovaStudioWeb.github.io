/**
 * NOVA STUDIO WEB — Interactive Engine
 * Header translúcido centrado, animaciones globales de scroll, spotlight interactivo,
 * portafolio filtrable, cotizador interactivo, FAQ, blog modal y newsletter.
 */

const WA_PHONE = '18295282607';

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeUrl(value) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) return '#';
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    try {
        const u = new URL(trimmed);
        if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    } catch {
        return '#';
    }
    return '#';
}

async function includeComponent(idContainer, url) {
    const container = document.getElementById(idContainer);
    if (!container) return;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        container.innerHTML = await response.text();
    } catch (error) {
        console.error('Error cargando componente:', error);
    }
}

/* --- GLOBAL SCROLL REVEAL OBSERVER --- */
const REVEAL_SELECTOR = [
    '.section-heading',
    '.section-lead',
    '.metrics-strip',
    '.bento-card',
    '.workflow-step',
    '.project-card',
    '.pricing-card',
    '.addon-card',
    '.roadmap-step',
    '.team-card',
    '.blog-card',
    '.quote-card',
    '.faq-item',
    '.legal-card',
    '.estimator-panel',
    '.estimator-summary',
    '.founders-band',
    '.cta-band',
    '.case-block',
    '.case-mockup-wrap',
    '.status-card',
].join(', ');

let revealObserver = null;

function observeRevealTargets(scope = document) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = scope.querySelectorAll(REVEAL_SELECTOR);
    if (!targets.length) return;

    const groupCounters = new WeakMap();

    targets.forEach((el) => {
        if (el.classList.contains('is-visible')) return;

        const parent = el.parentElement;
        let idx = 0;
        if (parent) {
            idx = groupCounters.get(parent) || 0;
            groupCounters.set(parent, idx + 1);
        }

        el.style.setProperty('--reveal-delay', `${Math.min(idx, 5) * 65}ms`);
        el.classList.add('reveal-up');

        if (reduceMotion || !('IntersectionObserver' in window)) {
            el.classList.add('is-visible');
            return;
        }

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.94) {
            requestAnimationFrame(() => el.classList.add('is-visible'));
            return;
        }

        revealObserver?.observe(el);
    });
}

function initScrollAnimations() {
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        revealObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        revealObserver?.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
        );
    }
    observeRevealTargets(document);
}

/* --- INTERACTIVE SPOTLIGHT & HERO DEPTH --- */
function initInteractiveSurfaces() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const cardSelector = '.bento-card, .project-card, .pricing-card, .addon-card, .roadmap-step, .quote-card, .blog-card, .team-card, .estimator-panel, .estimator-summary, .workflow-step';

    document.addEventListener(
        'pointermove',
        (event) => {
            const card = event.target.closest ? event.target.closest(cardSelector) : null;
            if (!card) return;
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
            card.style.setProperty('--my', `${event.clientY - rect.top}px`);
        },
        { passive: true }
    );

    const showcase = document.getElementById('hero-showcase');
    if (showcase) {
        showcase.addEventListener('pointermove', (event) => {
            const rect = showcase.getBoundingClientRect();
            const px = (event.clientX - rect.left) / rect.width - 0.5;
            const py = (event.clientY - rect.top) / rect.height - 0.5;
            showcase.style.transform = `perspective(1100px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 4).toFixed(2)}deg)`;
        });
        showcase.addEventListener('pointerleave', () => {
            showcase.style.transform = '';
        });
    }
}

/* --- PORTFOLIO LOADER & FILTERS --- */
function injectSkeletons(container, count) {
    let html = '';
    for (let i = 0; i < count; i++) {
        html += `
            <div class="project-card" aria-hidden="true">
                <div class="skeleton" style="aspect-ratio: 16 / 10; width: 100%; border-radius: 0;"></div>
                <div class="project-body">
                    <div class="skeleton" style="height: 12px; width: 45%; margin-bottom: 12px;"></div>
                    <div class="skeleton" style="height: 22px; width: 70%; margin-bottom: 10px;"></div>
                    <div class="skeleton" style="height: 14px; width: 100%; margin-bottom: 6px;"></div>
                    <div class="skeleton" style="height: 14px; width: 82%;"></div>
                </div>
            </div>
        `;
    }
    container.innerHTML = html;
}

function renderProjectCardHTML(project) {
    const tagsText = Array.isArray(project.tags) && project.tags.length
        ? project.tags.slice(0, 3).map(escapeHtml).join(' · ')
        : 'Web Corporativa';

    const title = escapeHtml(project.title);
    const desc = escapeHtml(project.description);
    const img = safeUrl(project.image);
    const caselink = safeUrl(project.caselink);
    const liveLink = safeUrl(project.link);

    return `
        <article class="project-card">
            <a href="${caselink}" class="media-frame project-thumb" aria-label="Ver caso de éxito de ${title}">
                <img src="${img}" alt="Proyecto ${title} diseñado por Nova Studio Web" loading="lazy" referrerpolicy="no-referrer">
            </a>
            <div class="project-body">
                <div class="project-meta">${tagsText}</div>
                <h3>${title}</h3>
                <p>${desc}</p>
                <div class="project-actions">
                    <a href="${caselink}" class="project-link-primary">
                        Ver caso de éxito <i class="fa-solid fa-arrow-right"></i>
                    </a>
                    <a href="${liveLink}" target="_blank" rel="noopener noreferrer" class="project-link-live">
                        Visitar web <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            </div>
        </article>
    `;
}

function matchesProjectFilter(project, filter) {
    if (filter === 'all') return true;
    const joined = (project.tags || []).join(' ').toLowerCase();
    if (filter === 'web') return joined.includes('web') || joined.includes('hotelería') || joined.includes('salud') || joined.includes('gaming');
    if (filter === 'menu') return joined.includes('menú') || joined.includes('restaurantes');
    if (filter === 'ecommerce') return joined.includes('e-commerce') || joined.includes('catálogo') || joined.includes('moda');
    return joined.includes(filter.toLowerCase());
}

async function initPortfolioShowcase() {
    const homeGrid = document.getElementById('home-portfolio-grid');
    const fullGrid = document.getElementById('projects-loader');
    if (!homeGrid && !fullGrid) return;

    const targetGrid = homeGrid || fullGrid;
    injectSkeletons(targetGrid, homeGrid ? 3 : 6);

    try {
        const response = await fetch('/assets/data/proyectos.json');
        if (!response.ok) throw new Error('Error al leer proyectos.json');
        const allProjects = (await response.json()).reverse();

        const renderFiltered = (filter) => {
            const list = allProjects.filter((p) => matchesProjectFilter(p, filter));
            const items = homeGrid ? (filter === 'all' ? list.slice(0, 3) : list.slice(0, 6)) : list;
            if (!items.length) {
                targetGrid.innerHTML = '<p style="color: var(--text-secondary);">No hay proyectos en esta categoría todavía.</p>';
                return;
            }
            targetGrid.innerHTML = items.map(renderProjectCardHTML).join('');
            observeRevealTargets(targetGrid);
        };

        renderFiltered('all');

        const filterButtons = document.querySelectorAll('[data-project-filter]');
        filterButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                filterButtons.forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                renderFiltered(btn.dataset.projectFilter || 'all');
            });
        });
    } catch (error) {
        console.error('Error cargando proyectos:', error);
        targetGrid.innerHTML = '<p style="color: var(--text-secondary);">No se pudieron cargar los proyectos en este momento.</p>';
    }
}

/* --- INTERACTIVE QUOTE ESTIMATOR --- */
function initQuoteEstimator() {
    const root = document.getElementById('quote-estimator');
    if (!root) return;

    const planButtons = root.querySelectorAll('[data-plan-id]');
    const maintCheckbox = document.getElementById('est-maintenance');
    const businessInput = document.getElementById('est-business');
    const priceEl = document.getElementById('est-price');
    const noteEl = document.getElementById('est-note');
    const itemsEl = document.getElementById('est-items');
    const waBtn = document.getElementById('est-wa-link');

    const PLANS = {
        web: {
            label: 'Sitio Web Informativo (One-Page)',
            price: 'Desde RD$3,500',
            note: 'Pago único inicial (50% al iniciar, 50% contra entrega). Incluye Kit de Lanzamiento.',
            bullets: [
                'Diseño adaptado a móviles y SEO técnico inicial',
                'Botón directo a WhatsApp y mapa de ubicación',
                'Entrega estimada desde 72 horas hábiles',
            ],
        },
        menu: {
            label: 'Menú Digital QR & WhatsApp',
            price: 'Desde RD$3,500',
            note: 'Pago único según cantidad de categorías y platos. Listo para mesas e Instagram.',
            bullets: [
                'Categorías visuales sin PDFs pesados',
                'Botón de pedido directo por WhatsApp',
                'Código QR listo para imprimir en tu local',
            ],
        },
        logo: {
            label: 'Logo e Identidad Visual',
            price: 'Desde RD$3,500',
            note: 'Pago único según entregables de marca. Ideal para negocios nuevos o rebranding.',
            bullets: [
                'Logotipo principal y variantes en alta resolución',
                'Paleta cromática y tipografías oficiales',
                'Aplicaciones base para redes y web',
            ],
        },
        custom: {
            label: 'Web Corporativa o Tienda Online',
            price: 'A cotizar según proyecto',
            note: 'Presupuesto exacto tras revisar número de páginas, catálogo o integraciones.',
            bullets: [
                'Arquitectura multi-página o catálogo e-commerce',
                'Carrito con cierre estructurado en WhatsApp',
                'SEO técnico avanzado y Schema.org',
            ],
        },
    };

    let selectedKey = 'web';

    function updateSummary(animatePrice = false) {
        const plan = PLANS[selectedKey] || PLANS.web;
        const withMaint = Boolean(maintCheckbox && maintCheckbox.checked);
        const businessName = (businessInput?.value || '').trim();

        priceEl.textContent = withMaint ? `${plan.price} + RD$1,500/mes` : plan.price;
        if (animatePrice) {
            priceEl.classList.remove('price-flash');
            void priceEl.offsetWidth;
            priceEl.classList.add('price-flash');
        }

        noteEl.textContent = withMaint
            ? `${plan.note} Mantenimiento Nova incluido: hosting, SSL, respaldos y cambios.`
            : plan.note;

        const bulletItems = [...plan.bullets];
        if (withMaint) {
            bulletItems.push('Mantenimiento Nova mensual (hosting, SSL y soporte)');
        }

        itemsEl.innerHTML = bulletItems
            .map((text) => `<li><i class="fa-solid fa-check"></i><span>${escapeHtml(text)}</span></li>`)
            .join('');

        const intro = businessName ? `para mi negocio "${businessName}"` : 'para mi negocio';
        const maintText = withMaint ? ' con Mantenimiento Nova (RD$1,500/mes)' : '';
        const msg = `¡Hola! Me interesa cotizar el plan "${plan.label}" (${plan.price})${maintText} ${intro}. ¿Cómo empezamos?`;
        waBtn.href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`;
    }

    planButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            planButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            selectedKey = btn.dataset.planId || 'web';
            updateSummary(true);
        });
    });

    if (maintCheckbox) maintCheckbox.addEventListener('change', () => updateSummary(true));
    if (businessInput) businessInput.addEventListener('input', () => updateSummary(false));

    updateSummary(false);
}

/* --- FAQ ACCORDION --- */
function initFaqAccordion() {
    const triggers = document.querySelectorAll('.faq-trigger');
    if (!triggers.length) return;

    triggers.forEach((trigger) => {
        trigger.addEventListener('click', () => {
            const expanded = trigger.getAttribute('aria-expanded') === 'true';
            const panelId = trigger.getAttribute('aria-controls');
            const panel = panelId ? document.getElementById(panelId) : null;

            triggers.forEach((other) => {
                other.setAttribute('aria-expanded', 'false');
                const otherId = other.getAttribute('aria-controls');
                const otherPanel = otherId ? document.getElementById(otherId) : null;
                if (otherPanel) otherPanel.hidden = true;
            });

            if (!expanded && panel) {
                trigger.setAttribute('aria-expanded', 'true');
                panel.hidden = false;
            }
        });
    });
}

/* --- BLOG FILTERS & MODAL --- */
function initBlogInteractive() {
    const blogGrid = document.getElementById('blogGrid');
    const modalBackdrop = document.getElementById('article-modal-backdrop');
    if (!blogGrid) return;

    const filterBtns = document.querySelectorAll('[data-blog-filter]');
    const searchInput = document.getElementById('searchInput');
    const cards = Array.from(blogGrid.querySelectorAll('.blog-card'));
    let activeCategory = 'all';

    function applyFilter() {
        const term = (searchInput?.value || '').trim().toLowerCase();
        cards.forEach((card) => {
            const catMatch = activeCategory === 'all' || card.dataset.category === activeCategory;
            const titleText = (card.querySelector('h3')?.textContent || '').toLowerCase();
            const descText = (card.querySelector('p')?.textContent || '').toLowerCase();
            const textMatch = !term || titleText.includes(term) || descText.includes(term);
            card.style.display = catMatch && textMatch ? 'flex' : 'none';
        });
    }

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            filterBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            activeCategory = btn.dataset.blogFilter || 'all';
            applyFilter();
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', applyFilter);
    }

    if (modalBackdrop) {
        const closeBtn = document.getElementById('article-modal-close');
        const modalCategory = document.getElementById('modal-article-meta');
        const modalTitle = document.getElementById('modal-article-title');
        const modalImg = document.getElementById('modal-article-img');
        const modalBody = document.getElementById('modal-article-body');

        function closeModal() {
            modalBackdrop.hidden = true;
            document.body.style.overflow = '';
        }

        function openArticle(card) {
            const tplId = card.dataset.template;
            const tpl = tplId ? document.getElementById(tplId) : null;
            if (!tpl) return;

            modalCategory.textContent = card.querySelector('.project-meta')?.textContent || '';
            modalTitle.textContent = card.querySelector('h3')?.textContent || '';
            const cardImg = card.querySelector('img');
            if (cardImg && modalImg) {
                modalImg.src = cardImg.src;
                modalImg.alt = cardImg.alt;
            }
            modalBody.innerHTML = tpl.innerHTML;
            modalBackdrop.hidden = false;
            document.body.style.overflow = 'hidden';
            closeBtn?.focus();
        }

        cards.forEach((card) => {
            card.addEventListener('click', () => openArticle(card));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openArticle(card);
                }
            });
        });

        closeBtn?.addEventListener('click', closeModal);
        modalBackdrop.addEventListener('click', (e) => {
            if (e.target === modalBackdrop) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal();
        });
    }
}

/* --- HEADER, CENTERED GLASS MENU & SCROLL PROGRESS --- */
function initHeaderAndScroll() {
    const navbar = document.getElementById('navbar');
    const mobileMenu = document.getElementById('mobile-menu');
    const navMenu = document.getElementById('nav-menu');
    const navBackdrop = document.getElementById('nav-backdrop');
    const currentPath = window.location.pathname.replace(/\/$/, '') || '/';

    document.querySelectorAll('.nav-link').forEach((link) => {
        const href = link.getAttribute('href') || '';
        const normalizedHref = href === '/' ? '/' : href.replace(/\/$/, '');
        if (currentPath === normalizedHref || (currentPath === '/index' && normalizedHref === '/')) {
            link.classList.add('active');
        }
    });

    function setMenuOpen(open) {
        if (!mobileMenu || !navMenu) return;
        navMenu.classList.toggle('open', open);
        navBackdrop?.classList.toggle('open', open);
        mobileMenu.setAttribute('aria-expanded', String(open));
        mobileMenu.innerHTML = open ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
    }

    if (mobileMenu && navMenu) {
        mobileMenu.addEventListener('click', () => {
            const nextState = !navMenu.classList.contains('open');
            setMenuOpen(nextState);
        });

        navBackdrop?.addEventListener('click', () => setMenuOpen(false));

        navMenu.querySelectorAll('.nav-link').forEach((link) => {
            link.addEventListener('click', () => setMenuOpen(false));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navMenu.classList.contains('open')) {
                setMenuOpen(false);
                mobileMenu.focus();
            }
        });
    }

    const backToTopBtn = document.getElementById('backToTopBtn');
    const myBar = document.getElementById('myBar');

    function updateScrollEffects() {
        const y = window.scrollY;
        if (navbar) {
            navbar.classList.toggle('scrolled', y > 18);
        }
        if (backToTopBtn) {
            backToTopBtn.classList.toggle('show', y > 320);
        }
        if (myBar) {
            const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            const scrolled = height > 0 ? (y / height) * 100 : 0;
            myBar.style.width = `${scrolled}%`;
        }
    }

    window.addEventListener('scroll', updateScrollEffects, { passive: true });
    updateScrollEffects();

    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
}

function initNewsletterAJAX() {
    document.addEventListener('submit', async (event) => {
        if (!event.target || event.target.id !== 'nova-newsletter-form') return;

        event.preventDefault();
        const form = event.target;
        const btnSubmit = document.getElementById('btn-newsletter-submit');
        const statusEl = document.getElementById('newsletter-status');
        const originalText = btnSubmit.textContent;

        if (statusEl) {
            statusEl.textContent = '';
            statusEl.className = 'newsletter-status';
        }

        btnSubmit.textContent = 'Enviando...';
        btnSubmit.disabled = true;

        try {
            const response = await fetch(form.action, {
                method: form.method || 'POST',
                body: new FormData(form),
                headers: { Accept: 'application/json' },
            });

            if (response.ok) {
                window.location.href = '/gracias';
                return;
            }
            throw new Error('Submission failed');
        } catch {
            if (statusEl) {
                statusEl.textContent = 'No pudimos enviar tu solicitud ahora. Escríbenos por WhatsApp.';
                statusEl.classList.add('is-error');
            }
            btnSubmit.textContent = originalText;
            btnSubmit.disabled = false;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    await Promise.all([
        includeComponent('header-container', '/assets/pages/layouts/header.html'),
        includeComponent('footer-container', '/assets/pages/layouts/footer.html'),
    ]);

    initHeaderAndScroll();
    initScrollAnimations();
    initInteractiveSurfaces();
    initNewsletterAJAX();
    initPortfolioShowcase();
    initQuoteEstimator();
    initFaqAccordion();
    initBlogInteractive();
});