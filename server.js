import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BLOCKED_FILES = new Set([
  '/.htaccess',
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/.env',
  '/.env.example',
]);

// Security headers & sensitive file blocking (replicating .htaccess behavior)
app.use((req, res, next) => {
  if (BLOCKED_FILES.has(req.path)) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  next();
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
