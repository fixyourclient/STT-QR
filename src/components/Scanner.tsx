import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Camera, CheckCircle2, Keyboard, RotateCcw, TriangleAlert, XCircle } from 'lucide-react'
import { recordScan } from '../store'
import { supabaseConfigured, syncAttendance } from '../supabase'
import type { Student } from '../types'

type ScanResult = { message: string; student?: Student; duplicate?: boolean }
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

export default function Scanner({ onScanned }: { onScanned: () => void }) {
  const video = useRef<HTMLVideoElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const detector = useRef<Detector | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const busy = useRef(false)
  const lastBad = useRef({ text: '', at: 0 })
  const [active, setActive] = useState(false)
  const [manual, setManual] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState('')

  const stop = async () => {
    if (timer.current) clearTimeout(timer.current); timer.current = null
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null
    if (video.current) video.current.srcObject = null
    setActive(false)
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); stream.current?.getTracks().forEach(t => t.stop()) }, [])

  const submitToken = async (token: string) => {
    if (busy.current) return
    busy.current = true; setError('')
    try {
      const data = recordScan(token)
      setResult(data); onScanned(); await stop()
      if (supabaseConfigured && !data.duplicate) syncAttendance().catch(() => {}) // đồng bộ nền; lỗi mạng sẽ được bù ở lần đồng bộ thủ công
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể đọc mã này.')
    } finally { busy.current = false }
  }

  // Đọc TOÀN BỘ khung hình camera: BarcodeDetector gốc nếu có, không thì jsQR.
  const decodeFrame = async (v: HTMLVideoElement): Promise<string | null> => {
    if (detector.current) {
      try { const found = await detector.current.detect(v); if (found.length) return found[0].rawValue } catch { detector.current = null }
      if (detector.current) return null
    }
    const scale = Math.min(1, 1000 / v.videoWidth)
    const w = Math.round(v.videoWidth * scale), h = Math.round(v.videoHeight * scale)
    const c = (canvas.current ??= document.createElement('canvas'))
    c.width = w; c.height = h
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(v, 0, 0, w, h)
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' })?.data ?? null
  }

  const loop = async () => {
    const v = video.current
    if (!v || !stream.current) return
    if (v.readyState >= 2 && v.videoWidth && !busy.current) {
      try {
        const text = await decodeFrame(v)
        if (text && stream.current) {
          const now = Date.now()
          if (!(text === lastBad.current.text && now - lastBad.current.at < 2500)) {
            await submitToken(text)
            if (stream.current) lastBad.current = { text, at: now } // mã sai: không báo lặp liên tục
          }
        }
      } catch { /* bỏ qua khung lỗi */ }
    }
    if (stream.current) timer.current = setTimeout(loop, 60)
  }

  const start = async () => {
    setError(''); setResult(null)
    try {
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
      try { detector.current = BD ? new BD({ formats: ['qr_code'] }) : null } catch { detector.current = null }
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } })
      stream.current = media
      const v = video.current!
      v.srcObject = media; v.setAttribute('playsinline', 'true'); v.muted = true
      await v.play()
      setActive(true)
      loop()
    } catch { setError('Không thể mở camera. Hãy cấp quyền camera cho ứng dụng rồi thử lại.'); await stop() }
  }

  const reset = () => { setResult(null); setError(''); setManual(''); busy.current = false }

  return (
    <section className="scanner-page">
      <div className="center-heading"><span className="eyebrow">Điểm danh hôm nay</span><h1>Đưa mã QR vào khung</h1><p>Camera sẽ tự nhận diện và ghi nhận chỉ trong vài giây.</p></div>
      <div className="scanner-grid">
        <div className={`camera-card ${active ? 'active' : ''}`}>
          <div id="reader"><video ref={video} muted playsInline style={{ display: active ? 'block' : 'none' }} /></div>
          {!active && !result && <div className="camera-empty"><div className="scan-icon"><ScanCorners /></div><h2>Sẵn sàng quét</h2><p>Cho phép truy cập camera để bắt đầu</p><button className="primary" onClick={start}><Camera size={19} /> Mở camera</button></div>}
          {active && <button className="stop-camera" onClick={stop}>Dừng camera</button>}
          {result && <div className={`scan-result ${result.duplicate ? 'duplicate' : ''}`}>
            {result.duplicate ? <TriangleAlert size={54} /> : <CheckCircle2 size={54} />}
            <span>{result.duplicate ? 'Đã điểm danh' : 'Thành công'}</span>
            <h2>{result.student?.fullName}</h2>
            <p>{result.student?.className} · Số {result.student?.classNumber}</p>
            <button className="primary" onClick={reset}><RotateCcw size={18} /> Quét người tiếp theo</button>
          </div>}
        </div>
        <aside className="scanner-side">
          <div className="status-card"><span className="status-dot" /><div><b>Hệ thống đang hoạt động</b><small>{supabaseConfigured ? 'Tự động đồng bộ với Supabase' : 'Dữ liệu lưu ngay trên thiết bị này'}</small></div></div>
          <div className="manual-card"><Keyboard size={22} /><h3>Nhập mã thủ công</h3><p>Dùng khi camera không thể nhận diện.</p><textarea value={manual} onChange={e => setManual(e.target.value)} placeholder="Dán nội dung mã QR tại đây" /><button disabled={!manual.trim()} onClick={() => submitToken(manual)}>Xác nhận mã</button></div>
          {error && <div className="scan-error"><XCircle size={20} /><span>{error}</span></div>}
        </aside>
      </div>
    </section>
  )
}

function ScanCorners() {
  return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 24V12a4 4 0 0 1 4-4h12M40 8h12a4 4 0 0 1 4 4v12M56 40v12a4 4 0 0 1-4 4H40M24 56H12a4 4 0 0 1-4-4V40" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
}
