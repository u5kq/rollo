export interface Env {
  ROLLO_ROOMS: DurableObjectNamespace
}

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  },
})

function randomHex(byteLength: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength))
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
        'access-control-allow-headers': 'content-type',
      } })
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const roomId = randomHex(16)
      const hostToken = randomHex(32)
      const room = env.ROLLO_ROOMS.get(env.ROLLO_ROOMS.idFromName(roomId))
      const created = await room.fetch('https://room.internal/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hostToken }),
      })
      if (!created.ok) return json({ error: 'room_create_failed' }, 503)
      return json({ roomId, hostToken, expiresInSeconds: 3600 }, 201)
    }

    const match = url.pathname.match(/^\/api\/rooms\/([a-f0-9]{32})\/signal$/)
    if (match && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const room = env.ROLLO_ROOMS.get(env.ROLLO_ROOMS.idFromName(match[1]))
      return room.fetch(request)
    }

    return json({ error: 'not_found' }, 404)
  },
}

export class RolloRoom {
  private sockets = new Map<WebSocket, { id: string; role: 'host' | 'guest' }>()

  constructor(private state: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/create' && request.method === 'POST') {
      const body = await request.json() as { hostToken?: string }
      if (!body.hostToken || !/^[a-f0-9]{64}$/.test(body.hostToken)) return new Response('Invalid host token', { status: 400 })
      await this.state.storage.put('createdAt', Date.now())
      await this.state.storage.put('hostToken', body.hostToken)
      await this.state.storage.setAlarm(Date.now() + 60 * 60 * 1000)
      return new Response('created')
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('WebSocket upgrade required', { status: 426 })
    }

    const role = url.searchParams.get('role')
    if (role !== 'host' && role !== 'guest') return new Response('Invalid role', { status: 400 })
    const createdAt = await this.state.storage.get<number>('createdAt')
    if (!createdAt || Date.now() - createdAt > 60 * 60 * 1000) return new Response('Room expired', { status: 410 })
    if (role === 'host' && url.searchParams.get('token') !== await this.state.storage.get<string>('hostToken')) {
      return new Response('Unauthorized host', { status: 401 })
    }
    if (role === 'guest' && [...this.sockets.values()].filter(peer => peer.role === 'guest').length >= 10) {\n      return new Response('Room is full', { status: 429 })\n    }\n    if (role === 'host' && [...this.sockets.values()].some(peer => peer.role === 'host')) {
      return new Response('Host already connected', { status: 409 })
    }

    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket]
    const peerId = crypto.randomUUID()
    server.accept()
    this.sockets.set(server, { id: peerId, role })

    const hostPeerId = role === 'guest' ? [...this.sockets.values()].find(peer => peer.role === 'host')?.id ?? '' : ''
    server.send(JSON.stringify({ type: 'ready', peerId, role, hostPeerId }))
    this.broadcast({ type: 'presence', guests: [...this.sockets.values()].filter(peer => peer.role === 'guest').length }, server)
    if (role === 'host') this.broadcast({ type: 'host-ready', hostPeerId: peerId }, server)

    server.addEventListener('message', event => {
      if (typeof event.data !== 'string' || event.data.length > 32_768) {
        server.close(1009, 'Message too large')
        return
      }
      let message: { type?: string; to?: string; payload?: unknown }
      try { message = JSON.parse(event.data) } catch { return }
      if (!['offer', 'answer', 'ice', 'leave'].includes(message.type ?? '')) return
      if (message.type === 'leave') {
        server.close(1000, 'Left room')
        return
      }
      const packet = JSON.stringify({ type: message.type, from: peerId, payload: message.payload })
      for (const [socket, peer] of this.sockets) {
        if (socket === server || socket.readyState !== WebSocket.OPEN) continue
        if (message.to && peer.id !== message.to) continue
        try { socket.send(packet) } catch { this.sockets.delete(socket) }
      }
    })

    const remove = () => {
      this.sockets.delete(server)
      this.broadcast({ type: 'presence', guests: [...this.sockets.values()].filter(peer => peer.role === 'guest').length })
    }
    server.addEventListener('close', remove)
    server.addEventListener('error', remove)
    return new Response(null, { status: 101, webSocket: client })
  }

  private broadcast(message: unknown, except?: WebSocket) {
    const packet = JSON.stringify(message)
    for (const socket of this.sockets.keys()) {
      if (socket === except || socket.readyState !== WebSocket.OPEN) continue
      try { socket.send(packet) } catch { this.sockets.delete(socket) }
    }
  }

  async alarm() {
    for (const socket of this.sockets.keys()) {
      try { socket.close(1001, 'Room expired') } catch { /* already closed */ }
    }
    this.sockets.clear()
    await this.state.storage.deleteAll()
  }
}
