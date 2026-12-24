import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, CheckCircle2, Copy, Grid3X3, Image as ImageIcon, QrCode, ScanLine, X } from 'lucide-react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { acceptGuestResponse, createGuestResponse, createHostInvite, type GuestResponse, type HostInvite } from './localQrWebRtc'

type Props = { onClose: () => void; visible: boolean; inline?: boolean; onPhotoReceived?: (photo: { id: string; name: string; blob: Blob }) => void }
type Photo = { id: string; url: string; name: string; blob: Blob }

export default function LocalQrPairing({ onClose, visible, inline = false, onPhotoReceived }: Props) {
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
  const [hostPeerCount, setHostPeerCount] = useState(0)
  const [cameraReady, setCameraReady] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [sent, setSent] = useState(0)
  const [wallOpen, setWallOpen] = useState(false)
  const [wallLayout, setWallLayout] = useState<'collage'|'grid'|'film'>('collage')
  const photosRef = useRef<Photo[]>([])
  const videoRef = useRef<HTMLVideoElement>(null)
  const scanVideoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream|null>(null)
  const scanStreamRef = useRef<MediaStream|null>(null)
  const scanTimer = useRef<number>(0)
  const peersRef = useRef<RTCPeerConnection[]>([])
  const channelsRef = useRef<RTCDataChannel[]>([])
  const currentInviteRef = useRef<HostInvite|null>(null)
  const hostPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const connectedHostPeersRef = useRef<Set<string>>(new Set())
  const wallChannelRef = useRef<BroadcastChannel|null>(null)

  useEffect(() => {
    const wallChannel = new BroadcastChannel('rollo-live-wall-v1')
    wallChannelRef.current = wallChannel
    wallChannel.onmessage = event => {
      if (event.data?.type === 'wall-ready') {
        wallChannel.postMessage({ type: 'wall-snapshot', photos: photosRef.current.map(photo => ({ id: photo.id, name: photo.name, blob: photo.blob })) })
      }
    }
    return () => { wallChannel.close(); wallChannelRef.current = null }
  }, [])

  function openLiveWallTab() {
    const url = new URL(window.location.href)
    url.searchParams.set('live-wall', '1')
    url.searchParams.delete('join')
    const tab = window.open(url.toString(), '_blank')
    if (!tab) setError('新しいタブが開けませんでした。ポップアップを許可してください。')
    else tab.opener = null
  }

  function attachPhotoChannel(channel: RTCDataChannel, side: 'host'|'guest', peerId?: string) {
    let incoming: { id: string; name: string; chunks: ArrayBuffer[] } | null = null
    channel.binaryType = 'arraybuffer'
    channelsRef.current.push(channel)
    channel.onopen = () => {
      setConnected(true)
      if (side === 'host' && peerId) {
        connectedHostPeersRef.current.add(peerId)
        setConnectedCount(connectedHostPeersRef.current.size)
      }
      setStatus(side === 'host' ? 'カメラ端末が接続しました。写真を待っています。' : '接続完了！カメラを開いて撮影できます。')
    }
    channel.onmessage = event => {
      if (typeof event.data === 'string') {
        try {
          const packet = JSON.parse(event.data) as { type?: string; id?: string; name?: string }
          if (packet.type === 'photo-start' && packet.id) incoming = { id: packet.id, name: packet.name || 'GUEST', chunks: [] }
          if (packet.type === 'photo-end' && incoming && packet.id === incoming.id) {
            const blob = new Blob(incoming.chunks, { type: 'image/jpeg' })
            const photo: Photo = { id: incoming.id, name: incoming.name, blob, url: URL.createObjectURL(blob) }
            setPhotos(old => { const next = [photo, ...old].slice(0, 80); photosRef.current = next; return next })
            wallChannelRef.current?.postMessage({ type: 'wall-photo', photo: { id: photo.id, name: photo.name, blob: photo.blob } })
            onPhotoReceived?.({ id: photo.id, name: photo.name, blob: photo.blob })
            incoming = null
            setStatus('新しい写真が届きました！')
          }
        } catch { setStatus('写真データを読み取れませんでした。') }
      } else if (event.data instanceof ArrayBuffer && incoming) incoming.chunks.push(event.data)
    }
    channel.onclose = () => {
      if (side === 'host' && peerId) {
        hostPeersRef.current.delete(peerId)
        connectedHostPeersRef.current.delete(peerId)
        setHostPeerCount(hostPeersRef.current.size)
        setConnectedCount(connectedHostPeersRef.current.size)
      }
      setStatus('端末との接続が終了しました。')
    }
  }

  async function createInvite() {
    if (hostPeersRef.current.size >= 4) {
      setError('接続上限です。LIVE WALLを含めて最大5台まで参加できます。')
      return
    }
    if (currentInviteRef.current && currentInviteRef.current.channel.readyState !== 'open' && currentInviteRef.current.connection.connectionState !== 'closed') {
      setError('現在の招待QRを先に接続してください。')
      return
    }
    try {
      setError('')
      const next = await createHostInvite(crypto.randomUUID().slice(0, 8).toUpperCase())
      currentInviteRef.current = next
      peersRef.current.push(next.connection)
      hostPeersRef.current.set(next.peerId, next.connection)
      setHostPeerCount(hostPeersRef.current.size)
      attachPhotoChannel(next.channel, 'host', next.peerId)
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
        const acceptedInvite = currentInviteRef.current
        const pc = await acceptGuestResponse(acceptedInvite, value)
        currentInviteRef.current = null
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') setError('接続できません。同じWi-Fiか、端末間通信が許可されているか確認してください。')
          else if (pc.connectionState === 'connected') setStatus('直接接続が完了しました。')
        }
        setStatus('応答を受け取りました。直接接続を確認しています…')
        if (hostPeersRef.current.size < 4) void createInvite()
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
    photosRef.current.forEach(photo => URL.revokeObjectURL(photo.url))
  }, [])

  useEffect(() => {
    if (inline && visible && mode === 'choose') void createInvite()
  }, [inline, visible, mode])

  if (!visible) return null

  if (inline) return <section className="wall-connect-panel">
    <div className="wall-connect-heading"><div><span className="field-label">LOCAL CONNECTION · NO CLOUD</span><h2>端末をつなぐ</h2><p>同じWi-Fiの端末でQRを読み取ってください。</p></div><span className="local-only-pill">{connectedCount}/4 CONNECTED</span></div>
    <div className="wall-connect-body">
      <div className="wall-connect-qr-wrap">{inviteImage ? <img className="local-pairing-qr" src={inviteImage} alt="接続用QRコード"/> : <div className="wall-qr-loading">QRを準備中…</div>}<span>① 相手がこのQRを読み取る</span></div>
      <div className="wall-connect-actions"><button className="primary-button" disabled={hostPeerCount >= 4} onClick={() => void startScan('answer')}><Camera size={16}/> {hostPeerCount >= 4 ? '最大4台に接続済み' : '② 相手の応答QRを読み取る'}</button><button className="secondary-button" disabled={hostPeerCount >= 4} onClick={() => void createInvite()}><QrCode size={16}/> QRを更新</button><p className="wall-connect-status"><CheckCircle2 size={15}/> {status}</p><p className="wall-connect-status">参加枠 {hostPeerCount}/4（LIVE WALLを含め最大5台）</p>{error && <p className="local-pairing-error" role="alert">{error}</p>}</div>
    </div>
    {scanTarget && <div className="wall-inline-scanner"><div className="wall-inline-scanner-copy"><strong>応答QRをスキャン中</strong><button className="text-button" onClick={stopScan}>停止</button></div><video ref={scanVideoRef} playsInline muted/><canvas ref={canvasRef} hidden/><p>相手の応答QRをカメラに映してください。</p></div>}
  </section>

  return <main className={`local-pairing${wallOpen ? ' local-pairing-wall-open' : ''}`}>
    {wallOpen ? <>
      <header className="local-pairing-head local-wall-head">
        <button className="shoot-back" onClick={() => setWallOpen(false)} aria-label="カメラ画面へ戻る"><ArrowLeft size={18}/></button>
        <div><span className="field-label">ROLLO · INSTANT GALLERY</span><h2>LIVE WALL</h2></div>
        <span className="local-only-pill">{photos.length} FRAMES</span>
      </header>
      <section className={`local-live-wall local-wall-${wallLayout}`}>
        <div className="local-wall-title"><span className="field-label">DEVELOPED MOMENTS</span><h1>Every frame<br/><em>has a story.</em></h1><p>みんなの「今」が、ここに集まる。</p></div>
        <div className="local-wall-toolbar">
          <span>{photos.length.toString().padStart(2,'0')} PHOTOS</span>
          <div><button className={wallLayout==='collage'?'active':''} onClick={()=>setWallLayout('collage')} aria-label="コラージュ"><ImageIcon size={16}/></button><button className={wallLayout==='grid'?'active':''} onClick={()=>setWallLayout('grid')} aria-label="グリッド"><Grid3X3 size={16}/></button><button className={wallLayout==='film'?'active':''} onClick={()=>setWallLayout('film')} aria-label="フィルム"><Camera size={16}/></button></div>
        </div>
        {photos.length ? <div className="local-wall-frames">{photos.map((photo,index)=><figure key={photo.id} className={`local-instant-photo local-instant-${index%5}`}><img src={photo.url} alt="ROLLOで届いた写真"/><figcaption><strong>{photo.name}</strong><span>ROLLO · FRAME {String(photos.length-index).padStart(2,'0')}</span></figcaption></figure>)}</div> : <div className="local-wall-empty"><img src="/rollo/illustrations/camera-mascot.svg" alt=""/><h2>Waiting for memories.</h2><p>カメラから写真が届くと、ここに現像されます。</p></div>}
      </section>
      <p className="local-wall-live-status"><span/> LIVE · 同じWi-Fiで写真を受信中</p>
    </> : <>
    <header className="local-pairing-head">
      <button className="shoot-back" onClick={onClose} aria-label="閉じる"><X size={18}/></button>
      <div><span className="field-label">ROLLO · LOCAL LINK</span><h2>Wi-Fiでつながる</h2><small className="local-link-persist">接続はこの画面を閉じても続きます</small></div>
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
      <div className="local-pairing-status"><CheckCircle2 size={16}/> 接続済み {connectedCount}/4台・参加枠 {hostPeerCount}/4（表示端末を含め最大5台）</div>
      <button className="text-button" onClick={() => void createInvite()}>＋ 別の端末を招待</button>
      <button className="primary-button local-open-wall" onClick={openLiveWallTab}><ImageIcon size={17}/> LIVE WALLを別タブで開く <span>OPEN NEW TAB ↗</span></button>
      <section className="local-photo-wall"><div className="field-label">LIVE WALL PREVIEW · 届いた写真 {photos.length}枚</div>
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
        <div className="rollo-digital-camera">
          <div className="rollo-camera-topline"><span>ROLLO · DIGITAL FILM</span><span className="rollo-camera-rec"><i/> REC READY</span></div>
          <div className="rollo-camera-screen"><video ref={videoRef} className="guest-camera-preview" autoPlay playsInline muted/><span className="camera-screen-corner tl"/><span className="camera-screen-corner tr"/><span className="camera-screen-corner bl"/><span className="camera-screen-corner br"/><span className="camera-screen-label">LIVE VIEW</span><span className="camera-screen-count">{String(24-sent).padStart(2,'0')} <small>FRAMES</small></span></div>
          <div className="rollo-camera-controls"><span>ISO AUTO<br/><b>1/125</b></span><span>FLASH<br/><b>AUTO</b></span><span>FILM<br/><b>COLOR 400</b></span></div>
          <button className="rollo-camera-open" onClick={() => void openCamera()}><Camera size={16}/> {cameraReady?'カメラを再起動':'カメラを起動'}</button>
          <button className="rollo-shutter-button" disabled={!cameraReady} onClick={() => void captureAndSend()} aria-label="撮影して送信"><span/></button>
          <div className="rollo-camera-bottom"><span>ROLLO INSTANT CAMERA</span><span>SENT {String(sent).padStart(2,'0')}</span></div>
        </div>
        <p>シャッターを押すと、表示画面へ写真が届きます。</p>
      </>}
    </div>}

    {scanTarget && <div className="local-scanner">
      <video ref={scanVideoRef} playsInline muted/><canvas ref={canvasRef} hidden/>
      <div className="local-scan-frame"/><p>QRコードを枠内に合わせてください</p>
      <button className="secondary-button" onClick={stopScan}>読み取りをやめる</button>
    </div>}
    {error && <p className="local-pairing-error" role="alert">{error}</p>}
    <p className="local-pairing-foot" role="status">{status}</p>
    <p className="local-pairing-footnote">表示端末1台＋カメラ端末最大4台（合計5台）。写真は接続した端末間で直接送信します。クラウド・外部中継は使用しません。Wi-Fi側で端末間通信が禁止されている場合は接続できません。</p>
    </>}
  </main>
}
