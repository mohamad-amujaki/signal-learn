import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import start from './dist/server/server.js'

const port = process.env.PORT || 3000
createServer(async (req, res) => {
  const host = req.headers.host || `localhost:${port}`
  const url = `http://${host}${req.url}`
  const body =
    req.method === 'GET' || req.method === 'HEAD'
      ? undefined
      : Readable.toWeb(req)

  const request = new Request(url, {
    method: req.method,
    headers: req.headers,
    body,
    duplex: 'half',
  })

  const response = await start.fetch(request)
  res.statusCode = response.status
  response.headers.forEach((v, k) => { res.setHeader(k, v) })

  if (response.body) {
    Readable.fromWeb(response.body).pipe(res)
  } else {
    res.end()
  }
}).listen(port, () => console.log('Signal-Learn listening on', port))
