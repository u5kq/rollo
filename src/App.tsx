import { useEffect, useState, type FormEvent } from 'react'
import { Aperture, ArrowRight, Check, ChevronRight, Clock3, Film, Plus, Sparkles, Users, X } from 'lucide-react'
import { db, type CameraRecord, type DevelopPresetId, type FilterId } from './database/db'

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

function App() {
  const [cameras, setCameras] = useState<CameraRecord[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [frameLimit, setFrameLimit] = useState(24)
  const [filter, setFilter] = useState<FilterId>('CLASSIC')
  const [preset, setPreset] = useState<DevelopPresetId>('STANDARD')
  const [challenge, setChallenge] = useState(false)
  const [liveWall, setLiveWall] = useState(false)
  const [saved, setSaved] = useState(false)

  async function refreshCameras() {
    setCameras(await db.cameras.orderBy('createdAt').reverse().toArray())
  }
  useEffect(() => { void refreshCameras() }, [])

  async function createCamera(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const camera: CameraRecord = {
      id: crypto.randomUUID(),
      name: name.trim() || 'Untitled camera',
      frameLimit,
      defaultFilter: filter,
      developPreset: preset,
      challengeEnabled: challenge,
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
      setLiveWall(false)
    }, 900)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="ROLLO home">rollo<span>.</span></a>
        <div className="topbar-right"><span className="folio-mark">A folio. project</span><button className="icon-button" aria-label="Create camera" onClick={() => setShowCreate(true)}><Plus size={19} /></button></div>
      </header>
      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> YOUR MOMENTS, ON FILM</p>
          <h1>Life,<br /><em>in film.</em></h1>
          <p className="hero-description">A little less looking.<br />A little more living.</p>
          <button className="primary-button" onClick={() => setShowCreate(true)}>Create a camera <ArrowRight size={16} /></button>
        </div>
        <div className="camera-art" aria-label="Illustration of a ROLLO film camera">
          <div className="camera-flash" /><div className="camera-body">
            <div className="camera-brand">rollo<span>.</span></div>
            <div className="camera-lens"><div className="lens-inner"><div className="lens-glint" /></div></div>
            <div className="camera-view" /><div className="camera-led" /><div className="camera-bottom">35 MM · MADE FOR MOMENTS</div>
          </div>
          <div className="camera-shadow" /><div className="art-caption">THE EVERYDAY EDITION <span>№ 001</span></div>
        </div>
        <div className="hero-index">01 / THE ROLLO EXPERIENCE</div>
      </section>
      <section className="intro-strip"><span>NOT JUST A CAMERA APP</span><p>Make the moment. Let it develop.</p><span>EST. FOR MEMORIES</span></section>
      <section className="section-block">
        <div className="section-heading"><div><p className="eyebrow">YOUR FILM ROLLS</p><h2>On the go<span>.</span></h2></div><span className="count-label">{String(cameras.length).padStart(2, '0')} CAMERAS</span></div>
        {cameras.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><Film size={24} strokeWidth={1.4} /></div><h3>Your first roll is waiting.</h3><p>Create a camera, invite your people,<br />and let the moments happen.</p><button className="text-button" onClick={() => setShowCreate(true)}>Make your first camera <ArrowRight size={15} /></button></div>
        ) : (
          <div className="camera-list">{cameras.map((camera, index) => (
            <article className="camera-card" key={camera.id}><div className="card-index">{String(index + 1).padStart(2, '0')}</div><div className="card-film"><Aperture size={25} strokeWidth={1.2} /></div><div className="card-info"><h3>{camera.name}</h3><p>{camera.frameLimit} frames <span>·</span> {camera.defaultFilter} <span>·</span> {presets.find((item) => item.id === camera.developPreset)?.duration}</p></div><span className="local-tag"><span /> ON THIS DEVICE</span><ChevronRight size={18} className="card-arrow" /></article>
          ))}</div>
        )}
      </section>
      <section className="manifesto"><p className="eyebrow">THE ROLLO WAY</p><div className="manifesto-grid">
        <div><span className="manifesto-number">01</span><h3>Take<br /><em>less.</em></h3><p>A limited number of frames makes every shot count.</p></div>
        <div><span className="manifesto-number">02</span><h3>Wait<br /><em>together.</em></h3><p>Let the anticipation become part of the memory.</p></div>
        <div><span className="manifesto-number">03</span><h3>See it<br /><em>again.</em></h3><p>When the roll develops, relive the day as it was.</p></div>
      </div></section>
      <footer className="footer"><a className="wordmark" href="#home">rollo<span>.</span></a><span>Life, in film.</span><span>MADE WITH CARE BY FOLIO.</span></footer>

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
              <div className="toggle-row"><div><strong><Sparkles size={15} /> Photo Challenge</strong><small>Give the roll a little theme.</small></div><button type="button" role="switch" aria-checked={challenge} className={challenge ? 'toggle active' : 'toggle'} onClick={() => setChallenge(!challenge)}><span /></button></div>
              <div className="toggle-row"><div><strong><Users size={15} /> LIVE WALL</strong><small>Show photos on a shared display.</small></div><button type="button" role="switch" aria-checked={liveWall} className={liveWall ? 'toggle active' : 'toggle'} onClick={() => setLiveWall(!liveWall)}><span /></button></div>
              {liveWall && <p className="notice">LIVE WALL shares each photo immediately after capture. Participants should know before joining.</p>}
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
