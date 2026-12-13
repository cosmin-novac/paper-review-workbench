const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3456;
const DIR = __dirname;
const LEGACY_SNAPSHOTS_DIR = path.join(DIR, 'snapshots');
const PAPERS_DIR = path.join(DIR, 'papers');
const HTML_FILE = path.join(DIR, 'index.html');

if (!fs.existsSync(LEGACY_SNAPSHOTS_DIR)) {
  fs.mkdirSync(LEGACY_SNAPSHOTS_DIR, { recursive: true });
}
if (!fs.existsSync(PAPERS_DIR)) {
  fs.mkdirSync(PAPERS_DIR, { recursive: true });
}

function sanitizeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function extractTitleFromHtml(html) {
  if (typeof html !== 'string') return '';
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!m) return '';
  return m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function listVersionsInDir(snapDir) {
  if (!fs.existsSync(snapDir)) return [];
  try {
    const files = fs.readdirSync(snapDir).filter(f => f.toLowerCase().endsWith('.json'));
    const versions = files.map(f => {
      const ver = f.replace(/\.json$/i, '');
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(snapDir, f), 'utf8'));
        return {
          version: parsed.version || ver,
          label: parsed.label || ver.toUpperCase(),
          title: parsed.title || extractTitleFromHtml(parsed.manuscriptHtml) || '',
          diffCount: Array.isArray(parsed.diffs) ? parsed.diffs.length : 0
        };
      } catch (e) {
        return { version: ver, label: ver.toUpperCase(), title: '', diffCount: 0 };
      }
    });
    versions.sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));
    return versions;
  } catch (err) {
    console.error(`Error listing snapshots in ${snapDir}:`, err.message);
    return [];
  }
}

function resolvePaperPaths(paperId) {
  const safeId = sanitizeId(paperId);
  if (!safeId || safeId === 'default') {
    return {
      id: 'default',
      dir: DIR,
      snapshotsDir: LEGACY_SNAPSHOTS_DIR,
      stateFile: path.join(DIR, 'review_state.json'),
      feedbackFile: path.join(DIR, 'review_feedback.md'),
      metaFile: path.join(DIR, 'paper.json')
    };
  }
  const pDir = path.join(PAPERS_DIR, safeId);
  const subSnap = path.join(pDir, 'snapshots');
  const snapshotsDir = fs.existsSync(subSnap) ? subSnap : pDir;
  return {
    id: safeId,
    dir: pDir,
    snapshotsDir,
    stateFile: path.join(pDir, 'review_state.json'),
    feedbackFile: path.join(pDir, 'review_feedback.md'),
    metaFile: path.join(pDir, 'paper.json')
  };
}

function readPaperMeta(metaFile) {
  try {
    if (fs.existsSync(metaFile)) {
      return JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    }
  } catch (e) {}
  return {};
}

function listPapers() {
  const papers = [];

  // 1. Legacy/root paper in ./snapshots/
  const legacyVersions = listVersionsInDir(LEGACY_SNAPSHOTS_DIR);
  if (legacyVersions.length > 0) {
    const meta = readPaperMeta(path.join(DIR, 'paper.json'));
    const latest = legacyVersions[legacyVersions.length - 1];
    const title = meta.title || latest.title || 'Manuscript (Default)';
    papers.push({
      id: 'default',
      title,
      versions: legacyVersions.map(({ version, label, diffCount }) => ({ version, label, diffCount }))
    });
  }

  // 2. Additional papers in ./papers/<paperId>/
  if (fs.existsSync(PAPERS_DIR)) {
    const entries = fs.readdirSync(PAPERS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const safeId = sanitizeId(entry.name);
      if (!safeId || safeId === 'default') continue;
      const paths = resolvePaperPaths(safeId);
      const versions = listVersionsInDir(paths.snapshotsDir).filter(v => v.version !== 'paper' && v.version !== 'review_state');
      const meta = readPaperMeta(paths.metaFile);
      const latest = versions.length ? versions[versions.length - 1] : null;
      const fallbackTitle = safeId.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const title = meta.title || (latest && latest.title) || fallbackTitle;
      papers.push({
        id: safeId,
        title,
        versions: versions.map(({ version, label, diffCount }) => ({ version, label, diffCount }))
      });
    }
  }

  return papers;
}

function readSnapshot(paperId, ver) {
  const safeVer = sanitizeId(ver);
  if (!safeVer) return null;
  const { snapshotsDir } = resolvePaperPaths(paperId);
  if (!fs.existsSync(snapshotsDir)) return null;

  const exactPath = path.join(snapshotsDir, `${safeVer}.json`);
  if (fs.existsSync(exactPath)) {
    try {
      return JSON.parse(fs.readFileSync(exactPath, 'utf8'));
    } catch (err) {
      console.error(`Invalid JSON in ${exactPath}:`, err.message);
      return null;
    }
  }

  const files = fs.readdirSync(snapshotsDir).filter(f => f.toLowerCase().endsWith('.json'));
  for (const f of files) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(snapshotsDir, f), 'utf8'));
      if (String(parsed.version || '').toLowerCase() === safeVer.toLowerCase()) {
        return parsed;
      }
    } catch (e) {}
  }
  return null;
}

function readState(paperId) {
  const { stateFile } = resolvePaperPaths(paperId);
  try {
    if (fs.existsSync(stateFile)) {
      return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    }
  } catch (err) {
    console.error(`Error reading state file (${stateFile}):`, err.message);
  }
  return { statuses: {}, comments: {}, customNotes: [], updatedAt: null };
}

function writeAtomic(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html')) {
    try {
      const content = fs.readFileSync(HTML_FILE, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(content);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Failed to load index.html: ' + err.message);
    }
    return;
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/papers') {
    const papers = listPapers();
    console.log(`[GET /api/papers] count=${papers.length} -> ${papers.map(p => `${p.id}(${p.versions.length})`).join(', ')}`);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ papers }));
    return;
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/snapshots') {
    const paperId = reqUrl.searchParams.get('paper') || 'default';
    const { snapshotsDir } = resolvePaperPaths(paperId);
    const versions = listVersionsInDir(snapshotsDir).map(({ version, label, diffCount }) => ({ version, label, diffCount }));
    console.log(`[GET /api/snapshots] paper=${paperId}, versions=${versions.map(v => v.version).join(',')}`);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ paper: paperId, versions }));
    return;
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/snapshot') {
    const paperId = reqUrl.searchParams.get('paper') || 'default';
    const ver = reqUrl.searchParams.get('ver');
    const snap = readSnapshot(paperId, ver);
    if (!snap) {
      console.warn(`[GET /api/snapshot] not found for paper=${paperId}, ver=${ver}`);
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Snapshot not found' }));
      return;
    }
    console.log(`[GET /api/snapshot] paper=${paperId}, ver=${snap.version || ver}, diffs=${(snap.diffs || []).length}`);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(snap));
    return;
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/state') {
    const paperId = reqUrl.searchParams.get('paper') || 'default';
    const state = readState(paperId);
    const nonPending = Object.values(state.statuses || {}).filter(v => v && v !== 'pending').length;
    console.log(`[GET /api/state] paper=${paperId}, non-pending=${nonPending}, notes=${(state.customNotes || []).length}, updatedAt=${state.updatedAt}`);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(state));
    return;
  }

  if (req.method === 'POST' && reqUrl.pathname === '/api/state') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 10 * 1024 * 1024) {
        res.writeHead(413);
        res.end('Payload too large');
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const paperId = reqUrl.searchParams.get('paper') || payload.paper || 'default';
        const { stateFile, feedbackFile } = resolvePaperPaths(paperId);
        const state = {
          paper: paperId,
          activeVersion: payload.activeVersion || undefined,
          statuses: payload.statuses || {},
          comments: payload.comments || {},
          customNotes: Array.isArray(payload.customNotes) ? payload.customNotes : [],
          updatedAt: new Date().toISOString()
        };
        writeAtomic(stateFile, JSON.stringify(state, null, 2));
        if (typeof payload.markdown === 'string') {
          writeAtomic(feedbackFile, payload.markdown);
        }
        const nonPending = Object.values(state.statuses || {}).filter(v => v && v !== 'pending').length;
        console.log(`[POST /api/state] paper=${paperId} saved -> non-pending=${nonPending}, notes=${state.customNotes.length}, at=${state.updatedAt}`);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, paper: paperId, updatedAt: state.updatedAt }));
      } catch (err) {
        console.error('[POST /api/state] Save error:', err.message);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('=======================================================');
  console.log('  Paper Review Workbench');
  console.log('=======================================================');
  console.log(`  Open in browser : http://localhost:${PORT}`);
  console.log(`  Default paper   : ${LEGACY_SNAPSHOTS_DIR}`);
  console.log(`  Extra papers    : ${PAPERS_DIR}`);
  console.log('  Press Ctrl+C to stop.');
  console.log('=======================================================');
  console.log('');
});
