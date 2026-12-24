import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Copy, QrCode, ScanLine, Send, X } from 'lucide-react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { acceptGuestResponse, createGuestResponse, createHostInvite, type GuestResponse, type HostInvite } from './localQrWebRtc'

type Props = { onClose: () => void }
type Photo = { id: string; url: string; name: string }

export default function LocalQrPairing({ onClose }: Props) {
  const [mode, setMode] = useState<'choose'|'host'|'guest'>('choose')
  const [invite, setInvite] = useState<HostInvite|null>(null)
  const [inviteImage, setInviteImage] = useState('')
  const [guestResponse, setGuestResponse] = useState<GuestResponse|null>(null)
  const [answerImage, setAnswerImage] = useState('')
  const [scanTarget, setScanTarget] = useState<'offer'|'answer'|null>(null)
  const [status, setStatus] = useState('同じWi-Fiに接続してから始めてください。')
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [connectedCount, setConnectedCount] = useState(0)
  const [cameraReady, setCameraReady] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [sent, setSent] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const scanVideoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream|null>(null)
  const scanStreamRef = useRef<MediaStream|null>(null)
  const scanTimer = useRef<number>(0)
  const peersRef = useRef<RTCPeerConnection[]>([])
  const channelsRef = useRef<RTCDataChannel[]>([])
  const currentInviteRef = useRef<HostInvite|null>(null)

  function attachPhotoChannel(channel: RTCDataChannel, side: 'host'|'guest') {
    let incoming: { id: string; name: string; chunks: ArrayBuffer[] } | null = null
    channel.binaryType = 'arraybuffer'
    channelsRef.current.push(channel)
    channel.onopen = () => {
      setConnected(true)
      if (side === 'host') setConnectedCount(v => v + 1)
      setStatus(side === 'host' ? 'カメラ端末が接続しました。写真を待っています。' : '接続完了！カメラを開いて撮影できます。')
    }
    channel.onmessage = event => {
      if (typeof event.data === 'string') {
        try {
          const packet = JSON.parse(event.data) as { type?: string; id?: string; name?: string }
          if (packet.type === 'photo-start' && packet.id) incoming = { id: packet.id, name: packet.name || 'GUEST', chunks: [] }
          if (packet.type === 'photo-end' && incoming && packet.id === incoming.id) {
            const photo: Photo = { id: incoming.id, name: incoming.name, url: URL.createObjectURL(new Blob(incoming.chunks, { type: 'image/jpeg' })) }
            setPhotos(old => [photo, ...old].slice(0, 80))
            incoming = null
            setStatus('新しい写真が届きました！')
          }
        } catch { setStatus('写真データを読み取れませんでした。') }
      } else if (event.data instanceof ArrayBuffer && incoming) incoming.chunks.push(event.data)
    }
    channel.onclose = () => setStatus('端末との接続が終了しました。')
  }

  async function createInvite() {
    try {
      setError('')
      const next = await createHostInvite(crypto.randomUUID().slice(0, 8).toUpperCase())
      currentInviteRef.current = next
      peersRef.current.push(next.connection)
      next.channel.onopen = () => {
        attachPhotoChannel(next.channel, 'host')
      }
      next.channel.onclose = () => setStatus('参加端末との接続が終了しました。')
      setInvite(next)
      setInviteImage(await QRCode.toDataURL(next.qrText, { width: 320, margin: 2, errorCorrectionLevel: 'L', color: { dark: '#29231F', light: '#FFF9F0' } }))
      setMode('host')
      setStatus('招待QRをゲストに読み取ってもらってください。')
    } catch (e) { setError(e instanceof Error ? e.message : '招待を作成できませんでした。') }
  }

  async function startScan(target: 'offer'|'answer') {
    try {
      setError('')
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      scanStreamRef.current = stream
      setScanTarget(target)
      window.setTimeout(async () => {
        const video = scanVideoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play().catch(() => undefined)
        scanTimer.current = window.setInterval(() => {
          const canvas = canvasRef.current
          if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          if (!ctx) return
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const code = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' })
          if (code?.data) void handleCode(code.data, target)
        }, 250)
      }, 50)
    } catch { setError('カメラを起動できません。カメラの許可設定を確認してください。') }
  }

  function stopScan() {
    window.clearInterval(scanTimer.current)
    scanTimer.current = 0
    scanStreamRef.current?.getTracks().forEach(track => track.stop())
    scanStreamRef.current = null
    setScanTarget(null)
  }

  async function handleCode(value: string, target: 'offer'|'answer') {
    stopScan()
    try {
      if (target === 'offer') {
        const response = await createGuestResponse(value)
        peersRef.current.push(response.connection)
        response.connection.ondatachannel = event => attachPhotoChannel(event.channel, 'guest')
        setGuestResponse(response)
        setAnswerImage(await QRCode.toDataURL(response.qrText, { width: 320, margin: 2, errorCorrectionLevel: 'L', color: { dark: '#29231F', light: '#FFF9F0' } }))
        setMode('guest')
        setStatus('応答QRをホスト側で読み取ってください。')
      } else if (currentInviteRef.current) {
        const pc = await acceptGuestResponse(currentInviteRef.current, value)
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') setError('接続できません。同じWi-Fiか、端末間通信が許可されているか確認してください。')
          else if (pc.connectionState === 'connected') setStatus('直接接続が完了しました。')
        }
        setStatus('応答を受け取りました。直接接続を確認しています…')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'QRコードを読み取れませんでした。') }
  }

  async function openCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setCameraReady(true)
      setStatus('カメラの準備ができました。')
    } catch { setError('カメラを起動できません。ブラウザの許可設定を確認してください。') }
  }

  async function captureAndSend() {
    const channel = channelsRef.current.find(item => item.readyState === 'open')
    const video = videoRef.current
    if (!channel || !video || !video.videoWidth) {
      setError('接続完了後、カメラを開いてから撮影してください。')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(video.videoWidth, 1600)
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob|null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86))
    if (!blob) return
    const id = crypto.randomUUID()
    channel.send(JSON.stringify({ type: 'photo-start', id, name: 'GUEST' }))
    const bytes = await blob.arrayBuffer()
    for (let offset = 0; offset < bytes.byteLength; offset += 16384) {
      while (channel.bufferedAmount > 1024 * 1024) await new Promise(resolve => window.setTimeout(resolve, 30))
      channel.send(bytes.slice(offset, Math.min(offset + 16384, bytes.byteLength)))
    }
    channel.send(JSON.stringify({ type: 'photo-end', id }))
    setSent(v => v + 1)
    setStatus('写真を表示端末へ送りました！')
  }

  async function copyCurrent() {
    const value = mode === 'host' ? invite?.qrText : guestResponse?.qrText
    if (value) await navigator.clipboard.writeText(value).catch(() => setError('コピーできませんでした。'))
  }

  useEffect(() => () => {
    window.clearInterval(scanTimer.current)
    scanStreamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current?.getTracks().forEach(track => track.stop())
    peersRef.current.forEach(peer => peer.close())
    photos.forEach(photo => URL.revokeObjectURL(photo.url))
  }, [])

  return <main className="local-pairing">
    <header className="local-pairing-head">
      <button className="shoot-back" onClick={onClose} aria-label="閉じる"><X size={18}/></button>
      <div><span className="field-label">ROLLO · LOCAL LINK</span><h2>Wi-Fiでつながる</h2></div>
      <span className="local-only-pill">NO CLOUD</span>
    </header>

    {mode === 'choose' && <div className="local-pairing-choice">
      <img src="/rollo/illustrations/camera-mascot.svg" alt="" className="local-pairing-mascot"/>
      <h3>みんなのカメラを、ひとつに。</h3><p>同じWi-Fiの端末同士をWebRTCで直接つなぎます。</p>
      <button className="primary-button" onClick={() => void createInvite()}><QrCode size={17}/> 表示端末として始める</button>
      <button className="secondary-button" onClick={() => void startScan('offer')}><ScanLine size={17}/> カメラ端末として参加</button>
    </div>}

    {mode === 'host' && <div className="local-pairing-content">
      <span className="field-label">DISPLAY · 表示端末</span><h3>招待QRを読み取ってね</h3>
      {inviteImage && <img className="local-pairing-qr" src={inviteImage} alt="招待QRコード"/>}
      <p>参加端末で読み取ると応答QRが表示されます。続けて下のボタンから読み取ってください。</p>
      <button className="primary-button" onClick={() => void startScan('answer')}><Camera size={16}/> 応答QRを読み取る</button>
      <button className="text-button" onClick={() => void copyCurrent()}><Copy size={14}/> 接続情報をコピー</button>
      <div className="local-pairing-status"><CheckCircle2 size={16}/> 接続済み {connectedCount}台</div>
      <button className="text-button" onClick={() => void createInvite()}>＋ 別の端末を招待</button>
      <section className="local-photo-wall"><div className="field-label">LIVE WALL · 届いた写真 {photos.length}枚</div>
        {photos.length ? <div className="local-photo-grid">{photos.map(photo => <figure key={photo.id}><img src={photo.url} alt="受信した写真"/><figcaption>{photo.name}</figcaption></figure>)}</div> : <p>接続したカメラで撮影すると、ここに写真が届きます。</p>}
      </section>
    </div>}

    {mode === 'guest' && <div className="local-pairing-content">
      <span className="field-label">CAMERA · 撮影端末</span>
      {!connected ? <>
        <h3>ホストに応答QRを見せてね</h3>
        {answerImage && <img className="local-pairing-qr" src={answerImage} alt="応答QRコード"/>}
        <p>ホストが読み取ると直接接続されます。この画面を閉じずに待ってください。</p>
        <button className="text-button" onClick={() => void copyCurrent()}><Copy size={14}/> 応答情報をコピー</button>
      </> : <>
        <h3>接続できました！</h3>
        <video ref={videoRef} className="guest-camera-preview" autoPlay playsInline muted/>
        <button className="primary-button" onClick={() => void openCamera()}><Camera size={16}/> カメラを開く</button>
        <button className="primary-button guest-capture-button" disabled={!cameraReady} onClick={() => void captureAndSend()}><Send size={16}/> 撮影して表示画面へ送る</button>
        <p>送信した写真：{sent}枚</p>
      </>}
    </div>}

    {scanTarget && <div className="local-scanner">
      <video ref={scanVideoRef} playsInline muted/><canvas ref={canvasRef} hidden/>
      <div className="local-scan-frame"/><p>QRコードを枠内に合わせてください</p>
      <button className="secondary-button" onClick={stopScan}>読み取りをやめる</button>
    </div>}
    {error && <p className="local-pairing-error" role="alert">{error}</p>}
    <p className="local-pairing-foot" role="status">{status}</p>
    <p className="local-pairing-footnote">写真は接続した端末間で直接送信します。クラウド・外部中継は使用しません。Wi-Fi側で端末間通信が禁止されている場合は接続できません。</p>
  </main>
}
