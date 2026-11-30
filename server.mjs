import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_DIR = path.resolve(__dirname, 'dist')
const DIST_PREFIX = DIST_DIR + path.sep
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

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg'])

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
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
      timeout: 30_000,
    },
    (upRes) => {
      res.writeHead(upRes.statusCode || 502, upRes.headers)
      upRes.pipe(res)
    },
  )
  upstream.on('timeout', () => {
    upstream.destroy(new Error('Upstream timeout'))
  })
  upstream.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ detail: 'Backend unavailable', error: err.message }))
    }
  })
  req.pipe(upstream)
}

function serveFile(filePath, req, res) {
  const ext = path.extname(filePath).toLowerCase()
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`)
  const acceptEnc = String(req.headers['accept-encoding'] || '')
  const headers = {
    ...SECURITY_HEADERS,
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    Vary: 'Accept-Encoding',
  }

  const stream = fs.createReadStream(filePath)
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(404)
      res.end('Not Found')
    }
  })

  if (COMPRESSIBLE.has(ext) && req.method !== 'HEAD') {
    if (acceptEnc.includes('br')) {
      headers['Content-Encoding'] = 'br'
      res.writeHead(200, headers)
      return stream.pipe(zlib.createBrotliCompress()).pipe(res)
    }
    if (acceptEnc.includes('gzip')) {
      headers['Content-Encoding'] = 'gzip'
      res.writeHead(200, headers)
      return stream.pipe(zlib.createGzip()).pipe(res)
    }
  }

  res.writeHead(200, headers)
  if (req.method === 'HEAD') {
    stream.destroy()
    return res.end()
  }
  return stream.pipe(res)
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

  const normalized = path.normalize(decoded).replace(/^(\.\.(\/|\|$))+/, '')
  const candidate = path.resolve(DIST_DIR, '.' + (normalized.startsWith('/') ? normalized : '/' + normalized))

  if (candidate.startsWith(DIST_PREFIX) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return serveFile(candidate, req, res)
  }
  return serveFile(path.join(DIST_DIR, 'index.html'), req, res)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Nedayemasjed Frontend listening on http://0.0.0.0:${PORT} -> proxy ${BACKEND_URL.origin}`)
})

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0))
  })
}
