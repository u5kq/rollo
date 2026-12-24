/**
 * ROLLO. local-only WebRTC QR handshake.
 *
 * No signaling server, STUN, TURN, or cloud fallback is configured.
 * Each guest pairs independently with a host-created offer QR and returns
 * an answer QR. This is a reciprocal QR flow, not a one-scan flow.
 */

export type QrSignal = {
  version: 1
  room: string
  peer: string
  role: 'offer' | 'answer'
  description: RTCSessionDescriptionInit
}

export type HostInvite = {
  peerId: string
  qrText: string
  connection: RTCPeerConnection
  channel: RTCDataChannel
}

export type GuestResponse = {
  peerId: string
  qrText: string
  connection: RTCPeerConnection
}

const rtcConfig: RTCConfiguration = {
  iceServers: [],
  iceCandidatePoolSize: 0,
}

function makeId() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 15000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error('ICE gathering timed out. Check local Wi-Fi connectivity.'))
    }, timeoutMs)
    const check = () => {
      if (pc.iceGatheringState === 'complete') {
        cleanup()
        resolve()
      }
    }
    const cleanup = () => {
      window.clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
    }
    pc.addEventListener('icegatheringstatechange', check)
  })
}

function encodeSignal(signal: QrSignal) {
  return JSON.stringify(signal)
}

export function decodeQrSignal(value: string): QrSignal {
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error('このQRコードはROLLO.の接続コードではありません。')
  }
  const signal = parsed as Partial<QrSignal>
  if (
    signal.version !== 1 ||
    typeof signal.room !== 'string' ||
    typeof signal.peer !== 'string' ||
    (signal.role !== 'offer' && signal.role !== 'answer') ||
    !signal.description ||
    typeof signal.description.sdp !== 'string'
  ) {
    throw new Error('接続QRコードの内容が正しくありません。')
  }
  return signal as QrSignal
}

/** Host creates a unique invitation for each guest. */
export async function createHostInvite(roomId: string): Promise<HostInvite> {
  const peerId = makeId()
  const connection = new RTCPeerConnection(rtcConfig)
  const channel = connection.createDataChannel('rollo-live-wall', {
    ordered: true,
  })
  const offer = await connection.createOffer()
  await connection.setLocalDescription(offer)
  await waitForIceGathering(connection)
  if (!connection.localDescription?.sdp) {
    connection.close()
    throw new Error('接続情報を作成できませんでした。')
  }
  const qrText = encodeSignal({
    version: 1,
    room: roomId,
    peer: peerId,
    role: 'offer',
    description: {
      type: connection.localDescription.type,
      sdp: connection.localDescription.sdp,
    },
  })
  return { peerId, qrText, connection, channel }
}

/** Guest scans the host offer QR and displays this answer as a QR code. */
export async function createGuestResponse(offerText: string): Promise<GuestResponse> {
  const offer = decodeQrSignal(offerText)
  if (offer.role !== 'offer') throw new Error('ホストの招待QRコードを読み取ってください。')
  const connection = new RTCPeerConnection(rtcConfig)
  await connection.setRemoteDescription(offer.description)
  const answer = await connection.createAnswer()
  await connection.setLocalDescription(answer)
  await waitForIceGathering(connection)
  if (!connection.localDescription?.sdp) {
    connection.close()
    throw new Error('応答コードを作成できませんでした。')
  }
  const qrText = encodeSignal({
    version: 1,
    room: offer.room,
    peer: offer.peer,
    role: 'answer',
    description: {
      type: connection.localDescription.type,
      sdp: connection.localDescription.sdp,
    },
  })
  return { peerId: offer.peer, qrText, connection }
}

/** Host scans the guest answer QR to finish that guest's direct connection. */
export async function acceptGuestResponse(
  hostInvite: HostInvite,
  answerText: string,
) {
  const answer = decodeQrSignal(answerText)
  if (answer.role !== 'answer' || answer.peer !== hostInvite.peerId) {
    throw new Error('この応答QRコードは、現在の招待と一致しません。')
  }
  await hostInvite.connection.setRemoteDescription(answer.description)
  return hostInvite.connection
}

/** Dispose a local peer connection and its media/data channels. */
export function closeLocalPeer(connection: RTCPeerConnection) {
  connection.getSenders().forEach(sender => {
    try { sender.track?.stop() } catch { /* already stopped */ }
  })
  connection.close()
}
