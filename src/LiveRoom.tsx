import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, CheckCircle2, Copy, Monitor, QrCode, Users, Wifi, X } from 'lucide-react'
import QRCode from 'qrcode'

type Props = { onClose: () => void }
type Signal = { type: string; peerId?: string; hostPeerId?: string; guests?: number; from?: string; payload?: RTCSessionDescriptionInit | RTCIceCandidateInit }

const SIGNAL_BASE = (import.meta.env.VITE_ROLLO_SIGNAL_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export default function LiveRoom({ onClose }: Props) {
  const initialRoom = new URLSearchParams(window.location.search).get('join') || ''
  const [roomId, setRoomId] = useState(initialRoom)
  const [role, setRole] = useState<'host' | 'guest'>(initialRoom ? 'guest' : 'host')
  const [joinUrl, setJoinUrl] = useState('')
  const [hostToken, setHostToken] = useState('')
  const [qr, setQr] = useState('')
  const [status, setStatus] = useState(initialRoom ? '参加の準備ができました。' : '同じWi-Fiでルームを作成できます。')
  const [guestCount, setGuestCount] = useState(0)
  const [consent, setConsent] = useState(false)
  const [joined, setJoined] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [framesSent, setFramesSent] = useState(0)
  const [photos, setPhotos] = useState<{id:string;url:string;name:string}[]>([])
  const [cameraReady, setCameraReady] = useState(false)
  const socketRef = useRef<WebSocket | null>(null)
  const peersRef = useRef(new Map<string, RTCPeerConnection>())
  const hostIdRef = useRef('')
  const channelRef = useRef<RTCDataChannel | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const pendingIceRef = useRef(new Map<string, RTCIceCandidateInit[]>())
  const pendingIceRef = useRef(new Map<string, RTCIceCandidateInit[]>())

  function addRemoteIce(peerId: string, pc: RTCPeerConnection, candidate: RTCIceCandidateInit) {\n    if (!pc.remoteDescription) { const queued = pendingIceRef.current.get(peerId) || []; queued.push(candidate); pendingIceRef.current.set(peerId, queued); return }\n    void pc.addIceCandidate(candidate).catch(() => setStatus('ネットワーク候補を追加できませんでした。'))\n  }\n\n  async function flushRemoteIce(peerId: string, pc: RTCPeerConnection) {\n    const queued = pendingIceRef.current.get(peerId) || []; pendingIceRef.current.delete(peerId)\n    for (const candidate of queued) await pc.addIceCandidate(candidate).catch(() => undefined)\n  }\n\n  function queueOrAddIce(peerId: string, pc: RTCPeerConnection, candidate: RTCIceCandidateInit) {\n    if (!pc.remoteDescription) { const list = pendingIceRef.current.get(peerId) || []; list.push(candidate); pendingIceRef.current.set(peerId, list); return }\n    void pc.addIceCandidate(candidate).catch(() => setStatus('ネットワーク候補を追加できませんでした。'))\n  }\n\n  async function flushIce(peerId: string, pc: RTCPeerConnection) {\n    const list = pendingIceRef.current.get(peerId) || []; pendingIceRef.current.delete(peerId)\n    for (const candidate of list) await pc.addIceCandidate(candidate).catch(() => undefined)\n  }\n\n  function send(message: {type:string;to?:string;payload?:unknown}) {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('socket_not_ready')
    socket.send(JSON.stringify(message))
  }

  function attachPhotoChannel(channel: RTCDataChannel) {
    let incoming: {id:string;name:string;chunks:ArrayBuffer[]} | null = null
    channel.binaryType = 'arraybuffer'
    channel.onopen = () => setStatus('端末同士が接続しました。写真を送受信できます。')
    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const packet = JSON.parse(event.data) as {type?:string;id?:string;name?:string}
          if (packet.type === 'photo-start' && packet.id) incoming = {id:packet.id,name:packet.name || 'ROLLO PHOTO',chunks:[]}
          if (packet.type === 'photo-end' && incoming && packet.id === incoming.id) {
            const url = URL.createObjectURL(new Blob(incoming.chunks,{type:'image/jpeg'}))
            setPhotos(old => [{id:incoming!.id,url,name:incoming!.name},...old].slice(0,80))
            incoming = null
            setStatus('新しい写真が届きました！')
          }
        } catch { /* ignore invalid packet */ }
      } else if (event.data instanceof ArrayBuffer && incoming) incoming.chunks.push(event.data)
    }
    channel.onclose = () => setStatus('参加端末との接続が終了しました。')
  }

  async function makeGuestOffer(hostId: string) {
    if (peersRef.current.has(hostId)) return
    hostIdRef.current = hostId
    const pc = new RTCPeerConnection({iceServers:[]})
    peersRef.current.set(hostId,pc)
    const channel = pc.createDataChannel('rollo-live-wall')
    channelRef.current = channel
    channel.onopen = () => setStatus('接続できました！カメラを開いて撮影できます。')
    pc.onicecandidate = event => { if (event.candidate) { try { send({type:'ice',to:hostId,payload:event.candidate.toJSON()}) } catch {/* retry is user initiated */} } }
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await waitIce(pc)
    send({type:'offer',to:hostId,payload:pc.localDescription || offer})
    setStatus('表示端末に接続しています…')
  }

  function connect(room: string, as: 'host'|'guest', token?: string) {
    if (!SIGNAL_BASE) {
      setStatus('接続サーバーのURLが未設定です。Cloudflare Workerの公開後に利用できます。')
      return
    }
    socketRef.current?.close()
    const base = SIGNAL_BASE.replace(/^https:/,'wss:').replace(/^http:/,'ws:')
    const socket = new WebSocket(`${base}/api/rooms/${room}/signal?role=${as}${as === 'host' && token ? `&token=${encodeURIComponent(token)}` : ''}`)
    socketRef.current = socket
    socket.onopen = () => setStatus('ルームに接続しています…')
    socket.onerror = () => setStatus('接続できません。サーバー設定を確認してください。')
    socket.onclose = () => setStatus('ルームとの接続が終了しました。')
    socket.onmessage = async event => {
      try {
        const message = JSON.parse(String(event.data)) as Signal
        if (message.type === 'ready') {
          if (as === 'guest' && message.hostPeerId) await makeGuestOffer(message.hostPeerId)
          if (as === 'host') setStatus('QRコードを読み取って参加してください。')
          return
        }
        if (message.type === 'host-ready' && as === 'guest' && message.hostPeerId) {
          await makeGuestOffer(message.hostPeerId)
          return
        }
        if (message.type === 'presence') { setGuestCount(message.guests || 0); return }
        if (as === 'host' && message.type === 'offer' && message.from && message.payload) {
          const peerId = message.from
          const pc = new RTCPeerConnection({iceServers:[]})
          peersRef.current.set(peerId,pc)
          pc.onicecandidate = e => { if (e.candidate) { try { send({type:'ice',to:peerId,payload:e.candidate.toJSON()}) } catch {/* socket may close */} } }
          pc.ondatachannel = e => attachPhotoChannel(e.channel)
          await pc.setRemoteDescription(message.payload)
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          await waitIce(pc)
          send({type:'answer',to:peerId,payload:pc.localDescription || answer})
          setStatus('参加端末と接続しています。')
          return
        }
        if (message.type === 'answer' && message.from && message.payload) {
          const pc = peersRef.current.get(message.from)
          if (pc) { await pc.setRemoteDescription(message.payload); await flushIce(message.from, pc) }
          return
        }
        if (message.type === 'ice' && message.from && message.payload) {
          const pc = peersRef.current.get(message.from)
          if (pc) queueOrAddIce(message.from, pc, message.payload as RTCIceCandidateInit)
        }
      } catch { setStatus('接続情報を処理できませんでした。もう一度お試しください。') }
    }
  }

  async function createRoom() {
    if (!SIGNAL_BASE) { setStatus('接続サーバーが未設定です。公開設定が完了すると使えるようになります。'); return }
    try {
      setStatus('ルームを作成しています…')
      const response = await fetch(`${SIGNAL_BASE}/api/rooms`,{method:'POST'})
      if (!response.ok) throw new Error('create failed')
      const data = await response.json() as {roomId:string;hostToken:string}
      const id = data.roomId
      const url = `${window.location.origin}${import.meta.env.BASE_URL}?join=${id}`
      const image = await QRCode.toDataURL(url,{width:300,margin:2,errorCorrectionLevel:'H',color:{dark:'#282522',light:'#FFF9F1'}})
      setRoomId(id); setJoinUrl(url); setQr(image); setRole('host')
      connect(id,'host',data.hostToken)
    } catch { setStatus('ルームを作成できませんでした。通信環境を確認してください。') }
  }

  function joinRoom() {
    if (!consent || !roomId) return
    setJoined(true)
    connect(roomId,'guest')
  }

  async function openCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setCameraReady(true)
      setStatus('カメラの準備ができました。')
    } catch { setStatus('カメラを起動できません。ブラウザの許可設定を確認してください。') }
  }

  async function captureAndSend() {
    const channel = channelRef.current
    const video = videoRef.current
    if (!channel || channel.readyState !== 'open' || !video || !video.videoWidth) {
      setStatus('表示端末との接続が完了してから撮影してください。')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(video.videoWidth,1600)
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(video,0,0,canvas.width,canvas.height)
    const blob = await new Promise<Blob|null>(resolve => canvas.toBlob(resolve,'image/jpeg',.88))
    if (!blob) return
    const id = crypto.randomUUID()
    channel.send(JSON.stringify({type:'photo-start',id,name:guestName.trim() || 'GUEST'}))
    const bytes = await blob.arrayBuffer()
    for (let offset=0;offset<bytes.byteLength;offset+=16384) {
      while (channel.bufferedAmount > 1024*1024) await new Promise(resolve => window.setTimeout(resolve,30))
      channel.send(bytes.slice(offset,Math.min(offset+16384,bytes.byteLength)))
    }
    channel.send(JSON.stringify({type:'photo-end',id}))
    setFramesSent(count => count+1)
    setStatus('写真を表示端末へ送りました！')
  }

  function waitIce(pc: RTCPeerConnection) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve()
    return new Promise<void>(resolve => {
      const done = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange',done); resolve() } }
      pc.addEventListener('icegatheringstatechange',done)
      window.setTimeout(() => { pc.removeEventListener('icegatheringstatechange',done); resolve() },12000)
    })
  }

  function leave() {
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    peersRef.current.forEach(pc => pc.close())
    peersRef.current.clear()
    socketRef.current?.close()
    socketRef.current = null
    photos.forEach(photo => URL.revokeObjectURL(photo.url))
    if (initialRoom) window.history.replaceState({},'',window.location.pathname)
    onClose()
  }

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    peersRef.current.forEach(pc => pc.close())
    socketRef.current?.close()
    photos.forEach(photo => URL.revokeObjectURL(photo.url))
  },[])

  return <main className="live-wall-screen screen-enter">
    <header className="shoot-topbar"><button className="shoot-back" onClick={leave} aria-label="戻る"><ArrowLeft size={19}/></button><div><span className="shoot-camera-name">LIVE WALL</span><span className="shoot-subtitle">ROLLO · LOCAL PHOTO ROOM</span></div><span className="shoot-counter"><Users size={13}/> {role === 'host' ? guestCount : (joined ? 'JOINED' : 'GUEST')}</span></header>
    <section className="live-wall-content">
      <div className="live-wall-intro"><span className="eyebrow">ONE ROOM · MANY CAMERAS</span><h1>Moments,<br/><em>together.</em></h1><p>同じWi-Fiでつながって、みんなの写真をひとつの画面へ。</p></div>
      {role === 'host' ? <>
        <section className="live-wall-card live-host-create">
          <span className="field-label">DISPLAY · 表示端末</span><h2>みんなの写真を集めよう。</h2><p>この端末を表示画面にして、参加用QRコードを発行します。</p>
          {!roomId ? <button className="primary-button" onClick={() => void createRoom()}><QrCode size={17}/> ルームを作成する</button> : <div className="live-room-qr"><img src={qr} alt="参加用QRコード"/><strong>{guestCount}人が参加中 · CONNECTED</strong><small>参加者は同じWi-Fiに接続してQRを読み取ってください。</small><button className="text-button" onClick={() => void navigator.clipboard.writeText(joinUrl)}><Copy size={14}/> 参加リンクをコピー</button></div>}
        </section>
        <section className="live-wall-display"><div className="section-heading"><div><p className="eyebrow">LIVE FRAMES · 届いた写真</p><h2>{photos.length} <span>PHOTOS</span></h2></div><button className="text-button" onClick={() => {photos.forEach(p=>URL.revokeObjectURL(p.url));setPhotos([])}}>画面を消去</button></div>
          <div className="live-wall-grid">{photos.map(photo=><figure key={photo.id}><img src={photo.url} alt="受信した写真"/><figcaption>{photo.name}</figcaption></figure>)}</div>
        </section>
      </> : <section className="live-room-intro">
        <div className="live-room-banner"><div className="live-room-banner-icon"><img src="/rollo/illustrations/camera-mascot.svg" alt=""/></div><div><span className="field-label">GUEST INVITATION</span><h2>ルームに参加する</h2><p>撮影した写真は、このルームの表示画面にすぐ送信されます。</p></div></div>
        {!joined ? <section className="live-wall-card"><label className="field-label" htmlFor="rollo-guest-name">表示名 · DISPLAY NAME</label><input id="rollo-guest-name" className="text-input" value={guestName} maxLength={24} onChange={e=>setGuestName(e.target.value)} placeholder="Guest"/><label className="live-room-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>撮影した写真がこのルームの表示画面にすぐ送信されることを確認しました。</span></label><button className="primary-button" disabled={!consent} onClick={joinRoom}>同意して参加する <ArrowLeft size={15}/></button></section> : <section className="live-wall-card"><span className="field-label">CAMERA · 撮影端末</span><video ref={videoRef} className="guest-camera-preview" autoPlay playsInline muted/><button className="primary-button" onClick={() => void openCamera()}><Camera size={16}/> カメラを開く</button><button className="primary-button guest-capture-button" disabled={!cameraReady} onClick={() => void captureAndSend()}><Camera size={16}/> 撮影して送信</button><p className="live-wall-status">送信した写真：{framesSent}枚</p></section>}
      </section>}
      <p className="live-wall-status" role="status"><Wifi size={14}/> {status}</p>
      <div className="live-room-notice"><strong>LAN-FIRST · 同じWi-Fiを優先</strong><p>写真はWebRTCの端末間データ通信で送信します。接続管理には短時間のルームサーバーを使います。Wi-Fiの端末間通信が制限されている場合は接続できないことがあります。</p></div>
      <button className="text-button live-room-advanced" onClick={leave}><X size={14}/> ルームを終了・退出する</button>
    </section>
  </main>
}
