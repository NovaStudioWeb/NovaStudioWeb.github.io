import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const SITE_ORIGIN = 'https://novastudioweb.github.io';
const WHATSAPP_NUMBER = '18295282607';

const ADMIN_DIR = path.resolve(__dirname, 'admin');
const ADMIN_CRED_FILE = path.resolve(ADMIN_DIR, '.admin-cred.json');
const PROJECTS_FILE = path.resolve(__dirname, 'assets', 'data', 'proyectos.json');
const CASES_DIR = path.resolve(__dirname, 'cases');
const SITEMAP_FILE = path.resolve(__dirname, 'sitemap.xml');
const ASSETS_IMG_DIR = path.resolve(__dirname, 'assets', 'img');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const BLOCKED_FILES = new Set([
  '/.htaccess',
  '/.gitignore',
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/.env',
  '/.env.example',
  '/admin/.admin-cred.json',
]);

app.use(express.json({ limit: '1mb' }));

// Security headers & sensitive file blocking
app.use((req, res, next) => {
  const normalizedPath = path.posix.normalize(req.path);
  if (BLOCKED_FILES.has(normalizedPath) || normalizedPath.startsWith('/admin/.')) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  next();
});

// --- Helpers ---
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSafeUrl(value, allowRelative = true) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeSlug(raw) {
  const cleaned = String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('caso-') ? cleaned : `caso-${cleaned}`;
}

function resolveInside(baseDir, targetSegment) {
  const resolved = path.resolve(baseDir, targetSegment);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Ruta fuera del directorio permitido');
  }
  return resolved;
}

function hashPasscode(passcode, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasscode(passcode, salt, expectedHash) {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getEnvPasscode() {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function readClaimedCred() {
  try {
    if (!fs.existsSync(ADMIN_CRED_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_CRED_FILE, 'utf8'));
    if (raw && typeof raw.salt === 'string' && typeof raw.hash === 'string') {
      return raw;
    }
  } catch {
    return null;
  }
  return null;
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sesión no autorizada.' });
  }
  const token = authHeader.slice(7).trim();
  const session = verifyToken(token);
  if (!session || session.role !== 'admin') {
    return res.status(401).json({ error: 'Sesión expirada o inválida.' });
  }
  req.adminSession = session;
  return next();
}

function readProjects() {
  if (!fs.existsSync(PROJECTS_FILE)) return [];
  const data = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
  return Array.isArray(data) ? data : [];
}

function writeProjects(projects) {
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2) + '\n', 'utf8');
}

function listCaseSlugs() {
  if (!fs.existsSync(CASES_DIR)) return [];
  return fs
    .readdirSync(CASES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name))
    .map((entry) => entry.name)
    .filter((slug) => fs.existsSync(path.join(CASES_DIR, slug, 'index.html')))
    .sort();
}

function syncSitemap() {
  const coreUrls = [
    { loc: `${SITE_ORIGIN}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${SITE_ORIGIN}/servicios`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_ORIGIN}/proyectos`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_ORIGIN}/nosotros`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_ORIGIN}/blog/`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${SITE_ORIGIN}/faq/`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_ORIGIN}/testimonios/`, changefreq: 'monthly', priority: '0.7' },
  ];

  const caseSlugs = listCaseSlugs();
  const caseUrls = caseSlugs.map((slug) => ({
    loc: `${SITE_ORIGIN}/cases/${slug}/`,
    changefreq: 'monthly',
    priority: '0.7',
  }));

  const allUrls = [...coreUrls, ...caseUrls];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>\n`;

  fs.writeFileSync(SITEMAP_FILE, xml, 'utf8');
  return allUrls.map((u) => u.loc);
}

function listImageAssets() {
  const groups = { proyectos: [], mockups: [] };
  for (const folder of ['proyectos', 'mockups']) {
    const dir = path.join(ASSETS_IMG_DIR, folder);
    if (fs.existsSync(dir)) {
      groups[folder] = fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((f) => f.isFile() && /\.(webp|png|jpg|jpeg|svg)$/i.test(f.name))
        .map((f) => `/assets/img/${folder}/${f.name}`)
        .sort();
    }
  }
  return groups;
}

function buildCaseHtml(payload) {
  const {
    slug,
    clientName,
    sectorBadge,
    heroTitlePrefix,
    heroTitleGradient,
    heroSubtitle,
    liveUrl,
    sectorLabel,
    servicesLabel,
    techLabel,
    challengeText,
    mockupImage,
    solutionParagraph1,
    solutionParagraph2,
    feature1Icon,
    feature1Title,
    feature1Desc,
    feature2Icon,
    feature2Title,
    feature2Desc,
    ctaTitle,
    ctaSubtitle,
    ctaButtonText,
    whatsappMessage,
  } = payload;

  const canonicalUrl = `${SITE_ORIGIN}/cases/${slug}/`;
  const ogImageUrl = mockupImage.startsWith('/') ? `${SITE_ORIGIN}${mockupImage}` : mockupImage;
  const waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    whatsappMessage ||
      `¡Hola! Vi el caso de ${clientName} y me interesa desarrollar un proyecto similar para mi negocio.`
  )}`;

  const safeIcon = (icon) => (/^fa-(solid|brands|regular)\s+fa-[a-z0-9-]+$/i.test(icon) ? icon : 'fa-solid fa-star');

  return `<!doctype html>
<html lang="es">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Caso de Éxito: ${escapeHtml(clientName)} | Nova Studio Web</title>

        <meta name="author" content="Nova Studio Web" />
        <meta name="description" content="${escapeHtml(heroSubtitle)}" />
        <meta name="keywords" content="${escapeHtml(clientName)}, ${escapeHtml(sectorBadge)}, diseño web RD, casos de éxito Nova Studio Web" />

        <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
        <meta property="og:type" content="article" />
        <meta property="og:title" content="${escapeHtml(clientName)} | Caso de Éxito Nova Studio Web" />
        <meta property="og:description" content="${escapeHtml(heroSubtitle)}" />
        <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
        <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
        <meta property="og:site_name" content="Nova Studio Web" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Caso de Éxito: ${escapeHtml(clientName)} | Nova Studio Web" />
        <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />

        <link rel="stylesheet" href="/assets/css/style.css">
        <link rel="stylesheet" href="/assets/css/casos.css">
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet" crossorigin="anonymous" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
        <link rel="icon" type="image/webp" href="/assets/img/logo_removed.webp">
    </head>

    <body>
        <div id="preloader">
            <div class="loader-content">
                <div class="loader-logo">NOVA STUDIO WEB</div>
                <div class="loader-line-container"><div class="loader-line"></div></div>
            </div>
        </div>

        <header id="header-container"></header>

        <main>
            <section class="case-hero">
                <div class="hero-glow glow-1"></div>
                <div class="container position-relative z-1 text-center">
                    <div class="case-badge mb-3">${escapeHtml(sectorBadge)}</div>
                    <h1 class="hero-title">${escapeHtml(heroTitlePrefix)} <span class="text-gradient">${escapeHtml(heroTitleGradient)}</span></h1>
                    <p class="hero-subtitle mx-auto">
                        ${escapeHtml(heroSubtitle)}
                    </p>
                    <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary mt-3 d-inline-flex">
                        Visitar Proyecto en Vivo <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            </section>

            <section class="case-stats-section">
                <div class="container">
                    <div class="stats-grid">
                        <div class="stat-item">
                            <span class="stat-label">Cliente</span>
                            <strong class="stat-value">${escapeHtml(clientName)}</strong>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Sector</span>
                            <strong class="stat-value">${escapeHtml(sectorLabel)}</strong>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Servicios</span>
                            <strong class="stat-value">${escapeHtml(servicesLabel)}</strong>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Tecnología</span>
                            <strong class="stat-value">${escapeHtml(techLabel)}</strong>
                        </div>
                    </div>
                </div>
            </section>

            <section class="case-story-section py-5">
                <div class="container" style="max-width: 900px;">

                    <div class="story-block mb-5">
                        <h2 class="text-white mb-3"><i class="fa-solid fa-circle-exclamation text-gradient"></i> El Reto Comercial</h2>
                        <p class="text-muted fs-5">${escapeHtml(challengeText)}</p>
                    </div>

                    <div class="case-mockup my-5 text-center">
                        <img src="${escapeHtml(mockupImage)}" alt="Mockup del proyecto ${escapeHtml(clientName)}" class="img-fluid rounded-4 shadow-lg border border-dark">
                    </div>

                    <div class="story-block mb-5">
                        <h2 class="text-white mb-3"><i class="fa-solid fa-lightbulb text-gradient"></i> La Solución Nova Studio</h2>
                        <p class="text-muted fs-5">${escapeHtml(solutionParagraph1)}</p>
                        ${solutionParagraph2 ? `<p class="text-muted fs-5">${escapeHtml(solutionParagraph2)}</p>` : ''}
                    </div>

                    <div class="case-features row g-4 mt-4">
                        <div class="col-md-6">
                            <div class="feature-card">
                                <i class="${safeIcon(feature1Icon)}"></i>
                                <h4>${escapeHtml(feature1Title)}</h4>
                                <p>${escapeHtml(feature1Desc)}</p>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="feature-card">
                                <i class="${safeIcon(feature2Icon)}"></i>
                                <h4>${escapeHtml(feature2Title)}</h4>
                                <p>${escapeHtml(feature2Desc)}</p>
                            </div>
                        </div>
                    </div>

                </div>
            </section>

            <section class="case-cta text-center py-5">
                <div class="container">
                    <h2 class="text-white mb-3">${escapeHtml(ctaTitle)}</h2>
                    <p class="text-muted mb-4 fs-5">${escapeHtml(ctaSubtitle)}</p>
                    <a href="${escapeHtml(waHref)}" class="btn-primary-final" target="_blank" rel="noopener noreferrer">
                        ${escapeHtml(ctaButtonText)} <i class="fa-brands fa-whatsapp"></i>
                    </a>
                </div>
            </section>
        </main>

        <footer id="footer-container"></footer>

        <script src="/assets/js/main.js"></script>
        <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js" crossorigin="anonymous"></script>
    </body>
</html>
`;
}

// --- Local Admin Auth & API Routes (only active when local admin exists) ---
app.get('/api/admin/auth/status', (req, res) => {
  const envPasscode = getEnvPasscode();
  const claimed = readClaimedCred();
  const needsSetup = !envPasscode && !claimed;
  res.json({ needsSetup });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return res.status(409).json({ error: 'Ya existe una clave configurada en el entorno.' });
  }
  if (readClaimedCred()) {
    return res.status(409).json({ error: 'La contraseña local ya fue configurada.' });
  }
  const passcode = String(req.body?.passcode ?? '').trim();
  if (passcode.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }
  if (!fs.existsSync(ADMIN_DIR)) {
    fs.mkdirSync(ADMIN_DIR, { recursive: true });
  }
  const cred = hashPasscode(passcode);
  fs.writeFileSync(ADMIN_CRED_FILE, JSON.stringify(cred, null, 2), { encoding: 'utf8', flag: 'wx' });
  const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
  return res.json({ token });
});

app.post('/api/admin/auth/login', (req, res) => {
  const passcode = String(req.body?.passcode ?? '').trim();
  if (!passcode) {
    return res.status(400).json({ error: 'Ingresa tu contraseña de administrador.' });
  }

  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ error: 'Contraseña incorrecta.' });
    }
    const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
    return res.json({ token });
  }

  const claimed = readClaimedCred();
  if (!claimed) {
    return res.status(400).json({ error: 'Primero debes configurar la contraseña inicial.' });
  }
  if (!verifyPasscode(passcode, claimed.salt, claimed.hash)) {
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }
  const token = signToken({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS });
  return res.json({ token });
});

app.get('/api/admin/overview', requireAdminAuth, (req, res) => {
  const projects = readProjects();
  const cases = listCaseSlugs();
  const assets = listImageAssets();
  res.json({ projects, cases, assets });
});

app.post('/api/admin/projects', requireAdminAuth, (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  const image = sanitizeSafeUrl(req.body?.image, true);
  const link = sanitizeSafeUrl(req.body?.link, false);
  const caselink = sanitizeSafeUrl(req.body?.caselink, true);
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : [];
  const features = Array.isArray(req.body?.features)
    ? req.body.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 4)
    : [];

  if (!title || !description || !image || !link || !caselink) {
    return res.status(400).json({
      error: 'Completa título, descripción, imagen, enlace en vivo (http/https) y ruta del caso.',
    });
  }

  const projects = readProjects();
  const editId = Number(req.body?.id);

  if (Number.isInteger(editId) && editId > 0) {
    const idx = projects.findIndex((p) => p.id === editId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Proyecto no encontrado.' });
    }
    projects[idx] = { id: editId, title, description, image, tags, features, link, caselink };
    writeProjects(projects);
    return res.json({ project: projects[idx], projects });
  }

  const maxId = projects.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
  const newProject = { id: maxId + 1, title, description, image, tags, features, link, caselink };
  projects.push(newProject);
  writeProjects(projects);
  return res.status(201).json({ project: newProject, projects });
});

app.delete('/api/admin/projects/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID inválido.' });
  }
  const projects = readProjects();
  const nextProjects = projects.filter((p) => p.id !== id);
  if (nextProjects.length === projects.length) {
    return res.status(404).json({ error: 'Proyecto no encontrado.' });
  }
  writeProjects(nextProjects);
  return res.json({ projects: nextProjects });
});

app.post('/api/admin/cases', requireAdminAuth, (req, res) => {
  const clientName = String(req.body?.clientName ?? '').trim();
  const slug = sanitizeSlug(req.body?.slug || clientName);
  const sectorBadge = String(req.body?.sectorBadge ?? '').trim();
  const heroSubtitle = String(req.body?.heroSubtitle ?? '').trim();
  const liveUrl = sanitizeSafeUrl(req.body?.liveUrl, false);
  const mockupImage = sanitizeSafeUrl(req.body?.mockupImage, true);
  const challengeText = String(req.body?.challengeText ?? '').trim();
  const solutionParagraph1 = String(req.body?.solutionParagraph1 ?? '').trim();

  if (!slug || !clientName || !sectorBadge || !heroSubtitle || !liveUrl || !mockupImage || !challengeText || !solutionParagraph1) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios para generar el caso de estudio.',
    });
  }

  const caseDir = resolveInside(CASES_DIR, slug);
  const caseFile = resolveInside(caseDir, 'index.html');
  const overwrite = Boolean(req.body?.overwrite);

  if (fs.existsSync(caseFile) && !overwrite) {
    return res.status(409).json({
      error: `Ya existe el caso "${slug}". Usa otro slug o marca sobrescribir.`,
    });
  }

  const words = clientName.split(/\s+/);
  const heroTitlePrefix = String(req.body?.heroTitlePrefix ?? '').trim() || (words.length > 1 ? words.slice(0, -1).join(' ') : 'Caso');
  const heroTitleGradient = String(req.body?.heroTitleGradient ?? '').trim() || words[words.length - 1];

  const html = buildCaseHtml({
    slug,
    clientName,
    sectorBadge,
    heroTitlePrefix,
    heroTitleGradient,
    heroSubtitle,
    liveUrl,
    sectorLabel: String(req.body?.sectorLabel ?? sectorBadge).trim(),
    servicesLabel: String(req.body?.servicesLabel ?? 'Diseño UX/UI, Desarrollo Web, SEO').trim(),
    techLabel: String(req.body?.techLabel ?? 'HTML5, CSS3, JavaScript').trim(),
    challengeText,
    mockupImage,
    solutionParagraph1,
    solutionParagraph2: String(req.body?.solutionParagraph2 ?? '').trim(),
    feature1Icon: String(req.body?.feature1Icon ?? 'fa-solid fa-bolt').trim(),
    feature1Title: String(req.body?.feature1Title ?? 'Velocidad y Conversión').trim(),
    feature1Desc: String(req.body?.feature1Desc ?? 'Estructura optimizada para móviles y contacto directo.').trim(),
    feature2Icon: String(req.body?.feature2Icon ?? 'fa-brands fa-whatsapp').trim(),
    feature2Title: String(req.body?.feature2Title ?? 'Cierre por WhatsApp').trim(),
    feature2Desc: String(req.body?.feature2Desc ?? 'Flujo claro para convertir visitas en consultas reales.').trim(),
    ctaTitle: String(req.body?.ctaTitle ?? '¿Tu negocio necesita una transformación similar?').trim(),
    ctaSubtitle: String(req.body?.ctaSubtitle ?? 'Diseñamos tu sitio web, menú digital o identidad visual desde RD$3,500 según tu plan.').trim(),
    ctaButtonText: String(req.body?.ctaButtonText ?? 'Cotizar mi Proyecto').trim(),
    whatsappMessage: String(req.body?.whatsappMessage ?? '').trim(),
  });

  fs.mkdirSync(caseDir, { recursive: true });
  fs.writeFileSync(caseFile, html, 'utf8');

  let projects = readProjects();
  if (req.body?.addToJson) {
    const cardImage = sanitizeSafeUrl(req.body?.projectCardImage, true) || mockupImage;
    const caselink = `/cases/${slug}/`;
    const tags = Array.isArray(req.body?.tags) && req.body.tags.length > 0
      ? req.body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : [sectorBadge.split('/')[0].trim() || 'Web Informativa', 'SEO'];
    const features = [
      String(req.body?.feature1Title ?? 'Diseño UX/UI').trim(),
      String(req.body?.feature2Title ?? 'WhatsApp Directo').trim(),
    ];

    const existingIdx = projects.findIndex((p) => p.caselink === caselink);
    if (existingIdx !== -1) {
      projects[existingIdx] = {
        ...projects[existingIdx],
        title: clientName,
        description: heroSubtitle,
        image: cardImage,
        tags,
        features,
        link: liveUrl,
        caselink,
      };
    } else {
      const maxId = projects.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
      projects.push({
        id: maxId + 1,
        title: clientName,
        description: heroSubtitle,
        image: cardImage,
        tags,
        features,
        link: liveUrl,
        caselink,
      });
    }
    writeProjects(projects);
  }

  let sitemapUrls = [];
  if (req.body?.updateSitemap !== false) {
    sitemapUrls = syncSitemap();
  }

  return res.status(201).json({
    slug,
    caselink: `/cases/${slug}/`,
    cases: listCaseSlugs(),
    projects,
    sitemapUrls,
  });
});

app.delete('/api/admin/cases/:slug', requireAdminAuth, (req, res) => {
  const rawSlug = String(req.params.slug ?? '').trim();
  if (!/^[a-z0-9-]+$/.test(rawSlug)) {
    return res.status(400).json({ error: 'Slug inválido.' });
  }
  const caseDir = resolveInside(CASES_DIR, rawSlug);
  if (!fs.existsSync(caseDir)) {
    return res.status(404).json({ error: 'Caso no encontrado.' });
  }
  fs.rmSync(caseDir, { recursive: true, force: true });
  const sitemapUrls = syncSitemap();
  return res.json({ cases: listCaseSlugs(), sitemapUrls });
});

app.post('/api/admin/sitemap/sync', requireAdminAuth, (req, res) => {
  const urls = syncSitemap();
  res.json({ urls });
});

// Serve static files with clean URL support (.html extensionless resolution)
app.use(
  express.static(__dirname, {
    extensions: ['html'],
    index: 'index.html',
  })
);

// Handle .html links that map to directory index pages (e.g. /faq.html -> /faq/index.html)
app.get('/*.html', (req, res, next) => {
  const cleanName = req.path.slice(1, -5);
  const dirIndex = path.join(__dirname, cleanName, 'index.html');
  if (fs.existsSync(dirIndex)) {
    return res.sendFile(dirIndex);
  }
  return next();
});

// Custom 404 page
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Nova Studio Web server running at http://${HOST}:${PORT}`);
});
