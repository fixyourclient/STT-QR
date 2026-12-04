<<<<<<< HEAD
import { useEffect, useState } from 'react'
import { ClipboardCopy, Download, RefreshCw, Trash2, Users } from 'lucide-react'
import type { AttendanceRow } from '../types'
=======
import { FormEvent, useEffect, useState } from 'react'
import { ClipboardCopy, Cloud, CloudOff, Download, RefreshCw, Trash2, Users } from 'lucide-react'
import type { AttendanceRow } from '../types'
import { clearRemoteAttendance, supabaseConfigured, syncAttendance } from '../supabase'
>>>>>>> master
import { clearAttendance, copyText, downloadCsv, loadAttendance, todayString, toTsv } from '../store'

export default function Attendance() {
  const [rows, setRows] = useState<AttendanceRow[]>([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
<<<<<<< HEAD
=======
  const [syncing, setSyncing] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [alsoLocal, setAlsoLocal] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [cloudError, setCloudError] = useState('')
>>>>>>> master
  const date = todayString()
  const load = () => { setLoading(true); setRows(loadAttendance()); setTimeout(() => setLoading(false), 250) }
  useEffect(load, [])

  const today = rows.filter(r => r.date === date).sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))
  const flash = (text: string) => { setNotice(text); setTimeout(() => setNotice(''), 2500) }
  const copy = async (list: AttendanceRow[]) => flash(await copyText(toTsv(list)) ? `Đã sao chép ${list.length} dòng — dán thẳng vào Google Sheets/Excel.` : 'Không sao chép được, hãy dùng nút tải CSV.')
  const clear = () => { if (confirm('Xóa toàn bộ dữ liệu điểm danh trên thiết bị này? Hãy xuất dữ liệu trước.')) { clearAttendance(); load() } }

<<<<<<< HEAD
=======
  const sync = async () => {
    setSyncing(true); setCloudError('')
    try { const r = await syncAttendance(); load(); flash(`Đã đồng bộ: đẩy lên ${r.pushed}, tải về ${r.pulled} (tổng ${r.total} lượt).`) }
    catch (e) { setCloudError(e instanceof Error ? e.message : 'Đồng bộ thất bại.') }
    finally { setSyncing(false) }
  }
  const deleteRemote = async (event: FormEvent) => {
    event.preventDefault()
    if (!confirm('Xóa TOÀN BỘ dữ liệu điểm danh trên Supabase? Không thể hoàn tác.')) return
    setDeleting(true); setCloudError('')
    try {
      const n = await clearRemoteAttendance(deletePassword)
      if (alsoLocal) clearAttendance()
      load(); setShowDelete(false); setDeletePassword('')
      flash(`Đã xóa ${n} lượt điểm danh trên Supabase${alsoLocal ? ' và trên thiết bị này' : ''}.`)
    } catch (e) { setCloudError(e instanceof Error ? e.message : 'Xóa thất bại.') }
    finally { setDeleting(false) }
  }

>>>>>>> master
  return <section className="attendance-page">
    <div className="list-heading"><div><span className="eyebrow">Lưu trên thiết bị này</span><h1>Danh sách hôm nay</h1><p>{new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</p></div><button onClick={load}><RefreshCw size={17} className={loading ? 'spin' : ''} /> Làm mới</button></div>
    <div className="count-banner"><Users size={23} /><div><b>{today.length}</b><span>người đã có mặt</span></div></div>
    <div className="export-actions">
      <button onClick={() => copy(rows)} disabled={!rows.length}><ClipboardCopy size={17} /> Sao chép dữ liệu</button>
      <button onClick={() => downloadCsv(rows, `diem-danh-${date}.csv`)} disabled={!rows.length}><Download size={17} /> Tải CSV</button>
      <button onClick={clear} disabled={!rows.length}><Trash2 size={17} /> Xóa dữ liệu</button>
    </div>
<<<<<<< HEAD
=======
    <div className="cloud-card">
      <div className="cloud-title">{supabaseConfigured ? <Cloud size={20} /> : <CloudOff size={20} />}<div><b>Cơ sở dữ liệu Supabase</b><small>{supabaseConfigured ? 'Đồng bộ điểm danh giữa các thiết bị' : 'Chưa cấu hình — xem README'}</small></div></div>
      <div className="export-actions">
        <button onClick={sync} disabled={!supabaseConfigured || syncing}><RefreshCw size={17} className={syncing ? 'spin' : ''} /> {syncing ? 'Đang đồng bộ…' : 'Đồng bộ ngay'}</button>
        <button onClick={() => { setShowDelete(v => !v); setCloudError('') }} disabled={!supabaseConfigured} className="danger-btn"><Trash2 size={17} /> Xóa dữ liệu trên Supabase</button>
      </div>
      {showDelete && <form className="delete-form" onSubmit={deleteRemote}>
        <label>Mật khẩu xóa dữ liệu<input type="password" autoComplete="off" required value={deletePassword} onChange={e => setDeletePassword(e.target.value)} placeholder="Khác với mật mã quản trị" /></label>
        <label className="check"><input type="checkbox" checked={alsoLocal} onChange={e => setAlsoLocal(e.target.checked)} /> Xóa luôn dữ liệu trên thiết bị này (nếu không, lần đồng bộ sau sẽ đẩy lại lên)</label>
        <button className="primary danger" disabled={deleting || !deletePassword}>{deleting ? 'Đang xóa…' : 'Xác nhận xóa'}</button>
      </form>}
      {cloudError && <div className="error" role="alert">{cloudError}</div>}
    </div>
>>>>>>> master
    {notice && <p role="status">{notice}</p>}
    <div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>Họ và tên</th><th>Lớp</th><th>STT</th><th>Ban</th><th>Trạng thái</th></tr></thead><tbody>
      {today.map(row => <tr key={row.id}><td>{new Date(row.scannedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</td><td><b>{row.fullName}</b></td><td>{row.className}</td><td>{row.classNumber}</td><td>{row.division}</td><td><span className="present">Có mặt</span></td></tr>)}
      {!today.length && <tr><td colSpan={6} className="empty-list">Chưa có lượt điểm danh nào hôm nay.</td></tr>}
    </tbody></table></div>
  </section>
}
