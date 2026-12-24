import { useEffect, useRef, useState } from 'react'
import { Grid3X3, Image as ImageIcon, Camera, X, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react'
import LocalQrPairing from './LocalQrPairing'

type WallPhoto = { id: string; name: string; blob: Blob; url: string }
type IncomingPhoto = { id: string; name: string; blob: Blob }

export default function LiveWallTab() {
  const [photos, setPhotos] = useState<WallPhoto[]>([])
  const [layout, setLayout] = useState<'collage'|'grid'|'film'>('collage')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const channelRef = useRef<BroadcastChannel|null>(null)
  const photosRef = useRef<WallPhoto[]>([])
  const selectedPhoto = photos.find(photo => photo.id === selectedId) || null
  const selectedIndex = selectedPhoto ? photos.findIndex(photo => photo.id === selectedPhoto.id) : -1

  function addPhoto(photo: IncomingPhoto) {
    if (!photo?.blob || !photo.id) return
    setPhotos(old => {
      if (old.some(item => item.id === photo.id)) return old
      const next = [{ ...photo, url: URL.createObjectURL(photo.blob) }, ...old].slice(0, 80)
      photosRef.current = next
      return next
    })
  }

  function movePhoto(direction: number) {
    if (selectedIndex < 0 || !photos.length) return
    const nextIndex = (selectedIndex + direction + photos.length) % photos.length
    setSelectedId(photos[nextIndex].id)
  }

  useEffect(() => {
    const channel = new BroadcastChannel('rollo-live-wall-v1')
    channelRef.current = channel
    channel.onmessage = event => {
      const data = event.data as { type?: string; photos?: IncomingPhoto[]; photo?: IncomingPhoto }
      if (data.type === 'wall-snapshot') (data.photos || []).forEach(addPhoto)
      if (data.type === 'wall-photo' && data.photo) addPhoto(data.photo)
    }
    channel.postMessage({ type: 'wall-ready' })
    return () => {
      channel.close()
      channelRef.current = null
      photosRef.current.forEach(photo => URL.revokeObjectURL(photo.url))
      photosRef.current = []
    }
  }, [])

  useEffect(() => {
    if (!selectedId) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null)
      if (event.key === 'ArrowLeft') movePhoto(1)
      if (event.key === 'ArrowRight') movePhoto(-1)
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [selectedId, selectedIndex, photos])

  return <main className={`local-pairing local-pairing-wall-open local-wall-tab`}>
    <header className="local-pairing-head local-wall-head">
      <div><span className="field-label">ROLLO · INSTANT GALLERY</span><h2>LIVE WALL</h2><span className="local-link-persist">A little gallery of moments, made together.</span></div>
      <span className="local-only-pill">{photos.length.toString().padStart(2,'0')} FRAMES</span>
    </header>
    <LocalQrPairing onClose={() => undefined} visible inline onPhotoReceived={addPhoto}/>
    <section className={`local-live-wall local-wall-${layout}`}>
      <div className="local-wall-title">
        <span className="field-label">THE GOOD TIMES, DEVELOPED</span>
        <h1>Little moments.<br/><em>Big memories.</em></h1>
        <p>みんなの「今」が、ここに集まる。</p>
        <div className="local-wall-title-meta"><span>SHARED IN REAL TIME</span><i/><span>NO CLOUD · LOCAL ONLY</span></div>
      </div>
      <div className="local-wall-toolbar">
        <div className="local-wall-count"><span>{photos.length.toString().padStart(2,'0')}</span><small>DEVELOPED FRAMES</small></div>
        <div className="local-wall-layouts" aria-label="表示レイアウト">
          <button className={layout==='collage'?'active':''} onClick={()=>setLayout('collage')} aria-label="コラージュ表示" title="Collage"><ImageIcon size={16}/><span>COLLAGE</span></button>
          <button className={layout==='grid'?'active':''} onClick={()=>setLayout('grid')} aria-label="グリッド表示" title="Grid"><Grid3X3 size={16}/><span>GRID</span></button>
          <button className={layout==='film'?'active':''} onClick={()=>setLayout('film')} aria-label="フィルム表示" title="Film"><Camera size={16}/><span>FILM</span></button>
        </div>
      </div>
      {photos.length ? <div className="local-wall-frames">{photos.map((photo,index)=><button type="button" key={photo.id} className={`local-instant-photo local-instant-${index%5}`} onClick={()=>setSelectedId(photo.id)} aria-label={`${photo.name} の写真を拡大`}>
        <span className="local-instant-image-wrap"><img src={photo.url} alt="ROLLOで届いた写真"/><span className="local-instant-zoom"><Maximize2 size={15}/></span></span>
        <span className="local-instant-caption"><strong>{photo.name || 'UNTITLED MOMENT'}</strong><span>ROLLO · FRAME {String(photos.length-index).padStart(2,'0')}</span></span>
      </button>)}</div> : <div className="local-wall-empty"><div className="local-wall-empty-mark"><Camera size={28}/></div><span className="field-label">YOUR GALLERY IS READY</span><h2>Waiting for memories.</h2><p>カメラから写真が届くと、ここに現像されます。</p></div>}
    </section>
    <p className="local-wall-live-status"><span/> LIVE · 接続中のROLLOから写真を受信します</p>
    {selectedPhoto && <div className="wall-lightbox" role="dialog" aria-modal="true" aria-label="写真の拡大表示" onClick={()=>setSelectedId(null)}>
      <div className="wall-lightbox-top"><span>ROLLO · FRAME {String(photos.length-selectedIndex).padStart(2,'0')} / {String(photos.length).padStart(2,'0')}</span><button type="button" onClick={()=>setSelectedId(null)} aria-label="閉じる"><X size={22}/></button></div>
      <button type="button" className="wall-lightbox-nav wall-lightbox-prev" onClick={event=>{event.stopPropagation();movePhoto(1)}} aria-label="前の写真"><ChevronLeft size={28}/></button>
      <figure className="wall-lightbox-print" onClick={event=>event.stopPropagation()}>
        <img src={selectedPhoto.url} alt="拡大された写真"/>
        <figcaption><strong>{selectedPhoto.name || 'UNTITLED MOMENT'}</strong><span>CAPTURED & SHARED WITH ROLLO.</span></figcaption>
      </figure>
      <button type="button" className="wall-lightbox-nav wall-lightbox-next" onClick={event=>{event.stopPropagation();movePhoto(-1)}} aria-label="次の写真"><ChevronRight size={28}/></button>
      <div className="wall-lightbox-bottom"><span>SWIPE OR USE ARROW KEYS</span><span>{selectedIndex+1} / {photos.length}</span></div>
    </div>}
  </main>
}
