import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveUser } from './lib/platform.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, 'public');
const apiNames = new Set([
  'admin','bootstrap-super-admin','communities','cv-source','discover','exports',
  'feed','generate-cv','messages','network','notifications','opportunities',
  'people','portfolio','profile-photo','profile','public-profile','recruiter-search',
  'referrals','upload','uploads','verification'
]);

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const multipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 }
});

app.get('/health', (_req, res) => res.json({ ok: true, service: 'OrgConnect' }));
app.get('/api/config', (_req, res) => {
  const url = process.env.SUPABASE_URL || '';
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !anonKey) return res.status(503).json({ error: 'Supabase public configuration is not set.' });
  res.set('Cache-Control', 'no-store');
  res.json({ supabaseUrl: url, supabaseAnonKey: anonKey });
});

app.all('/api/:endpoint', multipart.any(), async (req, res) => {
  const endpoint = String(req.params.endpoint || '');
  if (!apiNames.has(endpoint)) return res.status(404).json({ error: 'API endpoint not found.' });

  try {
    const authHeader = req.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    req.user = await resolveUser(token);
    const handler = await import(`./api/${endpoint}.js`);

    if (Array.isArray(handler.methods) && !handler.methods.includes(req.method)) {
      return res.status(405).json({ error: 'Method not allowed.' });
    }
    if (handler.access === 'user' && !req.user) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }

    req.files = (req.files || []).map(file => ({
      field: file.fieldname,
      filename: file.originalname,
      contentType: file.mimetype,
      buffer: file.buffer
    }));

    if (typeof handler.default !== 'function') {
      return res.status(500).json({ error: 'API handler is not configured.' });
    }
    return await handler.default(req, res);
  } catch (error) {
    console.error(`API ${endpoint} failed:`, error);
    if (!res.headersSent) {
      res.status(500).json({
        error: process.env.NODE_ENV === 'development'
          ? (error.message || 'Internal server error')
          : 'The request could not be completed. Please try again.'
      });
    }
  }
});

app.use(express.static(publicDir, { extensions: ['html'] }));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint not found.' });
  if (req.path === '/login') return res.sendFile(path.join(publicDir, 'login.html'));
  return res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`OrgConnect listening on port ${port}`);
});
