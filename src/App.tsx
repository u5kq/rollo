import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Aperture, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Clock3, Download, Film, Home, LockKeyhole, Plus, Sparkles, Users, X, Images, Settings, Camera, Wifi, Heart, Grid2X2 } from 'lucide-react'
import JSZip from 'jszip'
import { db, type CameraRecord, type DevelopPresetId, type FilterId, type PhotoRecord } from './database/db'

const presets: { id: DevelopPresetId; label: string; duration: string }[] = [
  { id: 'QUICK', label: 'QUICK', duration: '15 min' },
  { id: 'SHORT', label: 'SHORT', duration: '1 hour' },
  { id: 'STANDARD', label: 'STANDARD', duration: '3 hours' },
  { id: 'SLOW', label: 'SLOW', duration: '12 hours' },
  { id: 'CLASSIC', label: 'CLASSIC', duration: '24 hours' },
]
const filters: { id: FilterId; label: string; note: string }[] = [
  { id: 'GOLD', label: 'Gold', note: 'Warm & golden' },
  { id: 'SOFT', label: 'Soft', note: 'Quiet & gentle' },
  { id: 'CLASSIC', label: 'Classic', note: 'True to film' },
  { id: 'FLASH', label: 'Flash', note: 'Bold snapshots' },
]
const challengeThemeLibrary = [
  { id: 'NATURE', label: '自然', examples: '空・雲・花・夕焼け' },
  { id: 'PEOPLE', label: '人', examples: '友達・笑顔・後ろ姿' },
  { id: 'DAILY', label: '日常', examples: '食べ物・持ち物・日々の風景' },
  { id: 'PLACES', label: '場所', examples: 'お気に入りの場所・街角' },
  { id: 'SEASON', label: '季節', examples: '春・夏・秋・冬' },
  { id: 'RANDOM', label: '偶然', examples: '今日の偶然・自由な発見' },
] as const

const filterCss: Record<FilterId, string> = {
  GOLD: 'sepia(.24) saturate(1.18) contrast(1.04)',
  SOFT: 'saturate(.78) contrast(.92) brightness(1.04)',
  CLASSIC: 'saturate(.92) contrast(1.04)',
  FLASH: 'saturate(1.18) contrast(1.2)',
}

function App() {
  const [cameras, setCameras] = useState<CameraRecord[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [mainTab, setMainTab] = useState<'home' | 'camera' | 'album'>('home')
  const [showAppSettings, setShowAppSettings] = useState(false)
  const [appHaptics, setAppHaptics] = useState(true)
  const [appSound, setAppSound] = useState(true)
  const [name, setName] = useState('')
  const [frameLimit, setFrameLimit] = useState(24)
  const [filter, setFilter] = useState<FilterId>('CLASSIC')
  const [preset, setPreset] = useState<DevelopPresetId>('STANDARD')
  const [challenge, setChallenge] = useState(false)
  const [challengeSharedThemes, setChallengeSharedThemes] = useState<string[]>([])
  const [challengePersonalThemes, setChallengePersonalThemes] = useState<string[]>(['', '', ''])
  const [challengeMainIndex, setChallengeMainIndex] = useState(0)
  const [liveWall, setLiveWall] = useState(false)
  const [showLiveWall, setShowLiveWall] = useState(false)
  const [liveWallMode, setLiveWallMode] = useState<'display' | 'camera'>('display')
  const [liveWallAdvanced, setLiveWallAdvanced] = useState(false)
  const [liveWallOffer, setLiveWallOffer] = useState('')
  const [liveWallAnswer, setLiveWallAnswer] = useState('')
  const [liveWallStatus, setLiveWallStatus] = useState('接続方法を選んでください。 · CHOOSE A CONNECTION MODE.')
  const [liveWallImages, setLiveWallImages] = useState<{ id: string; url: string; name: string }[]>([])
  const [saved, setSaved] = useState(false)
  const [activeCamera, setActiveCamera] = useState<CameraRecord | null>(null)
  const [frameCount, setFrameCount] = useState(0)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState('')
  const [captureFlash, setCaptureFlash] = useState(false)
  const [filmAdvance, setFilmAdvance] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [flashEnabled, setFlashEnabled] = useState(false)
  const [grainLevel, setGrainLevel] = useState(18)
  const [dateStamp, setDateStamp] = useState(false)
  const [selectedFilter, setSelectedFilter] = useState<FilterId>('CLASSIC')
  const [capturing, setCapturing] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const [albumPhotos, setAlbumPhotos] = useState<(PhotoRecord & { previewUrl: string })[]>([])
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null)
  const [albumOrder, setAlbumOrder] = useState<'oldest' | 'newest'>('oldest')
  const [albumLayout, setAlbumLayout] = useState<'grid' | 'film'>('grid')
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const importInputRef = useRef<HTMLInputElement>(null)
  const mergeInputRef = useRef<HTMLInputElement>(null)
  const cameraConfigInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const liveWallPeerRef = useRef<RTCPeerConnection | null>(null)
  const liveWallChannelRef = useRef<RTCDataChannel | null>(null)
  const liveWallIncomingRef = useRef<{ id: string; name: string; chunks: ArrayBuffer[] } | null>(null)

  async function refreshCameras() {
    setCameras(await db.cameras.orderBy('createdAt').reverse().toArray())
  }
  useEffect(() => { void refreshCameras() }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
      void videoRef.current.play().catch(() => setCameraError('カメラ映像を開始できません。もう一度お試しください。'))
    }
  }, [stream, showLiveWall])

  useEffect(() => {
    if (!activeCamera) return
    setSelectedFilter(activeCamera.defaultFilter)
    setCameraError('')
    void db.photos.where('cameraId').equals(activeCamera.id).count().then(setFrameCount)
    if (activeCamera.developedAt) {
      void db.photos.where('cameraId').equals(activeCamera.id).sortBy('capturedAt').then((photos) => {
        setAlbumPhotos(photos.map((photo) => ({ ...photo, previewUrl: URL.createObjectURL(photo.image) })))
      })
    } else {
      setAlbumPhotos([])
    }
    return () => {
      stream?.getTracks().forEach((track) => track.stop())
      setStream(null)
    }
  }, [activeCamera?.id, activeCamera?.developedAt])

  const developDuration = presets.find((item) => item.id === activeCamera?.developPreset)?.duration ?? '3 hours'
  const developMilliseconds: Record<DevelopPresetId, number> = { QUICK: 15 * 60_000, SHORT: 60 * 60_000, STANDARD: 3 * 60 * 60_000, SLOW: 12 * 60 * 60_000, CLASSIC: 24 * 60 * 60_000 }
  const developEndsAt = activeCamera?.developStartedAt ? new Date(new Date(activeCamera.developStartedAt).getTime() + developMilliseconds[activeCamera.developPreset]).getTime() : null
  const developRemaining = developEndsAt === null ? 0 : Math.max(0, developEndsAt - clock)
  const developTotal = activeCamera ? developMilliseconds[activeCamera.developPreset] : 1
  const developElapsed = activeCamera?.developStartedAt ? Math.max(0, clock - new Date(activeCamera.developStartedAt).getTime()) : 0
  const developProgress = activeCamera?.developedAt ? 100 : Math.min(100, Math.max(0, developElapsed / developTotal * 100))
  const formatRemaining = (milliseconds: number) => {
    const total = Math.ceil(milliseconds / 1000)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
  }

  async function beginDeveloping() {
    if (!activeCamera || activeCamera.developStartedAt) return
    const updated = { ...activeCamera, developStartedAt: new Date().toISOString() }
    await db.cameras.put(updated)
    setActiveCamera(updated)
    stream?.getTracks().forEach((track) => track.stop())
    setStream(null)
  }

  useEffect(() => {
    if (!activeCamera?.developStartedAt || activeCamera.developedAt || !developEndsAt || clock < developEndsAt) return
    const updated = { ...activeCamera, developedAt: new Date(developEndsAt).toISOString() }
    void db.cameras.put(updated).then(() => setActiveCamera(updated))
  }, [clock, activeCamera?.developStartedAt, activeCamera?.developedAt])

  useEffect(() => () => albumPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl)), [albumPhotos])

  async function startCamera() {
    setCameraError('')
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      setStream(media)
    } catch {
      setCameraError('カメラを起動できません。ブラウザのカメラ許可とHTTPS接続を確認してください。')
    }
  }

  async function toggleFlash() {
    const next = !flashEnabled
    setFlashEnabled(next)
    const track = stream?.getVideoTracks()[0]
    if (!track) return
    const capabilities = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean }
    if (capabilities.torch) {
      try {
        await track.applyConstraints({ advanced: [{ torch: next } as unknown as MediaTrackConstraintSet] })
      } catch {
        setCameraError('LEDフラッシュを切り替えられませんでした。この端末では非対応の場合があります。')
      }
    }
  }

  async function capturePhoto() {
    const video = videoRef.current
    if (!video || !activeCamera || !stream || capturing || frameCount >= activeCamera.frameLimit) return
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      setCameraError('カメラ映像を準備しています。少し待ってから撮影してください。')
      return
    }
    setCapturing(true)
    setCaptureFlash(true)
    setFilmAdvance(true)
    try {
      // Short, locally generated shutter tone; no audio file or network request.
      if (appSound) {
        try {
          const AudioContextClass = window.AudioContext
          if (AudioContextClass) {
            const audio = new AudioContextClass()
            const oscillator = audio.createOscillator()
            const gain = audio.createGain()
            oscillator.type = 'triangle'
            oscillator.frequency.setValueAtTime(1500, audio.currentTime)
            oscillator.frequency.exponentialRampToValueAtTime(420, audio.currentTime + 0.075)
            gain.gain.setValueAtTime(0.0001, audio.currentTime)
            gain.gain.exponentialRampToValueAtTime(0.055, audio.currentTime + 0.008)
            gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.09)
            oscillator.connect(gain)
            gain.connect(audio.destination)
            oscillator.start()
            oscillator.stop(audio.currentTime + 0.095)
            window.setTimeout(() => { void audio.close() }, 180)
          }
        } catch { /* Audio feedback is optional; capture must still work. */ }
      }
      if (appHaptics) { try { navigator.vibrate?.(18) } catch { /* Haptics are optional. */ } }
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas unavailable')
      context.filter = filterCss[selectedFilter]
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      if (grainLevel > 0) {
        const noiseCanvas = document.createElement('canvas')
        noiseCanvas.width = 128
        noiseCanvas.height = 128
        const noiseContext = noiseCanvas.getContext('2d')
        if (noiseContext) {
          const noise = noiseContext.createImageData(128, 128)
          for (let i = 0; i < noise.data.length; i += 4) {
            const value = Math.random() > 0.5 ? 255 : 0
            noise.data[i] = value
            noise.data[i + 1] = value
            noise.data[i + 2] = value
            noise.data[i + 3] = 255
          }
          noiseContext.putImageData(noise, 0, 0)
          const pattern = context.createPattern(noiseCanvas, 'repeat')
          if (pattern) {
            context.save()
            context.globalAlpha = grainLevel / 100 * 0.16
            context.globalCompositeOperation = 'soft-light'
            context.fillStyle = pattern
            context.fillRect(0, 0, canvas.width, canvas.height)
            context.restore()
          }
        }
      }
      if (dateStamp) {
        const date = new Date()
        const stamp = [String(date.getFullYear()).slice(-2), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join(' ')
        const size = Math.max(18, Math.round(canvas.width * 0.022))
        context.save()
        context.filter = 'none'
        context.font = `600 ${size}px monospace`
        context.textAlign = 'right'
        context.shadowColor = 'rgba(0,0,0,.65)'
        context.shadowBlur = 4
        context.fillStyle = '#FFF0D8'
        context.fillText(stamp, canvas.width - size, canvas.height - size)
        context.restore()
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Image encode failed')), 'image/jpeg', 0.9)
      })
      await db.photos.add({
        id: crypto.randomUUID(),
        cameraId: activeCamera.id,
        capturedAt: new Date().toISOString(),
        filter: selectedFilter,
        grainLevel,
        dateStamp,
        flashEnabled,
        challengeTheme: activeCamera.challengeEnabled ? (activeCamera.challengePersonalThemes ?? []).filter((theme) => theme.trim()).concat((activeCamera.challengeSharedThemes ?? []).map((id) => challengeThemeLibrary.find((theme) => theme.id === id)?.label ?? id))[challengeMainIndex % Math.max(1, (activeCamera.challengePersonalThemes ?? []).filter((theme) => theme.trim()).length + (activeCamera.challengeSharedThemes ?? []).length)] ?? undefined : undefined,
        image: blob,
      })
      if (activeCamera.liveWallEnabled && liveWallChannelRef.current?.readyState === 'open') void sendLiveWallPhoto(blob).catch(() => setLiveWallStatus('送信失敗。写真は端末に保存済みです。 · SEND FAILED; LOCAL COPY SAVED.'))
      setFrameCount((count) => count + 1)
      setSelectedFilter(activeCamera.defaultFilter)
      setCameraError('')
    } catch {
      setCameraError('写真を保存できませんでした。端末の空き容量を確認してください。')
    } finally {
      window.setTimeout(() => setCaptureFlash(false), 140)
      window.setTimeout(() => setFilmAdvance(false), 430)
      setCapturing(false)
    }
  }

  function waitForLiveWallIce(peer: RTCPeerConnection) {
    if (peer.iceGatheringState === 'complete') return Promise.resolve()
    return new Promise<void>((resolve) => {
      const done = () => { if (peer.iceGatheringState === 'complete') { peer.removeEventListener('icegatheringstatechange', done); resolve() } }
      peer.addEventListener('icegatheringstatechange', done)
      window.setTimeout(() => { peer.removeEventListener('icegatheringstatechange', done); resolve() }, 20000)
    })
  }
  function attachLiveWallChannel(channel: RTCDataChannel) {
    liveWallChannelRef.current = channel; channel.binaryType = 'arraybuffer'
    channel.onopen = () => setLiveWallStatus('接続しました。 · CONNECTED.')
    channel.onclose = () => setLiveWallStatus('接続が終了しました。 · CLOSED.')
    channel.onerror = () => setLiveWallStatus('通信エラー。 · CONNECTION ERROR.')
    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try { const m = JSON.parse(event.data) as { type?: string; id?: string; name?: string };
          if (m.type === 'photo-start' && m.id) liveWallIncomingRef.current = { id: m.id, name: m.name || 'ROLLO PHOTO', chunks: [] };
          const pending = liveWallIncomingRef.current; if (m.type === 'photo-end' && pending && m.id === pending.id) { const url = URL.createObjectURL(new Blob(pending.chunks, { type: 'image/jpeg' })); setLiveWallImages((old) => [{ id: pending.id, url, name: pending.name }, ...old].slice(0, 60)); liveWallIncomingRef.current = null; setLiveWallStatus('写真を受信しました。 · PHOTO RECEIVED.') }
        } catch { /* Ignore invalid control packets. */ }
      } else if (event.data instanceof ArrayBuffer && liveWallIncomingRef.current) liveWallIncomingRef.current.chunks.push(event.data)
    }
  }
  async function startLiveWallDisplay() {
    try { liveWallPeerRef.current?.close(); const pc = new RTCPeerConnection({ iceServers: [] }); liveWallPeerRef.current = pc;
      attachLiveWallChannel(pc.createDataChannel('rollo-live-wall')); setLiveWallStatus('接続コードを作成中… · PREPARING…');
      await pc.setLocalDescription(await pc.createOffer()); await waitForLiveWallIce(pc); setLiveWallOffer(JSON.stringify(pc.localDescription)); setLiveWallAnswer('');
      setLiveWallStatus('撮影端末へコードを共有してください。 · SHARE THE OFFER WITH THE CAMERA DEVICE.')
    } catch { setLiveWallStatus('接続を準備できませんでした。 · SETUP FAILED.') }
  }
  async function createLiveWallCameraAnswer() {
    try { const offer = JSON.parse(liveWallOffer) as RTCSessionDescriptionInit; if (offer.type !== 'offer' || !offer.sdp) throw new Error('offer');
      liveWallPeerRef.current?.close(); const pc = new RTCPeerConnection({ iceServers: [] }); liveWallPeerRef.current = pc; pc.ondatachannel = (e) => attachLiveWallChannel(e.channel);
      await pc.setRemoteDescription(offer); await pc.setLocalDescription(await pc.createAnswer()); await waitForLiveWallIce(pc); setLiveWallAnswer(JSON.stringify(pc.localDescription));
      setLiveWallStatus('返答コードを表示端末へ戻してください。 · RETURN THE ANSWER TO THE DISPLAY.')
    } catch { setLiveWallStatus('接続コードが正しくありません。 · INVALID OFFER.') }
  }
  async function applyLiveWallAnswer() {
    try { const answer = JSON.parse(liveWallAnswer) as RTCSessionDescriptionInit; if (answer.type !== 'answer' || !answer.sdp || !liveWallPeerRef.current) throw new Error('answer'); await liveWallPeerRef.current.setRemoteDescription(answer); setLiveWallStatus('接続処理中… · CONNECTING…') }
    catch { setLiveWallStatus('返答コードが正しくありません。 · INVALID ANSWER.') }
  }
  async function sendLiveWallPhoto(blob: Blob) {
    const ch = liveWallChannelRef.current; if (!ch || ch.readyState !== 'open') return; const id = crypto.randomUUID();
    ch.send(JSON.stringify({ type: 'photo-start', id, name: 'ROLLO · ' + new Date().toLocaleString('ja-JP') })); const data = await blob.arrayBuffer();
    for (let i = 0; i < data.byteLength; i += 16384) { while (ch.bufferedAmount > 1048576) await new Promise((resolve) => window.setTimeout(resolve, 30)); ch.send(data.slice(i, Math.min(i + 16384, data.byteLength))) }
    ch.send(JSON.stringify({ type: 'photo-end', id }))
  }
  function closeLiveWallConnection() { liveWallChannelRef.current?.close(); liveWallPeerRef.current?.close(); liveWallChannelRef.current = null; liveWallPeerRef.current = null; liveWallIncomingRef.current = null; setLiveWallStatus('切断しました。 · DISCONNECTED.') }
  async function copyLiveWallCode(value: string) { try { await navigator.clipboard.writeText(value); setLiveWallStatus('コピーしました。 · COPIED.') } catch { setLiveWallStatus('コードを選択してコピーしてください。 · SELECT AND COPY.') } }

  async function createCamera(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const camera: CameraRecord = {
      id: crypto.randomUUID(),
      name: name.trim() || 'Untitled camera',
      frameLimit,
      defaultFilter: filter,
      developPreset: preset,
      challengeEnabled: challenge,
      challengeSharedThemes: challenge ? challengeSharedThemes : [],
      challengePersonalThemes: challenge ? challengePersonalThemes.map((theme) => theme.trim()).filter(Boolean).slice(0, 3) : [],
      liveWallEnabled: liveWall,
      createdAt: new Date().toISOString(),
    }
    await db.cameras.add(camera)
    await refreshCameras()
    setSaved(true)
    window.setTimeout(() => {
      setSaved(false)
      setShowCreate(false)
      setName('')
      setChallenge(false)
      setChallengeSharedThemes([])
      setChallengePersonalThemes(['', '', ''])
      setLiveWall(false)
    }, 900)
  }

  async function exportAlbum() {
    if (!activeCamera || !activeCamera.developedAt || exporting) return
    setExporting(true)
    setExportMessage('')
    try {
      const photos = await db.photos.where('cameraId').equals(activeCamera.id).sortBy('capturedAt')
      const zip = new JSZip()
      const photoFolder = zip.folder('photos')
      if (!photoFolder) throw new Error('Unable to create photo folder')
      const manifest = {
        format: 'ROLLO_ALBUM',
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        camera: {
          id: activeCamera.id,
          name: activeCamera.name,
          frameLimit: activeCamera.frameLimit,
          defaultFilter: activeCamera.defaultFilter,
          developPreset: activeCamera.developPreset,
          createdAt: activeCamera.createdAt,
          developStartedAt: activeCamera.developStartedAt ?? null,
          developedAt: activeCamera.developedAt,
          challengeEnabled: activeCamera.challengeEnabled,
          challengeSharedThemes: activeCamera.challengeSharedThemes ?? [],
          challengePersonalThemes: activeCamera.challengePersonalThemes ?? [],
        },
        album: {
          photoCount: photos.length,
          dateRange: photos.length ? { start: photos[0].capturedAt, end: photos[photos.length - 1].capturedAt } : null,
          coverPhotoId: photos[0]?.id ?? null,
          filterSummary: photos.reduce<Record<string, number>>((summary, photo) => { summary[photo.filter] = (summary[photo.filter] ?? 0) + 1; return summary }, {}),
        },
        photos: photos.map((photo, index) => ({
          id: photo.id,
          sourceCameraId: photo.sourceCameraId ?? null,
          sourceCameraName: photo.sourceCameraName ?? null,
          file: `photos/frame-${String(index + 1).padStart(3, '0')}.jpg`,
          frame: index + 1,
          capturedAt: photo.capturedAt,
          filter: photo.filter,
          grainLevel: photo.grainLevel ?? null,
          dateStamp: photo.dateStamp ?? false,
          flashEnabled: photo.flashEnabled ?? false,
          challengeTheme: photo.challengeTheme ?? null,
          mimeType: photo.image.type || 'image/jpeg',
          size: photo.image.size,
        })),
      }
      photos.forEach((photo, index) => {
        photoFolder.file(`frame-${String(index + 1).padStart(3, '0')}.jpg`, photo.image)
      })
      zip.file('manifest.json', JSON.stringify(manifest, null, 2))
      zip.file('README.txt', 'ROLLO ALBUM PACKAGE · ROLLO アルバムパッケージ\nFormat version: 1\n\nKeep manifest.json and the photos/ folder together. The manifest includes album details, capture time, film filter, grain, date stamp, and flash settings.\nmanifest.json と photos/ フォルダを一緒に保管してください。アルバム情報、撮影日時、フィルター、粒子感、日付印字、フラッシュ設定を記録しています。\n')
      const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
      const url = URL.createObjectURL(archive)
      const link = document.createElement('a')
      const safeName = activeCamera.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'roll'
      link.href = url
      link.download = `rollo-${safeName}-album.zip`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setExportMessage(`Exported ${photos.length} photos.`)
    } catch {
      setExportMessage('Export failed. Please check available device storage and try again.')
    } finally {
      setExporting(false)
    }
  }



  function exportCameraConfig(camera: CameraRecord) {
    const config = {
      format: 'ROLLO_CAMERA_CONFIG', formatVersion: 1, exportedAt: new Date().toISOString(),
      camera: {
        id: camera.id, name: camera.name, frameLimit: camera.frameLimit,
        defaultFilter: camera.defaultFilter, developPreset: camera.developPreset,
        challengeEnabled: camera.challengeEnabled,
        challengeSharedThemes: camera.challengeSharedThemes ?? [],
        challengePersonalThemes: camera.challengePersonalThemes ?? [],
        liveWallEnabled: camera.liveWallEnabled, createdAt: camera.createdAt,
      },
    }
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'rollo-camera-' + (camera.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'shared') + '.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
  }

  async function importCameraConfig(file: File) {
    if (importing) return
    setImporting(true)
    setImportMessage('')
    try {
      if (file.size > 1048576) throw new Error('設定ファイルが大きすぎます。 · CONFIG FILE IS TOO LARGE.')
      const raw = JSON.parse(await file.text()) as { format?: string; formatVersion?: number; camera?: Partial<CameraRecord> }
      const camera = raw.camera
      if (raw.format !== 'ROLLO_CAMERA_CONFIG' || raw.formatVersion !== 1 || !camera ||
          typeof camera.id !== 'string' || !camera.id || typeof camera.name !== 'string' || !camera.name.trim() ||
          !Number.isInteger(camera.frameLimit) || (camera.frameLimit ?? 0) < 6 || (camera.frameLimit ?? 0) > 48 ||
          !['GOLD', 'SOFT', 'CLASSIC', 'FLASH'].includes(camera.defaultFilter ?? '') ||
          !['QUICK', 'SHORT', 'STANDARD', 'SLOW', 'CLASSIC'].includes(camera.developPreset ?? '') ||
          typeof camera.createdAt !== 'string') {
        throw new Error('対応していない設定ファイルです。 · UNSUPPORTED CAMERA CONFIG.')
      }
      if (await db.cameras.get(camera.id)) throw new Error('このカメラ設定はすでに読み込まれています。 · ALREADY IMPORTED.')
      const imported: CameraRecord = {
        id: camera.id, name: camera.name.trim().slice(0, 40), frameLimit: camera.frameLimit!,
        defaultFilter: camera.defaultFilter as FilterId, developPreset: camera.developPreset as DevelopPresetId,
        challengeEnabled: Boolean(camera.challengeEnabled),
        challengeSharedThemes: Array.isArray(camera.challengeSharedThemes) ? camera.challengeSharedThemes.filter((v): v is string => typeof v === 'string').slice(0, 6) : [],
        challengePersonalThemes: Array.isArray(camera.challengePersonalThemes) ? camera.challengePersonalThemes.filter((v): v is string => typeof v === 'string').map((v) => v.slice(0, 40)).slice(0, 3) : [],
        liveWallEnabled: Boolean(camera.liveWallEnabled), createdAt: camera.createdAt,
      }
      await db.cameras.add(imported)
      await refreshCameras()
      setImportMessage('カメラ設定を読み込みました。 · CAMERA SETTINGS IMPORTED. 撮影後は各自のアルバムZIPを集めて統合できます。')
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : '設定を読み込めませんでした。 · CAMERA CONFIG IMPORT FAILED.')
    } finally {
      setImporting(false)
      if (cameraConfigInputRef.current) cameraConfigInputRef.current.value = ''
    }
  }

  async function importAlbum(file: File) {
    if (importing) return
    setImporting(true)
    setImportMessage('')
    try {
      if (file.size > 200 * 1024 * 1024) throw new Error('This ZIP is larger than 200 MB.')
      const zip = await JSZip.loadAsync(file)
      const manifestFile = zip.file('manifest.json')
      if (!manifestFile) throw new Error('manifest.json was not found.')
      const raw = JSON.parse(await manifestFile.async('string')) as {
        format?: string
        formatVersion?: number
        camera?: CameraRecord
        photos?: Array<{ id: string; file: string; capturedAt: string; filter: FilterId; challengeTheme?: string | null; grainLevel?: number | null; dateStamp?: boolean; flashEnabled?: boolean; sourceCameraId?: string | null; sourceCameraName?: string | null }>
      }
      if (raw.format !== 'ROLLO_ALBUM' || raw.formatVersion !== 1 || !raw.camera || !Array.isArray(raw.photos)) {
        throw new Error('This is not a supported ROLLO album.')
      }
      const camera = raw.camera
      if (!camera.id || !camera.name || !camera.createdAt || !camera.developedAt ||
          !Number.isInteger(camera.frameLimit) || camera.frameLimit < 1 || camera.frameLimit > 500 ||
          !['GOLD', 'SOFT', 'CLASSIC', 'FLASH'].includes(camera.defaultFilter) ||
          !['QUICK', 'SHORT', 'STANDARD', 'SLOW', 'CLASSIC'].includes(camera.developPreset)) {
        throw new Error('The camera information is invalid or incomplete.')
      }
      if (raw.photos.length > camera.frameLimit || raw.photos.length > 500) throw new Error('The archive contains too many photos.')
      const importedPhotos: PhotoRecord[] = []
      for (const item of raw.photos) {
        if (!item.id || !item.capturedAt || !['GOLD', 'SOFT', 'CLASSIC', 'FLASH'].includes(item.filter) ||
            !/^photos\/frame-\d{3}\.jpg$/.test(item.file)) {
          throw new Error('A photo entry in the manifest is invalid.')
        }
        const entry = zip.file(item.file)
        if (!entry || entry.dir) throw new Error(`Missing image: ${item.file}`)
        const blob = await entry.async('blob')
        if (blob.size === 0 || blob.size > 20 * 1024 * 1024) throw new Error('An image is empty or exceeds 20 MB.')
        importedPhotos.push({ id: item.id, cameraId: camera.id, capturedAt: item.capturedAt, filter: item.filter, challengeTheme: item.challengeTheme ?? undefined, grainLevel: item.grainLevel ?? undefined, dateStamp: item.dateStamp ?? false, flashEnabled: item.flashEnabled ?? false, image: new Blob([blob], { type: 'image/jpeg' }), sourceCameraId: item.sourceCameraId ?? undefined, sourceCameraName: item.sourceCameraName ?? undefined })
      }
      const result = await db.transaction('rw', db.cameras, db.photos, async () => {
        const existingCamera = await db.cameras.get(camera.id)
        if (existingCamera && existingCamera.name !== camera.name) {
          throw new Error('A different camera with the same ID already exists on this device.')
        }
        if (!existingCamera) await db.cameras.add(camera)
        let added = 0
        for (const photo of importedPhotos) {
          if (!(await db.photos.get(photo.id))) {
            await db.photos.add(photo)
            added += 1
          }
        }
        return { added, duplicate: importedPhotos.length - added }
      })
      await refreshCameras()
      setImportMessage(`Imported ${result.added} photos. ${result.duplicate} duplicates skipped.`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'Import failed. Please check the ZIP file and try again.')
    } finally {
      setImporting(false)
      if (importInputRef.current) importInputRef.current.value = ''
    }
  }


  async function combineAlbums(files: FileList | null) {
    if (!files || files.length < 2 || importing) return
    setImporting(true)
    setImportMessage('')
    try {
      const selected = Array.from(files)
      if (selected.length > 10) throw new Error('一度に統合できるZIPは10個までです。')
      if (selected.some((file) => file.size > 200 * 1024 * 1024)) throw new Error('200MBを超えるZIPが含まれています。')
      const combined: PhotoRecord[] = []
      const seen = new Set<string>()
      let firstCamera: CameraRecord | null = null
      for (const file of selected) {
        const zip = await JSZip.loadAsync(file)
        const manifestFile = zip.file('manifest.json')
        if (!manifestFile) throw new Error(`${file.name}: manifest.json がありません。`)
        const manifest = JSON.parse(await manifestFile.async('string')) as {
          format?: string
          formatVersion?: number
          camera?: CameraRecord
          photos?: Array<{ id: string; file: string; capturedAt: string; filter: FilterId; challengeTheme?: string | null; grainLevel?: number | null; dateStamp?: boolean; flashEnabled?: boolean }>
        }
        const source = manifest.camera
        if (manifest.format !== 'ROLLO_ALBUM' || manifest.formatVersion !== 1 || !source ||
            !source.id || !source.name || !source.createdAt || !Array.isArray(manifest.photos)) {
          throw new Error(`${file.name}: 対応していないROLLOアルバムです。`)
        }
        if (!firstCamera) firstCamera = source
        if (combined.length + manifest.photos.length > 500) throw new Error('統合できる写真は合計500枚までです。')
        for (const item of manifest.photos) {
          if (!item.id || !item.capturedAt || !['GOLD', 'SOFT', 'CLASSIC', 'FLASH'].includes(item.filter) ||
              !/^photos\/frame-\d{3}\.jpg$/.test(item.file)) throw new Error('写真情報に不正な項目があります。')
          if (seen.has(item.id)) continue
          const entry = zip.file(item.file)
          if (!entry || entry.dir) throw new Error(`画像ファイルがありません: ${item.file}`)
          const blob = await entry.async('blob')
          if (!blob.size || blob.size > 20 * 1024 * 1024) throw new Error('画像が空、または20MBを超えています。')
          seen.add(item.id)
          combined.push({
            id: item.id,
            cameraId: '',
            capturedAt: item.capturedAt,
            filter: item.filter,
            challengeTheme: item.challengeTheme ?? undefined,
            grainLevel: item.grainLevel ?? undefined,
            dateStamp: item.dateStamp ?? false,
            flashEnabled: item.flashEnabled ?? false,
            image: new Blob([blob], { type: 'image/jpeg' }),
            sourceCameraId: source.id,
            sourceCameraName: source.name,
          })
        }
      }
      if (!firstCamera || combined.length === 0) throw new Error('統合できる写真がありません。')
      const createdAt = new Date().toISOString()
      const mergedCamera: CameraRecord = {
        id: crypto.randomUUID(),
        name: `Shared album · ${firstCamera.name}`,
        frameLimit: combined.length,
        defaultFilter: 'CLASSIC',
        developPreset: 'STANDARD',
        challengeEnabled: false,
        liveWallEnabled: false,
        createdAt,
        developedAt: createdAt,
      }
      await db.transaction('rw', db.cameras, db.photos, async () => {
        await db.cameras.add(mergedCamera)
        for (const photo of combined) {
          photo.cameraId = mergedCamera.id
          await db.photos.add(photo)
        }
      })
      await refreshCameras()
      setImportMessage(`統合完了：${combined.length}枚の写真を「${mergedCamera.name}」にまとめました。`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'アルバムの統合に失敗しました。')
    } finally {
      setImporting(false)
      if (mergeInputRef.current) mergeInputRef.current.value = ''
    }
  }

  if (showLiveWall) return (
    <main className="live-wall-screen screen-enter">
      <header className="shoot-topbar"><button className="shoot-back" onClick={() => setShowLiveWall(false)} aria-label="Back"><ArrowLeft size={19}/></button><div><span className="shoot-camera-name">LIVE WALL</span><span className="shoot-subtitle">ROLLO · NETWORK EXPERIMENT</span></div><span className="shoot-counter">BETA</span></header>
      <section className="live-wall-content">
        <div className="live-wall-intro"><span className="eyebrow">SAME WI-FI EXPERIMENT · 同じWi-Fiで接続実験</span><h1>Moments,<br/><em>together.</em></h1><p>写真を撮ったら、すぐに大きな画面へ。<br/><span>Send each frame directly to a shared display.</span></p></div>
        {!liveWallAdvanced ? <section className="live-room-intro">
          <div className="live-room-banner"><div className="live-room-banner-icon"><img src="/rollo/illustrations/camera-mascot.svg" alt="" /></div><div><span className="field-label">ONE ROOM · MANY CAMERAS</span><h2>みんなで、ひとつのフィルムに。</h2><p>ひとつのQRコードから、いろいろな端末で参加できるLIVE WALLを準備中です。</p></div></div>
          <div className="live-room-steps">
            <article><span>01</span><strong>ルームを作成</strong><small>CREATE A ROOM</small><p>表示端末でルームを準備。参加用QRを表示します。</p></article>
            <article><span>02</span><strong>QRで参加</strong><small>JOIN BY QR</small><p>iPhone・Android・タブレットからブラウザで参加。</p></article>
            <article><span>03</span><strong>撮って、集まる</strong><small>SHOOT TOGETHER</small><p>それぞれの写真が共有ディスプレイに届きます。</p></article>
          </div>
          <div className="live-room-device-list"><span>iPhone / iPad</span><span>Android</span><span>Mac / Windows</span><span>TV / Projector*</span></div>
          <section className="join-preview-card" aria-label="QR参加画面のデザインプレビュー">
            <div className="join-preview-copy"><span className="field-label">GUEST INVITATION · 参加画面</span><h3>ルームに参加する</h3><p>表示端末のQRコードを読み取って参加。接続後はカメラを開くだけ。</p><span className="join-preview-state">画面デザイン試作 · NOT CONNECTED</span></div>
            <div className="join-preview-art"><img src="/rollo/illustrations/join-qr-card.svg" alt="QR参加画面のイメージ。実際の読み取りには使えません。" /><small>QR PREVIEW<br/>NOT SCANNABLE</small></div>
          </section>
          <div className="live-room-notice"><strong>ROOM CONNECTION · 開発中</strong><p>複数端末の接続にはルーム管理・写真転送サーバーが必要です。現在は設計と画面づくりの段階です。QR参加・複数人撮影はまだ利用できません。</p><small>*テレビはブラウザ対応機種、またはPC・スマホからのHDMI / キャスト接続を想定。</small></div>
          <button className="text-button live-room-advanced" onClick={() => setLiveWallAdvanced(true)}>開発者向け：1対1接続テスト · OPEN CONNECTION LAB <ArrowRight size={15}/></button>
        </section> : <>
          <div className="live-lab-heading"><span className="field-label">ADVANCED CONNECTION LAB</span><button className="text-button" onClick={() => setLiveWallAdvanced(false)}>通常画面へ戻る · BACK TO ROOM <ArrowLeft size={14}/></button></div>
          <div className="live-wall-mode"><button className={liveWallMode === 'display' ? 'selected' : ''} onClick={() => setLiveWallMode('display')}>表示端末 · DISPLAY</button><button className={liveWallMode === 'camera' ? 'selected' : ''} onClick={() => setLiveWallMode('camera')}>撮影端末 · CAMERA</button></div>
          {liveWallMode === 'display' ? <section className="live-wall-card"><span className="field-label">01 · CREATE DISPLAY CONNECTION</span><p>この端末をテレビやプロジェクターにつないだ表示端末にします。</p><button className="primary-button" onClick={() => void startLiveWallDisplay()}>接続コードを作成 · CREATE OFFER</button>
            {liveWallOffer && <><label className="field-label" htmlFor="live-offer">表示端末のコード · DISPLAY OFFER</label><textarea id="live-offer" className="live-wall-code" value={liveWallOffer} readOnly/><button className="text-button" onClick={() => void copyLiveWallCode(liveWallOffer)}>コードをコピー · COPY OFFER</button></>}
            <label className="field-label" htmlFor="live-answer-display">撮影端末から返されたコード · CAMERA ANSWER</label><textarea id="live-answer-display" className="live-wall-code" value={liveWallAnswer} onChange={(event) => setLiveWallAnswer(event.target.value)} placeholder="撮影端末の返答コードを貼り付け"/>
            <button className="primary-button" onClick={() => void applyLiveWallAnswer()} disabled={!liveWallAnswer.trim()}>接続する · CONNECT</button>
          </section> : <section className="live-wall-card"><span className="field-label">01 · JOIN A DISPLAY</span><p>表示端末で作成したコードを貼り付けてください。</p><label className="field-label" htmlFor="live-offer-camera">表示端末のコード · DISPLAY OFFER</label><textarea id="live-offer-camera" className="live-wall-code" value={liveWallOffer} onChange={(event) => setLiveWallOffer(event.target.value)} placeholder="表示端末のコードを貼り付け"/>
            <button className="primary-button" onClick={() => void createLiveWallCameraAnswer()} disabled={!liveWallOffer.trim()}>返答コードを作成 · CREATE ANSWER</button>
            {liveWallAnswer && <><label className="field-label" htmlFor="live-answer-camera">撮影端末のコード · CAMERA ANSWER</label><textarea id="live-answer-camera" className="live-wall-code" value={liveWallAnswer} readOnly/><button className="text-button" onClick={() => void copyLiveWallCode(liveWallAnswer)}>返答をコピー · COPY ANSWER</button></>}
          </section>}
          <p className="live-wall-status" role="status">{liveWallStatus}</p>
        {liveWallStatus === '接続しました。 · CONNECTED.' && <section className="connection-success-card" aria-live="polite"><img src="/rollo/illustrations/connection-success.svg" alt="" /><div><span className="field-label">CONNECTION COMPLETE</span><h2>接続できました！</h2><p>この端末の写真を共有できます。撮影を始めましょう。</p></div><span className="connection-success-check">✓</span></section>}
        </>}
        <p className="live-wall-status" role="status">{liveWallStatus}</p>
        <div className="live-wall-actions"><button className="text-button" onClick={closeLiveWallConnection}>接続を終了 · DISCONNECT</button><button className="primary-button" onClick={() => setShowLiveWall(false)}>戻る · BACK</button></div>
        <section className="live-wall-display"><div className="section-heading"><div><p className="eyebrow">LIVE FRAMES · 届いた写真</p><h2>{liveWallImages.length} <span>PHOTOS</span></h2></div><button className="text-button" onClick={() => { liveWallImages.forEach((photo) => URL.revokeObjectURL(photo.url)); setLiveWallImages([]) }}>画面を消去 · CLEAR</button></div>
          <div className="live-wall-grid">{liveWallImages.map((photo) => <figure key={photo.id}><img src={photo.url} alt="受信した写真 / Received photo"/><figcaption>{photo.name}</figcaption></figure>)}</div>
        </section>
        <p className="live-wall-warning">実験版：同じWi-Fiでの1対1接続を想定しています。接続コードは手動でコピー・貼り付けます。 · EXPERIMENTAL: ONE CAMERA TO ONE DISPLAY, MANUAL CODE EXCHANGE.</p>
      </section>
    </main>
  )
  if (activeCamera) {
    const personalThemes = (activeCamera.challengePersonalThemes ?? []).filter((theme) => theme.trim()).slice(0, 3)
    const sharedThemeLabels = (activeCamera.challengeSharedThemes ?? []).map((id) => challengeThemeLibrary.find((theme) => theme.id === id)?.label ?? id)
    const challengeOptions = [...personalThemes, ...sharedThemeLabels]
    const currentMainTheme = challengeOptions.length ? challengeOptions[challengeMainIndex % challengeOptions.length] : ''
    const secondaryThemes = challengeOptions.filter((_, index) => index !== (challengeMainIndex % Math.max(challengeOptions.length, 1)))
    const challengeProgress = challengeOptions.map((theme) => ({ theme, count: albumPhotos.filter((photo) => photo.challengeTheme === theme).length }))
    const isFull = frameCount >= activeCamera.frameLimit
    const isDeveloping = Boolean(activeCamera.developStartedAt && !activeCamera.developedAt)
    if (activeCamera.developedAt) {
      const orderedPhotos = albumOrder === 'oldest' ? albumPhotos : [...albumPhotos].reverse()
      const selectedPhoto = selectedPhotoIndex === null ? null : orderedPhotos[selectedPhotoIndex]
      const albumDates = orderedPhotos.map((photo) => new Date(photo.capturedAt).getTime()).filter(Number.isFinite)
      const albumDateStart = albumDates.length ? new Date(Math.min(...albumDates)).toLocaleDateString() : '—'
      const albumDateEnd = albumDates.length ? new Date(Math.max(...albumDates)).toLocaleDateString() : '—'
      const filterSummary = orderedPhotos.reduce<Record<string, number>>((summary, photo) => { summary[photo.filter] = (summary[photo.filter] ?? 0) + 1; return summary }, {})
      const coverPhoto = albumPhotos[0]
      const downloadPhoto = (photo: PhotoRecord & { previewUrl: string }, index: number) => {
        const link = document.createElement('a')
        link.href = photo.previewUrl
        link.download = `rollo-frame-${String(index + 1).padStart(2, '0')}.jpg`
        link.click()
      }
      return (
        <main className="album-screen screen-enter">
          <header className="shoot-topbar"><button className="shoot-back" onClick={() => { setSelectedPhotoIndex(null); setActiveCamera(null); setAlbumPhotos([]) }} aria-label="Back"><ArrowLeft size={19} /></button><div><span className="shoot-camera-name">{activeCamera.name}</span><span className="shoot-subtitle">ROLLO · DEVELOPED ALBUM</span></div><span className="shoot-counter">{albumPhotos.length}<i> 枚 · PHOTOS</i></span></header>
          <section className="album-heading reveal-heading">
            <div className="reveal-seal"><img src="/rollo/illustrations/album-spark.svg" alt="" /><span>ROLLO</span></div>
            <span className="eyebrow">THE WAIT IS OVER · 現像が完了しました</span>
            <h1>Your memories,<br /><em>are here.</em></h1>
            <p className="reveal-subtitle">一枚ずつ、あの日の思い出を。<br /><span>Every frame holds a moment worth keeping.</span></p>
            <div className="reveal-meta"><span>{albumPhotos.length} PHOTOGRAPHS · 写真</span><span>DEVELOPED {new Date(activeCamera.developedAt).toLocaleString()}</span></div>
          </section>
          <section className="album-cover" aria-label="アルバム表紙 / Album cover">
            <div className="album-cover-image">
              {coverPhoto ? <img src={coverPhoto.previewUrl} alt="アルバム表紙の写真 / Album cover photograph" /> : <div className="album-cover-placeholder"><Aperture size={38} strokeWidth={1.1} /><span>NO FRAME YET</span></div>}
              <span className="album-cover-mark">ROLLO<br /><i>PHOTO ALBUM</i></span>
              <span className="album-cover-index">NO. {String(activeCamera.id).slice(-4).toUpperCase()}</span>
            </div>
            <div className="album-cover-details">
              <div><span className="eyebrow">A COLLECTION OF MOMENTS · 思い出の記録</span><h2>{activeCamera.name}</h2><p>{albumDateStart}{albumDateStart !== albumDateEnd ? ` — ${albumDateEnd}` : ''}</p></div>
              <div className="album-cover-stats"><strong>{albumPhotos.length}</strong><span>FRAMES<br />写真</span></div>
            </div>
            <div className="album-cover-filters">{Object.entries(filterSummary).map(([filter, count]) => <span key={filter}>{filter} <b>{count}</b></span>)}</div>
          </section>
          {activeCamera.challengeEnabled && <section className="challenge-album" aria-label="撮影テーマの記録 / Photo challenge recap"><div className="challenge-album-heading"><span>PHOTO CHALLENGE · 撮影テーマ</span><small>THEMES IN THIS ROLL</small></div><div className="challenge-album-grid">{challengeProgress.map(({ theme, count }) => <div className="challenge-album-item" key={theme}><strong>{theme}</strong><span>{count} 枚 · {count ? 'CAPTURED' : 'NOT YET'}</span><div><i style={{ width: `${albumPhotos.length ? count / albumPhotos.length * 100 : 0}%` }} /></div></div>)}</div><p>テーマは撮影のヒントです。すべて達成する必要はありません。 · CHALLENGES ARE PROMPTS, NOT REQUIREMENTS.</p></section>}
          <div className="album-toolbar">
            <label><span>SORT · 並び順</span><select aria-label="写真の並び順 / Photo order" value={albumOrder} onChange={(event) => { setAlbumOrder(event.target.value as 'oldest' | 'newest'); setSelectedPhotoIndex(null) }}><option value="oldest">古い順 · Oldest</option><option value="newest">新しい順 · Newest</option></select></label>
            <div className="album-toolbar-actions"><div className="album-layout-switch" role="group" aria-label="アルバム表示 / Album view"><button type="button" className={albumLayout === 'grid' ? 'active' : ''} aria-pressed={albumLayout === 'grid'} onClick={() => setAlbumLayout('grid')}><Images size={12} /> GRID · 一覧</button><button type="button" className={albumLayout === 'film' ? 'active' : ''} aria-pressed={albumLayout === 'film'} onClick={() => setAlbumLayout('film')}><Film size={12} /> FILM · フィルム</button></div><button className="album-export-button" onClick={exportAlbum} disabled={exporting}><Download size={13} /> {exporting ? '準備中 · PREPARING…' : 'ZIPを書き出す · EXPORT'}</button></div>
          </div>
          {exportMessage && <p className="album-export-message" role="status">{exportMessage}</p>}
          <div className={albumLayout === 'grid' ? 'album-grid reveal-grid' : 'album-grid film-layout reveal-grid'}>{orderedPhotos.map((photo, index) => <button className="album-photo" key={photo.id} style={{ animationDelay: `${Math.min(index, 12) * 75}ms` }} onClick={() => setSelectedPhotoIndex(index)} aria-label={`写真 ${index + 1} を開く / Open frame ${index + 1}`}><img src={photo.previewUrl} alt={`Film frame ${index + 1}`} loading="lazy" decoding="async" /><span className="album-photo-caption"><span>FRAME {String(index + 1).padStart(2, '0')}</span><span>{new Date(photo.capturedAt).toLocaleDateString('ja-JP')}</span>{photo.sourceCameraName && <span>{photo.sourceCameraName}</span>}</span></button>)}</div>
          {albumPhotos.length === 0 && <p className="album-empty">このフィルムには写真がありません。 · NO PHOTOGRAPHS IN THIS ROLL.</p>}
          <footer className="album-footer">ROLLO · LIFE, IN FILM.</footer>
          {selectedPhoto && <div className="photo-viewer" role="dialog" aria-modal="true" aria-label="Photo detail" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPhotoIndex(null) }}>
            <div className="photo-viewer-top"><button onClick={() => setSelectedPhotoIndex(null)} aria-label="Close photo"><X size={20} /></button><span>FRAME {String(selectedPhotoIndex! + 1).padStart(2, '0')} / {String(orderedPhotos.length).padStart(2, '0')}</span><button onClick={() => downloadPhoto(selectedPhoto, selectedPhotoIndex!)} aria-label="Download photo"><Download size={18} /></button></div>
            <div className="photo-viewer-main"><button className="viewer-arrow" disabled={selectedPhotoIndex === 0} onClick={() => setSelectedPhotoIndex((value) => value === null ? 0 : Math.max(0, value - 1))} aria-label="Previous photo"><ChevronLeft size={24} /></button><img src={selectedPhoto.previewUrl} alt="Selected film frame" /><button className="viewer-arrow" disabled={selectedPhotoIndex === orderedPhotos.length - 1} onClick={() => setSelectedPhotoIndex((value) => value === null ? 0 : Math.min(orderedPhotos.length - 1, value + 1))} aria-label="Next photo"><ChevronRight size={24} /></button></div>
            <div className="photo-viewer-meta"><span>撮影日時 · {new Date(selectedPhoto.capturedAt).toLocaleString('ja-JP')}</span><span>{selectedPhoto.filter} FILM LOOK · フィルター</span>{selectedPhoto.challengeTheme && <span>THEME · テーマ {selectedPhoto.challengeTheme}</span>}<span>GRAIN · 粒子 {selectedPhoto.grainLevel ?? 0}%</span><span>DATE STAMP · 日付印字 {selectedPhoto.dateStamp ? 'ON' : 'OFF'}</span><span>FLASH · フラッシュ {selectedPhoto.flashEnabled ? 'ON' : 'OFF'}</span></div>
          </div>}
        </main>
      )
    }
    if (isDeveloping || isFull) return (
      <main className="develop-screen screen-enter">
        <header className="shoot-topbar"><button className="shoot-back" onClick={() => setActiveCamera(null)} aria-label="Back"><ArrowLeft size={19} /></button><div><span className="shoot-camera-name">{activeCamera.name}</span><span className="shoot-subtitle">ROLLO · THE DARKROOM</span></div><span className="shoot-counter">{frameCount}<i> / {activeCamera.frameLimit}</i></span></header>
        <section className="develop-content"><div className="develop-emblem"><img src="/rollo/illustrations/camera-mascot.svg" alt="" /></div><span className="eyebrow">{isDeveloping ? 'YOUR FILM IS DEVELOPING' : 'THE ROLL IS COMPLETE'}</span><h1>{isDeveloping ? <>Good things<br /><em>take time.</em></> : <>A little wait.<br /><em>A lot to remember.</em></>}</h1>
          <p className="develop-description">{isDeveloping ? 'Your photographs are tucked away in the darkroom. Come back when the timer reaches zero.' : 'Every frame is safely tucked away. Start developing when you are ready to see them.'}</p>
          {isDeveloping ? <>
            <div className="countdown-block"><span>TIME REMAINING · 残り時間</span><strong>{formatRemaining(developRemaining)}</strong><small>{developDuration} DEVELOPMENT · EST. {new Date(developEndsAt ?? Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>
            <div className="develop-progress" role="progressbar" aria-label="現像の進行状況 / Development progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(developProgress)}>
              <div className="develop-progress-label"><span>DEVELOPING · 現像中</span><strong>{Math.floor(developProgress)}%</strong></div>
              <div className="develop-progress-track"><span style={{ width: `${developProgress}%` }} /></div>
              <p>ゆっくり、思い出が現像されています。 · YOUR MEMORIES ARE TAKING SHAPE.</p>
            </div>
          </> : <button className="primary-button develop-button" onClick={beginDeveloping} >現像を開始 · START DEVELOPING <ArrowRight size={16} /></button>}
          <div className={isDeveloping ? "develop-filmstrip developing" : "develop-filmstrip"}>{Array.from({ length: Math.min(frameCount, 12) }, (_, i) => <span key={i} />)}</div><p className="develop-lock-note"><Clock3 size={13} /> 現像が終わるまで写真は非公開です。 · PHOTOS STAY HIDDEN UNTIL DEVELOPMENT IS COMPLETE.</p>
        </section>
      </main>
    )
    return (
      <main className="shoot-screen screen-enter">
        <header className="shoot-topbar">
          <button className="shoot-back" onClick={() => { stream?.getTracks().forEach((track) => track.stop()); setStream(null); setActiveCamera(null) }} aria-label="Back"><ArrowLeft size={19} /></button>
          <div><span className="shoot-camera-name">{activeCamera.name}</span><span className="shoot-subtitle">ROLLO · DISPOSABLE CAMERA</span></div>
          <span className="shoot-counter">{String(frameCount).padStart(2, '0')}<i> / {activeCamera.frameLimit}</i></span>
        </header>
        <div className="camera-config-share"><button type="button" onClick={() => exportCameraConfig(activeCamera)}><Download size={13} /> カメラ設定を共有 · SHARE CAMERA SETUP</button></div><div className="camera-config-share"><button type="button" onClick={() => { setLiveWallMode("camera"); setShowLiveWall(true) }}><Users size={13}/> LIVE WALL 接続 · NETWORK LINK</button></div>
        <div className={filmAdvance ? "viewfinder-wrap film-advance" : "viewfinder-wrap"}>
          {stream ? <video ref={videoRef} className="viewfinder-video" autoPlay muted playsInline /> : (
            <div className="viewfinder-placeholder"><div className="viewfinder-mark"><Aperture size={42} strokeWidth={1} /></div><p>READY WHEN YOU ARE · 撮影の準備</p><button className="primary-button" onClick={startCamera}>カメラを起動 · START CAMERA <ArrowRight size={15} /></button></div>
          )}
          {stream && <div className="viewfinder-overlay"><span>● REC READY · 撮影可能</span><span>35 MM</span><span className="focus-corners">＋</span></div>}
          {captureFlash && <div className="capture-flash" />}
          <div className="frame-counter-strip" aria-label={`撮影済み ${frameCount} / ${activeCamera.frameLimit} frames`}>{Array.from({length: activeCamera.frameLimit}, (_, i) => <span key={i} className={i < frameCount ? 'frame-dot used' : 'frame-dot'} />)}</div>
        </div>
        <section className="film-status-panel" aria-label="フィルムの状態 / Film status">
          <div className="film-status-heading"><span>YOUR FILM · フィルムの状態</span><span>{isFull ? 'ROLL COMPLETE · 撮影終了' : 'IN PROGRESS · 撮影中'}</span></div>
          <div className="film-status-numbers">
            <div><strong>{String(frameCount).padStart(2, '0')}</strong><span>SHOT · 撮影済み</span></div>
            <div className="film-status-divider" />
            <div><strong>{String(activeCamera.frameLimit - frameCount).padStart(2, '0')}</strong><span>LEFT · 残り枚数</span></div>
            <div className="film-status-total"><strong>{String(activeCamera.frameLimit).padStart(2, '0')}</strong><span>TOTAL · 全枚数</span></div>
          </div>
          <div className="film-status-track"><span style={{ width: `${Math.min(100, frameCount / activeCamera.frameLimit * 100)}%` }} /></div>
          <p className="film-status-lock"><LockKeyhole size={13} /> 撮影済みの写真は現像完了まで見られません · PHOTOS LOCKED UNTIL DEVELOPED</p>
        </section>
        <section className={settingsOpen ? "camera-settings open" : "camera-settings"}>
          <button type="button" className="camera-settings-toggle" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen}>
            <span className="settings-title"><img src="/rollo/illustrations/settings-spark.svg" alt="" />CAMERA SETTINGS · 撮影設定</span><span>{settingsOpen ? 'CLOSE −' : 'ADJUST ＋'}</span>
          </button>
          {settingsOpen && <div className="camera-settings-content">
            <div className="camera-setting-row">
              <div><strong>FLASH · フラッシュ</strong><small>対応端末ではLEDライトを使用</small></div>
              <button type="button" className={flashEnabled ? "setting-switch active" : "setting-switch"} role="switch" aria-checked={flashEnabled} onClick={() => { void toggleFlash() }}><span /></button>
            </div>
            <div className="camera-setting-row grain-setting">
              <div><strong>GRAIN · 粒子感</strong><small>{grainLevel}% · フィルムの質感</small></div>
              <input aria-label="Grain level" type="range" min="0" max="100" step="5" value={grainLevel} onChange={(event) => setGrainLevel(Number(event.target.value))} />
            </div>
            <div className="camera-setting-row">
              <div><strong>DATE STAMP · 日付印字</strong><small>写真の右下に YY MM DD</small></div>
              <button type="button" className={dateStamp ? "setting-switch active" : "setting-switch"} role="switch" aria-checked={dateStamp} onClick={() => setDateStamp((value) => !value)}><span /></button>
            </div>
            <p className="settings-note">設定は次の撮影から反映されます · SETTINGS APPLY TO THE NEXT FRAME.</p>
          </div>}
        </section>
        <div className="shoot-controls">
          {activeCamera.challengeEnabled && (personalThemes.length > 0 || sharedThemeLabels.length > 0) && <section className="shoot-challenge" aria-label="撮影テーマ / Photo challenge">
            <div className="shoot-challenge-heading"><span>PHOTO CHALLENGE</span><span>撮影テーマ</span></div>
            {currentMainTheme ? <button type="button" className="challenge-main-theme" onClick={() => setChallengeMainIndex((index) => challengeOptions.length ? (index + 1) % challengeOptions.length : 0)} aria-label="次のメインテーマ / Next main theme">
              <small>YOUR THEME · あなたのテーマ</small><strong>{currentMainTheme}</strong>{personalThemes.length > 1 && <span>タップして切替 · TAP TO SWITCH ↻</span>}
            </button> : sharedThemeLabels.length > 0 && <div className="challenge-main-theme challenge-shared-main"><small>START WITH · 共通テーマから選ぼう</small><strong>{sharedThemeLabels[0]}</strong></div>}
            {secondaryThemes.length > 0 && <div className="challenge-secondary-themes">{secondaryThemes.map((theme) => <span key={theme}>{theme}</span>)}</div>}
            {sharedThemeLabels.length > 0 && <div className="challenge-shared-themes"><span>SHARED THEMES · みんなのテーマ</span><div>{sharedThemeLabels.map((theme) => <small key={theme}>{theme}</small>)}</div></div>}
          </section>}
          <div className="shoot-filter-row"><span className="field-label">FILM LOOK · フィルター</span><div className="shoot-filters">{filters.map((item) => <button key={item.id} className={selectedFilter === item.id ? 'shoot-filter selected' : 'shoot-filter'} onClick={() => setSelectedFilter(item.id)}>{item.label}</button>)}</div></div>
          {cameraError && <p className="camera-error" role="alert">{cameraError}</p>}
          <div className="shutter-area">
            <span className="remaining-label">{isFull ? 'ROLL COMPLETE · 撮影終了' : `残り ${activeCamera.frameLimit - frameCount} 枚 · FRAMES LEFT`}</span>
            <button className={isFull ? 'shutter-button disabled' : 'shutter-button'} onClick={capturePhoto} disabled={!stream || isFull || capturing} aria-label="撮影する / Take photo"><span /></button>
            <span className="shutter-hint">{isFull ? '現像の準備ができました · READY TO DEVELOP' : 'タップして撮影 · TAP TO CAPTURE'}</span>
          </div>
          {isFull && <button className="primary-button develop-button" onClick={beginDeveloping}>現像を開始 · START DEVELOPING <ArrowRight size={16} /></button>}
          <p className="no-preview-note"><Film size={13} /> 写真は現像後に確認できます。 · PHOTOS STAY HIDDEN UNTIL DEVELOPED.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <header className="topbar app-topbar">
        <a className="wordmark" href="#home" aria-label="ROLLO home">rollo<span>.</span></a>
        <div className="topbar-right"><span className="folio-mark">A folio. project</span><button className="icon-button app-settings-trigger" aria-label="設定 / Settings" onClick={() => setShowAppSettings(true)}><Settings size={19}/></button><button className="text-button desktop-only-action" onClick={() => importInputRef.current?.click()} disabled={importing}>{importing ? "読み込み中…" : "アルバムを読み込む · IMPORT"}</button><button className="text-button desktop-only-action" onClick={() => mergeInputRef.current?.click()} disabled={importing}>アルバムを統合 · MERGE</button><button className="text-button desktop-only-action" onClick={() => cameraConfigInputRef.current?.click()} disabled={importing}>カメラ設定 · IMPORT CONFIG</button><input ref={cameraConfigInputRef} type="file" accept=".json,application/json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCameraConfig(file) }} /><input ref={mergeInputRef} type="file" accept=".zip,application/zip" multiple hidden onChange={(event) => { void combineAlbums(event.target.files) }} /><button className="icon-button create-icon" aria-label="カメラを作成 / Create camera" onClick={() => setShowCreate(true)}><Plus size={19} /></button><input ref={importInputRef} type="file" accept=".zip,application/zip" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importAlbum(file) }} /></div>
      </header>
      <button className="live-wall-launch" onClick={() => { setLiveWallMode("display"); setShowLiveWall(true) }}><Users size={16}/> LIVE WALL · ネットワーク接続実験 <ArrowRight size={15}/></button>
      {mainTab === 'album' ? (
        <section className="library-screen screen-enter" aria-label="アルバムライブラリ">
          <div className="library-heading"><span className="eyebrow">YOUR MEMORIES · 思い出のアルバム</span><h1>ALBUM<span>.</span></h1><p>現像が終わったフィルムを、ここから開けます。</p></div>
          <div className="library-summary"><div><strong>{cameras.filter((camera) => Boolean(camera.developedAt)).length.toString().padStart(2,'0')}</strong><span>DEVELOPED ROLLS<br/>現像済みフィルム</span></div><div><strong>{cameras.filter((camera) => Boolean(camera.developedAt)).reduce((sum,camera)=>sum+camera.frameLimit,0)}</strong><span>FRAMES<br/>フィルム総枚数</span></div></div>
          {cameras.filter((camera) => Boolean(camera.developedAt)).length === 0 ? (
            <div className="library-empty"><img src="/rollo/illustrations/album-spark.svg" alt=""/><h2>思い出は、これから。</h2><p>現像が完了したフィルムがここに並びます。<br/>撮影して、現像して、もう一度会いにいこう。</p><button className="primary-button" onClick={()=>setMainTab('camera')}>マイカメラを見る <ArrowRight size={16}/></button></div>
          ) : (
            <div className="library-roll-grid">{cameras.filter((camera) => Boolean(camera.developedAt)).map((camera,index)=>(
              <button className="library-roll-card" key={camera.id} onClick={()=>setActiveCamera(camera)}>
                <div className="library-roll-art"><img src="/rollo/illustrations/album-spark.svg" alt=""/><span>ROLL NO. {String(index+1).padStart(2,'0')}</span></div>
                <div className="library-roll-copy"><span className="field-label">DEVELOPED ALBUM</span><strong>{camera.name}</strong><small>{camera.frameLimit} FRAMES · {new Date(camera.developedAt!).toLocaleDateString('ja-JP')}</small></div><ArrowRight size={17}/>
              </button>
            ))}</div>
          )}
          <div className="library-footnote"><Heart size={13}/> MADE TO KEEP YOUR LITTLE MOMENTS.</div>
        </section>
      ) : (
        <>
          <section className="mobile-welcome" id="home">
            <div className="mobile-welcome-art" aria-hidden="true"><img src="/rollo/illustrations/camera-mascot.svg" alt="" /><span className="mascot-photo-card" /></div><div className="mobile-welcome-copy"><p className="eyebrow"><span className="eyebrow-dot" /> YOUR MOMENTS, ON FILM · 思い出をフィルムに</p><h1>Life, <em>in film.</em></h1><p>撮る。待つ。思い出になる。<br /><span>Capture the moment. Let it develop.</span></p></div>
            <button className="mobile-create-button" onClick={() => setShowCreate(true)}><span className="mobile-create-icon"><Plus size={20}/></span><span><strong>カメラを作成</strong><small>CREATE A NEW CAMERA</small></span><ArrowRight size={18}/></button><button className="mobile-config-import" type="button" onClick={() => cameraConfigInputRef.current?.click()} disabled={importing}><Download size={14}/> カメラ設定を読み込む · IMPORT CAMERA SETUP</button>
          </section>
          {importMessage && <p className="album-export-message" role="status">{importMessage}</p>}
          <section className="section-block rolls-section" id="rolls">
            <div className="section-heading"><div><p className="eyebrow">YOUR FILM ROLLS · あなたのカメラ</p><h2>{mainTab === 'camera' ? 'マイカメラ' : 'マイカメラ'}<span>.</span></h2></div><span className="count-label">{String(cameras.length).padStart(2, '0')} 台</span></div>
            {cameras.length === 0 ? (
              <div className="empty-state"><div className="empty-icon"><img src="/rollo/illustrations/camera-mascot.svg" alt="" /></div><h3>最初のフィルムを始めよう。</h3><p>カメラを作成して、日々の瞬間を残しましょう。<br /><span>Make your first camera and capture life.</span></p><button className="text-button" onClick={() => setShowCreate(true)}>カメラを作成 · CREATE CAMERA <ArrowRight size={15} /></button></div>
            ) : (
              <div className="camera-list">{cameras.map((camera, index) => (
                <button className="camera-card" key={camera.id} onClick={() => setActiveCamera(camera)}><div className="card-index">{String(index + 1).padStart(2, '0')}</div><div className="card-film"><Aperture size={25} strokeWidth={1.2} /></div><div className="card-info"><h3>{camera.name}</h3><p>{camera.frameLimit} frames <span>·</span> {camera.defaultFilter} <span>·</span> {presets.find((item) => item.id === camera.developPreset)?.duration}</p></div><span className="local-tag"><span /> ON THIS DEVICE</span><ChevronRight size={18} className="card-arrow" /></button>
              ))}</div>
            )}
          </section>
          <section className="manifesto desktop-manifesto"><p className="eyebrow">THE ROLLO WAY</p><div className="manifesto-grid">
            <div><span className="manifesto-number">01</span><h3>Take<br /><em>less.</em></h3><p>A limited number of frames makes every shot count.</p></div>
            <div><span className="manifesto-number">02</span><h3>Wait<br /><em>together.</em></h3><p>Let the anticipation become part of the memory.</p></div>
            <div><span className="manifesto-number">03</span><h3>See it<br /><em>again.</em></h3><p>When the roll develops, relive the day as it was.</p></div>
          </div></section>
        </>
      )}
      <footer className="footer"><a className="wordmark" href="#home">rollo<span>.</span></a><span>Life, in film.</span><span>この端末内に保存 · STORED ON THIS DEVICE</span><span>MADE WITH CARE BY FOLIO.</span></footer>

      <nav className="mobile-tabbar" aria-label="メインメニュー / Main navigation">
        <button className={mainTab === 'home' ? 'mobile-tab active' : 'mobile-tab'} onClick={() => { setMainTab('home'); window.scrollTo({top:0,behavior:'smooth'}) }}><Home size={19}/><span>ホーム</span><small>HOME</small></button>
        <button className={mainTab === 'camera' ? 'mobile-tab active' : 'mobile-tab'} onClick={() => { setMainTab('camera'); document.getElementById('rolls')?.scrollIntoView({behavior:'smooth'}) }}><Camera size={19}/><span>カメラ</span><small>CAMERA</small></button>
        <button className="mobile-tab mobile-tab-create" onClick={() => setShowCreate(true)} aria-label="新しいカメラを作成"><span className="tab-create-disc"><Plus size={23}/></span><small>CREATE</small></button>
        <button className={mainTab === 'album' ? 'mobile-tab active' : 'mobile-tab'} onClick={() => { setMainTab('album'); window.scrollTo({top:0,behavior:'smooth'}) }}><Images size={19}/><span>アルバム</span><small>ALBUM</small></button>
        <button className="mobile-tab" onClick={() => { setLiveWallMode('display'); setLiveWallAdvanced(false); setShowLiveWall(true) }}><Wifi size={19}/><span>LIVE WALL</span><small>SHARE</small></button>
      </nav>
      {showAppSettings && <div className="app-settings-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setShowAppSettings(false)}}>
        <section className="app-settings-sheet screen-enter" role="dialog" aria-modal="true" aria-labelledby="app-settings-title">
          <div className="app-settings-head"><div><span className="eyebrow">PREFERENCES · アプリ設定</span><h2 id="app-settings-title">SETTINGS<span>.</span></h2></div><button className="icon-button" onClick={()=>setShowAppSettings(false)} aria-label="閉じる"><X size={19}/></button></div>
          <div className="app-settings-group"><span className="app-settings-group-title">APP EXPERIENCE · 操作</span>
            <div className="app-setting-row"><div><strong>シャッター音 · SHUTTER SOUND</strong><small>撮影時のサウンドフィードバック</small></div><button className={appSound?'setting-switch active':'setting-switch'} role="switch" aria-checked={appSound} onClick={()=>setAppSound(v=>!v)}><span/></button></div>
            <div className="app-setting-row"><div><strong>触覚フィードバック · HAPTICS</strong><small>対応端末で軽い振動を使用</small></div><button className={appHaptics?'setting-switch active':'setting-switch'} role="switch" aria-checked={appHaptics} onClick={()=>setAppHaptics(v=>!v)}><span/></button></div>
          </div>
          <div className="app-settings-group"><span className="app-settings-group-title">YOUR DATA · データ管理</span>
            <button className="app-settings-action" onClick={()=>{setShowAppSettings(false);importInputRef.current?.click()}}><Images size={17}/><span><strong>アルバムを読み込む</strong><small>IMPORT PHOTO ALBUM · ZIP</small></span><ArrowRight size={16}/></button>
            <button className="app-settings-action" onClick={()=>{setShowAppSettings(false);mergeInputRef.current?.click()}}><Grid2X2 size={17}/><span><strong>アルバムを統合する</strong><small>MERGE MULTIPLE ALBUMS</small></span><ArrowRight size={16}/></button>
            <button className="app-settings-action" onClick={()=>{setShowAppSettings(false);cameraConfigInputRef.current?.click()}}><Download size={17}/><span><strong>カメラ設定を読み込む</strong><small>IMPORT CAMERA SETUP</small></span><ArrowRight size={16}/></button>
          </div>
          <div className="app-settings-storage"><Wifi size={17}/><div><strong>この端末に保存中</strong><small>写真とカメラは、このブラウザのローカル領域に保存されます。</small></div><span>LOCAL</span></div>
          <p className="app-settings-version">ROLLO. · LIFE, IN FILM. <span>MADE BY FOLIO.</span></p>
        </section>
      </div>}
      {showCreate && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false) }}>
        <section className="create-panel" role="dialog" aria-modal="true" aria-labelledby="create-title">
          <div className="panel-top"><span className="eyebrow">A NEW ROLL BEGINS</span><button className="icon-button close-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={19} /></button></div>
          {saved ? <div className="success-state"><div className="success-icon"><Check size={26} /></div><h2>Your camera is ready.</h2><p>Let the good moments roll.</p></div> : (
            <form onSubmit={createCamera}>
              <h2 id="create-title">Create a<br /><em>camera.</em></h2>
              <label className="field-label" htmlFor="camera-name">CAMERA NAME</label>
              <input id="camera-name" className="text-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sunday in Kamakura" maxLength={40} autoFocus />
              <div className="form-row-label"><label className="field-label" htmlFor="frames">FRAMES PER PERSON</label><strong>{frameLimit}</strong></div>
              <input id="frames" className="range-input" type="range" min="6" max="48" step="6" value={frameLimit} onChange={(event) => setFrameLimit(Number(event.target.value))} />
              <div className="range-ends"><span>6 FRAMES</span><span>48 FRAMES</span></div>
              <span className="field-label">CAMERA LOOK</span>
              <div className="filter-options">{filters.map((item) => <button type="button" key={item.id} className={filter === item.id ? 'filter-option selected' : 'filter-option'} onClick={() => setFilter(item.id)}><span className={'filter-swatch ' + item.id.toLowerCase()} /><strong>{item.label}</strong><small>{item.note}</small></button>)}</div>
              <label className="field-label" htmlFor="develop">DEVELOPMENT TIME</label>
              <select id="develop" className="text-input select-input" value={preset} onChange={(event) => setPreset(event.target.value as DevelopPresetId)}>{presets.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.duration}</option>)}</select>
              <div className="toggle-row"><div><strong><Sparkles size={15} /> PHOTO CHALLENGE</strong><small>撮影のきっかけになるテーマを設定します。</small></div><button type="button" role="switch" aria-checked={challenge} className={challenge ? 'toggle active' : 'toggle'} onClick={() => setChallenge(!challenge)}><span /></button></div>
              {challenge && <section style={{ margin: '14px 0 22px', padding: '16px', background: '#E9DDCB' }}>
                <span className="field-label" style={{ marginTop: 0 }}>みんな共通のテーマ</span>
                <p style={{ fontSize: '11px', color: '#79543D', lineHeight: 1.7, margin: '0 0 12px' }}>カメラに参加する全員に表示するテーマを選びます。複数選択できます。</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {challengeThemeLibrary.map((theme) => <label key={theme.id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '10px', background: 'rgba(244,235,221,.72)', fontSize: '11px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={challengeSharedThemes.includes(theme.id)} onChange={(event) => setChallengeSharedThemes((current) => event.target.checked ? [...current, theme.id] : current.filter((id) => id !== theme.id))} />
                    <span><strong>{theme.label}</strong><br /><small style={{ color: '#8D7C6C' }}>{theme.examples}</small></span>
                  </label>)}
                </div>
                <span className="field-label">自分のテーマ（最大3つ）</span>
                <p style={{ fontSize: '11px', color: '#79543D', lineHeight: 1.7, margin: '0 0 10px' }}>自分だけの撮影テーマを設定できます。参加メンバーの個人テーマは、参加後にそれぞれ設定する仕様です。</p>
                <div style={{ display: 'grid', gap: '8px' }}>
                  {challengePersonalThemes.map((theme, index) => <input key={index} className="text-input" value={theme} maxLength={40} placeholder={`個人テーマ ${index + 1}`} onChange={(event) => setChallengePersonalThemes((current) => current.map((value, itemIndex) => itemIndex === index ? event.target.value : value))} />)}
                </div>
              </section>}
              <div className="toggle-row"><div><strong><Users size={15} /> LIVE WALL</strong><small>接続中は撮影した写真が表示端末へすぐ送信されます。 · PHOTOS SEND IMMEDIATELY WHEN CONNECTED.</small></div><button type="button" role="switch" aria-checked={liveWall} className={liveWall ? 'toggle active' : 'toggle'} onClick={() => setLiveWall(!liveWall)}><span /></button></div>
              {liveWall && <p className="notice">LIVE WALLは試作版です。同じWi-Fiでの1対1接続を検証中です。 · EXPERIMENTAL: ONE-TO-ONE SAME-WI-FI CONNECTION IS UNDER TEST.</p>}
              <button className="primary-button submit-button" type="submit">Create camera <ArrowRight size={16} /></button>
              <p className="local-note"><Clock3 size={12} /> Saved on this device for now</p>
            </form>
          )}
        </section>
      </div>}
    </main>
  )
}
export default App
