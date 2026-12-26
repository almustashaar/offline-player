#!/usr/bin/env node
/**
 * Zero-dependency Wi-Fi File Transfer Server for Offline Player (iOS)
 * Run on your PC/Mac:  node wifi-server/server.js
 * Then open the printed URL in your computer browser, drop files in,
 * and tap "Connect & Fetch Files" in the Offline Player app on your iPhone.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 8080;
const SHARED_DIR = path.join(__dirname, 'shared');

if (!fs.existsSync(SHARED_DIR)) {
  fs.mkdirSync(SHARED_DIR, { recursive: true });
}

function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

const MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.zip': 'application/zip',
};

function sanitizeFileName(name) {
  return path.basename(decodeURIComponent(name || 'file')).replace(/[^\w.\-\u0600-\u06FF ]+/g, '_');
}

function listFiles(host) {
  const entries = fs.readdirSync(SHARED_DIR).filter((f) => !f.startsWith('.'));
  return entries
    .map((fileName) => {
      const fullPath = path.join(SHARED_DIR, fileName);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) return null;
      const ext = path.extname(fileName).toLowerCase();
      return {
        name: fileName,
        size: stat.size,
        modifiedAt: stat.mtimeMs,
        mimeType: MIME_TYPES[ext] || 'application/octet-stream',
        url: `http://${host}/files/${encodeURIComponent(fileName)}`,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.modifiedAt - a.modifiedAt);
}

const HTML_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Offline Player — Wi-Fi Transfer</title>
<style>
  :root { --bg:#09090d; --card:#14141b; --accent:#fa2d48; --text:#f7f7fa; --muted:#8e8ea0; --border:rgba(255,255,255,0.1); }
  * { box-sizing:border-box; }
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); min-height:100vh; padding:32px 16px; }
  .wrap { max-width:720px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:26px; display:flex; align-items:center; gap:10px; }
  .dot { width:12px; height:12px; border-radius:50%; background:var(--accent); display:inline-block; }
  p.sub { color:var(--muted); margin:0 0 24px; font-size:14px; }
  .drop { border:2px dashed var(--border); background:var(--card); border-radius:18px; padding:40px 20px; text-align:center; cursor:pointer; transition:.2s; }
  .drop.active { border-color:var(--accent); background:rgba(250,45,72,0.08); }
  .btn { background:var(--accent); color:#fff; border:0; border-radius:12px; padding:11px 20px; font-size:14px; font-weight:600; cursor:pointer; margin-top:12px; }
  .list { margin-top:24px; background:var(--card); border:1px solid var(--border); border-radius:18px; overflow:hidden; }
  .item { display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid var(--border); gap:12px; }
  .item:last-child { border-bottom:0; }
  .name { font-size:14px; font-weight:500; word-break:break-all; }
  .meta { font-size:12px; color:var(--muted); margin-top:3px; }
  .actions a, .actions button { color:var(--text); text-decoration:none; background:rgba(255,255,255,0.08); border:0; padding:7px 12px; border-radius:9px; font-size:12px; cursor:pointer; margin-left:6px; }
  .actions button.del { color:#ff453a; }
  #status { margin-top:14px; font-size:13px; color:#30d158; min-height:18px; }
  .empty { padding:28px; text-align:center; color:var(--muted); font-size:14px; }
  .tip { margin-top:18px; padding:14px 16px; border-radius:14px; background:rgba(10,132,255,0.1); border:1px solid rgba(10,132,255,0.25); font-size:13px; color:#9ecbff; line-height:1.6; }
</style>
</head>
<body>
<div class="wrap">
  <h1><span class="dot"></span> Offline Player — Wi-Fi Transfer</h1>
  <p class="sub">Drop MP3, M4A, MP4, MOV, PDF, or images here, then fetch them from your iPhone on the same Wi-Fi.</p>
  <div class="drop" id="drop">
    <div><strong>Drag &amp; drop files here</strong> or click to choose</div>
    <input type="file" id="picker" multiple hidden />
    <button class="btn" type="button" onclick="document.getElementById('picker').click()">Choose Files</button>
    <div id="status"></div>
  </div>
  <div class="tip">
    iPhone URL: <strong id="url"></strong><br />
    Open <strong>Offline Player → Transfer → Wi-Fi File Transfer</strong> and enter this URL.
  </div>
  <div class="list" id="list"><div class="empty">Loading files...</div></div>
</div>
<script>
  document.getElementById('url').textContent = location.origin;
  const drop = document.getElementById('drop');
  const picker = document.getElementById('picker');
  const statusEl = document.getElementById('status');
  const listEl = document.getElementById('list');

  function fmt(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }

  async function refresh() {
    const res = await fetch('/api/files');
    const data = await res.json();
    if (!data.files.length) {
      listEl.innerHTML = '<div class="empty">No files uploaded yet.</div>';
      return;
    }
    listEl.innerHTML = data.files.map(f => \`
      <div class="item">
        <div>
          <div class="name">\${f.name}</div>
          <div class="meta">\${fmt(f.size)} • \${f.mimeType}</div>
        </div>
        <div class="actions">
          <a href="\${f.url}" download>Download</a>
          <button class="del" onclick="removeFile('\${encodeURIComponent(f.name)}')">Delete</button>
        </div>
      </div>
    \`).join('');
  }

  async function removeFile(encoded) {
    await fetch('/api/files/' + encoded, { method: 'DELETE' });
    refresh();
  }

  async function uploadFiles(files) {
    for (const file of files) {
      statusEl.textContent = 'Uploading ' + file.name + '...';
      await fetch('/api/upload?name=' + encodeURIComponent(file.name), {
        method: 'POST',
        body: file
      });
    }
    statusEl.textContent = 'Upload complete! Pull them on your iPhone.';
    refresh();
  }

  picker.addEventListener('change', (e) => uploadFiles(e.target.files));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('active'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('active'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('active');
    uploadFiles(e.dataTransfer.files);
  });

  refresh();
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const host = req.headers.host || `${getLocalIP()}:${PORT}`;

  if (req.method === 'GET' && parsed.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML_PAGE);
    return;
  }

  if (req.method === 'GET' && parsed.pathname === '/api/files') {
    const files = listFiles(host);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ files }));
    return;
  }

  if (req.method === 'POST' && parsed.pathname === '/api/upload') {
    const fileName = sanitizeFileName(parsed.searchParams.get('name') || `file_${Date.now()}`);
    const outPath = path.join(SHARED_DIR, fileName);
    const stream = fs.createWriteStream(outPath);
    req.pipe(stream);
    stream.on('finish', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, name: fileName }));
    });
    stream.on('error', (err) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (req.method === 'DELETE' && parsed.pathname.startsWith('/api/files/')) {
    const fileName = sanitizeFileName(parsed.pathname.replace('/api/files/', ''));
    const fullPath = path.join(SHARED_DIR, fileName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === 'GET' && parsed.pathname.startsWith('/files/')) {
    const fileName = sanitizeFileName(parsed.pathname.replace('/files/', ''));
    const fullPath = path.join(SHARED_DIR, fileName);
    if (!fs.existsSync(fullPath)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    const stat = fs.statSync(fullPath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Content-Disposition': `inline; filename="${fileName}"`,
    });
    fs.createReadStream(fullPath).pipe(res);
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log('\n================================================');
  console.log(' Offline Player — Wi-Fi File Transfer Server');
  console.log('================================================');
  console.log(` Local URL (PC):     http://localhost:${PORT}`);
  console.log(` Wi-Fi URL (iPhone): http://${ip}:${PORT}`);
  console.log(` Shared folder:      ${SHARED_DIR}`);
  console.log('================================================\n');
});
