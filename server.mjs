import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_DIR = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT || 4001)
const BACKEND_URL = new URL(process.env.BACKEND_URL || 'http://backend:8000')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
}

function proxyToBackend(req, res) {
  const headers = { ...req.headers, host: BACKEND_URL.host }
  const upstream = http.request(
    {
      hostname: BACKEND_URL.hostname,
      port: BACKEND_URL.port || 80,
      path: req.url,
      method: req.method,
      headers,
    },
    (upRes) => {
      res.writeHead(upRes.statusCode || 502, upRes.headers)
      upRes.pipe(res)
    },
  )
  upstream.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ detail: 'Backend unavailable', error: err.message }))
    }
  })
  req.pipe(upstream)
}

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase()
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`)
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  fs.createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0]
  if (reqPath.startsWith('/api/') || reqPath === '/api' || reqPath.startsWith('/media/') || reqPath === '/health') {
    return proxyToBackend(req, res)
  }

  let decoded = reqPath
  try {
    decoded = decodeURIComponent(reqPath)
  } catch {
    res.writeHead(400)
    return res.end('Bad Request')
  }

  const normalized = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '')
  const candidate = path.resolve(DIST_DIR, '.' + (normalized.startsWith('/') ? normalized : '/' + normalized))

  if (candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return serveFile(candidate, res)
  }
  return serveFile(path.join(DIST_DIR, 'index.html'), res)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Nedayemasjed Frontend listening on http://0.0.0.0:${PORT} -> proxy ${BACKEND_URL.origin}`)
})
