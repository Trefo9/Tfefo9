import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import sirv from 'sirv'

const port = Number(process.env.PORT || 5173)
const prod = process.argv.includes('--production')
const web = prod
  ? sirv('dist', { single: true })
  : (
      await (
        await import('vite')
      ).createServer({
        server: { middlewareMode: true, hmr: { port: port + 1 } },
        worker: { format: 'es' },
      })
    ).middlewares

const server = createServer(async (req, res) => {
  if (!req.url?.startsWith('/api/')) return web(req, res)
  const send = (status, object) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(object))
  }
  if (req.method === 'GET' && req.url === '/api/status')
    return send(200, {
      offline: existsSync((prod ? 'dist' : 'public') + '/speech/vosk.tar.gz'),
    })
  return send(404, { error: 'This preview only analyzes videos on your device.' })
})

server.listen(port, '0.0.0.0', () => console.log('Truthscan on-device review listening on port ' + port))
