import { useEffect, useRef, useState } from 'react'
import { Grid3X3, Image as ImageIcon, Camera } from 'lucide-react'
import LocalQrPairing from './LocalQrPairing'

type WallPhoto = { id: string; name: string; blob: Blob; url: string }
type IncomingPhoto = { id: string; name: string; blob: Blob }

export default function LiveWallTab() {
  const [photos, setPhotos] = useState<WallPhoto[]>([])
  const [layout, setLayout] = useState<'collage'|'grid'|'film'>('collage')
  const channelRef = useRef<BroadcastChannel|null>(null)
  const photosRef = useRef<WallPhoto[]>([])

  function addPhoto(photo: IncomingPhoto) {
    if (!photo?.blob || !photo.id) return
    setPhotos(old => {
      if (old.some(item => item.id === photo.id)) return old
      const next = [{ ...photo, url: URL.createObjectURL(photo.blob) }, ...old].slice(0, 80)
      photosRef.current = next
      return next
    })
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

  return <main className={`local-pairing local-pairing-wall-open local-wall-tab`}>
    <header className="local-pairing-head local-wall-head">
      <div><span className="field-label">ROLLO · INSTANT GALLERY</span><h2>LIVE WALL</h2></div>
      <span className="local-only-pill">{photos.length} FRAMES</span>
    </header>
    <LocalQrPairing onClose={() => undefined} visible inline onPhotoReceived={addPhoto}/>
    <section className={`local-live-wall local-wall-${layout}`}>
      <div className="local-wall-title"><span className="field-label">DEVELOPED MOMENTS</span><h1>Every frame<br/><em>has a story.</em></h1><p>みんなの「今」が、ここに集まる。</p></div>
      <div className="local-wall-toolbar">
        <span>{photos.length.toString().padStart(2,'0')} PHOTOS</span>
        <div><button className={layout==='collage'?'active':''} onClick={()=>setLayout('collage')} aria-label="コラージュ"><ImageIcon size={16}/></button><button className={layout==='grid'?'active':''} onClick={()=>setLayout('grid')} aria-label="グリッド"><Grid3X3 size={16}/></button><button className={layout==='film'?'active':''} onClick={()=>setLayout('film')} aria-label="フィルム"><Camera size={16}/></button></div>
      </div>
      {photos.length ? <div className="local-wall-frames">{photos.map((photo,index)=><figure key={photo.id} className={`local-instant-photo local-instant-${index%5}`}><img src={photo.url} alt="ROLLOで届いた写真"/><figcaption><strong>{photo.name}</strong><span>ROLLO · FRAME {String(photos.length-index).padStart(2,'0')}</span></figcaption></figure>)}</div> : <div className="local-wall-empty"><h2>Waiting for memories.</h2><p>カメラから写真が届くと、ここに現像されます。</p></div>}
    </section>
    <p className="local-wall-live-status"><span/> LIVE · 接続中のROLLOから写真を受信します</p>
  </main>
}
