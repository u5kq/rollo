import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Copy, QrCode, ScanLine, X } from 'lucide-react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { acceptGuestResponse, createGuestResponse, createHostInvite, type GuestResponse, type HostInvite } from './localQrWebRtc'

type Props = { onClose: () => void }

export default function LocalQrPairing({onClose}:Props) {
  const [mode,setMode]=useState<'choose'|'host'|'guest'>('choose')
  const [invite,setInvite]=useState<HostInvite|null>(null)
  const [inviteImage,setInviteImage]=useState('')
  const [guestResponse,setGuestResponse]=useState<GuestResponse|null>(null)
  const [answerImage,setAnswerImage]=useState('')
  const [scanTarget,setScanTarget]=useState<'offer'|'answer'|null>(null)
  const [status,setStatus]=useState('同じWi-Fiに接続してから始めてください。')
  const [error,setError]=useState('')
  const [connected,setConnected]=useState(0)
  const videoRef=useRef<HTMLVideoElement>(null)
  const canvasRef=useRef<HTMLCanvasElement>(null)
  const streamRef=useRef<MediaStream|null>(null)
  const scanTimer=useRef<number>(0)

  async function createInvite() {
    try {
      setError('')
      const next=await createHostInvite(crypto.randomUUID().slice(0,8).toUpperCase())
      next.channel.onopen=()=>{setConnected(v=>v+1);setStatus('端末が直接接続されました。')}
      next.channel.onclose=()=>setStatus('参加端末との接続が終了しました。')
      setInvite(next)
      setInviteImage(await QRCode.toDataURL(next.qrText,{width:320,margin:2,errorCorrectionLevel:'L',color:{dark:'#29231F',light:'#FFF9F0'}}))
      setMode('host')
      setStatus('招待QRをゲストに読み取ってもらってください。')
    } catch(e) {setError(e instanceof Error?e.message:'招待を作成できませんでした。')}
  }

  async function startScan(target:'offer'|'answer') {
    try {
      setError('')
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
      streamRef.current=stream
      setScanTarget(target)
      if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play()}
      scanTimer.current=window.setInterval(()=>{
        const video=videoRef.current,canvas=canvasRef.current
        if(!video||!canvas||video.readyState<2||!video.videoWidth)return
        const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return
        canvas.width=video.videoWidth;canvas.height=video.videoHeight
        ctx.drawImage(video,0,0,canvas.width,canvas.height)
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
        const code=jsQR(pixels.data,pixels.width,pixels.height,{inversionAttempts:'attemptBoth'})
        if(code?.data)void handleCode(code.data,target)
      },250)
    } catch {setError('カメラを起動できません。カメラの許可設定を確認してください。')}
  }

  function stopScan(){
    window.clearInterval(scanTimer.current);scanTimer.current=0
    streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null
    setScanTarget(null)
  }

  async function handleCode(value:string,target:'offer'|'answer'){
    stopScan()
    try {
      if(target==='offer'){
        const response=await createGuestResponse(value)
        response.connection.ondatachannel=e=>{e.channel.onopen=()=>setStatus('ホストと直接接続しました！')}
        setGuestResponse(response)
        setAnswerImage(await QRCode.toDataURL(response.qrText,{width:320,margin:2,errorCorrectionLevel:'L',color:{dark:'#29231F',light:'#FFF9F0'}}))
        setMode('guest');setStatus('応答QRをホスト側で読み取ってください。')
      } else if(invite){
        const pc=await acceptGuestResponse(invite,value)
        pc.onconnectionstatechange=()=>setStatus(pc.connectionState==='connected'?'ゲストとの直接接続が完了しました。':pc.connectionState==='failed'?'接続できません。同じWi-Fiか確認してください。':'接続を確認しています…')
        setStatus('応答を受け取りました。直接接続を確認しています。')
      }
    } catch(e){setError(e instanceof Error?e.message:'QRコードを読み取れませんでした。')}
  }

  async function copyCurrent(){
    const value=mode==='host'?invite?.qrText:guestResponse?.qrText
    if(value)await navigator.clipboard.writeText(value)
  }

  useEffect(()=>()=>{stopScan();invite?.connection.close();guestResponse?.connection.close()},[])

  return <main className="local-pairing">
    <header className="local-pairing-head"><button className="shoot-back" onClick={onClose} aria-label="閉じる"><X size={18}/></button><div><span className="field-label">ROLLO · LOCAL LINK</span><h2>Wi-Fiでつながる</h2></div><span className="local-only-pill">NO CLOUD</span></header>
    {mode==='choose'&&<div className="local-pairing-choice"><img src="/rollo/illustrations/camera-mascot.svg" alt="" className="local-pairing-mascot"/><h3>みんなのカメラを、ひとつに。</h3><p>同じWi-Fiの端末同士をWebRTCで直接つなぎます。</p><button className="primary-button" onClick={()=>void createInvite()}><QrCode size={17}/> 招待QRをつくる</button><button className="secondary-button" onClick={()=>void startScan('offer')}><ScanLine size={17}/> 招待QRを読み取る</button></div>}
    {mode==='host'&&<div className="local-pairing-content"><span className="field-label">HOST · 招待する</span><h3>このQRを読み取ってね</h3>{inviteImage&&<img className="local-pairing-qr" src={inviteImage} alt="WebRTC招待QRコード"/>}<p>ゲストが招待QRを読み取ると応答QRが表示されます。そのQRをこちらで読み取って接続します。</p><button className="primary-button" onClick={()=>void startScan('answer')}><Camera size={16}/> 応答QRを読み取る</button><button className="text-button" onClick={()=>void copyCurrent()}><Copy size={14}/> QR情報をコピー</button><div className="local-pairing-status"><CheckCircle2 size={16}/> 接続済み {connected}台</div><button className="text-button" onClick={()=>void createInvite()}>別の端末を招待</button></div>}
    {mode==='guest'&&<div className="local-pairing-content"><span className="field-label">GUEST · 参加する</span><h3>ホストにこのQRを見せてね</h3>{answerImage&&<img className="local-pairing-qr" src={answerImage} alt="WebRTC応答QRコード"/>}<p>ホストが読み取ると、同じWi-Fi内で直接接続します。</p><button className="text-button" onClick={()=>void copyCurrent()}><Copy size={14}/> 応答情報をコピー</button></div>}
    {scanTarget&&<div className="local-scanner"><video ref={videoRef} playsInline muted/><canvas ref={canvasRef} hidden/><div className="local-scan-frame"/><p>QRコードを枠内に合わせてください</p><button className="secondary-button" onClick={stopScan}>読み取りをやめる</button></div>}
    {error&&<p className="local-pairing-error" role="alert">{error}</p>}
    <p className="local-pairing-foot">{status}</p><p className="local-pairing-footnote">双方向QRでの接続試作です。写真転送との統合・複数ゲストの安定動作は未完了です。クラウドや外部中継には切り替えません。</p>
  </main>
}
