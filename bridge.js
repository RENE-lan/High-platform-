/**
 * Lets the phone reach the platform on this computer while "npm start" runs.
 *
 * Docker only opens the platform on this computer itself (localhost:8080). The phone asks this bridge on port 8082,
 * and the bridge asks the platform. Nothing in the platform has to change, and it closes with Ctrl+C.
 * Only devices on the same home or school network are answered, and the technical /admin/ pages stay closed.
 */
const http = require('http')

const PORT = 8082
const PLATFORM = { host: '127.0.0.1', port: Number(process.env.PLATFORM_PORT || 8080) }
const SELF = `localhost:${PLATFORM.port}`
const near = (ip = '') => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fe80:|f[cd])/i.test(ip.replace(/^::ffff:/, ''))

function say(res, status, detail) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ detail }))
}

function handle(req, res) {
  let path = ''
  try { path = decodeURIComponent(req.url.split('?')[0]).replace(/\/{2,}/g, '/').toLowerCase() } catch { return say(res, 400, 'Wrong address.') }
  if (!near(req.socket.remoteAddress) || path.startsWith('/admin') || path.includes('..')) return say(res, 403, 'Not allowed.')
  const headers = { ...req.headers, host: SELF }
  // Pages opened through the bridge are the platform's own pages. A request from any other website keeps its real origin, so the platform refuses it.
  if (headers.origin === `http://${req.headers.host}`) headers.origin = `http://${SELF}`
  const ask = http.request({ ...PLATFORM, method: req.method, path: req.url, headers }, (answer) => {
    res.writeHead(answer.statusCode, answer.headers)
    answer.pipe(res)
    answer.on('error', () => res.destroy())
  })
  ask.on('error', () => { if (res.headersSent) res.destroy(); else say(res, 502, 'The platform is not running on the computer. Open Docker Desktop.') })
  res.on('close', () => ask.destroy())
  req.pipe(ask)
}

module.exports = function startBridge() {
  const server = http.createServer(handle)
  server.on('error', (e) => { if (e.code !== 'EADDRINUSE') console.warn(`The bridge to the platform did not start: ${e.message}`) })
  server.listen(PORT, '0.0.0.0')
  server.unref()
  return server
}
