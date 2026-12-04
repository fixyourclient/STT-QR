import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AttendanceRow } from './types'
import { loadAttendance, saveAttendance } from './store'

const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim()
const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export const supabaseConfigured = Boolean(url && anonKey)

let client: SupabaseClient | null = null
function db() {
  if (!supabaseConfigured) throw new Error('Chưa cấu hình Supabase. Hãy điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env.')
  return (client ??= createClient(url, anonKey, { auth: { persistSession: false } }))
}

type DbRow = {
  id: string; student_id: string; attendance_date: string; scanned_at: string
  full_name: string; age: number | null; class_name: string; class_number: number; division: string
}

const toDb = (r: AttendanceRow): DbRow => ({
  id: r.id, student_id: r.studentId, attendance_date: r.date, scanned_at: r.scannedAt,
  full_name: r.fullName, age: r.age ?? null, class_name: r.className, class_number: r.classNumber, division: r.division,
})
const fromDb = (r: DbRow): AttendanceRow => ({
  id: r.id, studentId: r.student_id, date: r.attendance_date, scannedAt: r.scanned_at,
  fullName: r.full_name, age: r.age ?? undefined, className: r.class_name, classNumber: r.class_number, division: r.division,
})

const message = (e: { message?: string } | null) => e?.message || 'Lỗi không xác định'

async function fetchAll(): Promise<AttendanceRow[]> {
  const out: AttendanceRow[] = []
  const size = 1000
  for (let from = 0; ; from += size) {
    const { data, error } = await db().from('attendance').select('*').order('scanned_at').range(from, from + size - 1)
    if (error) throw new Error('Không tải được dữ liệu từ Supabase: ' + message(error))
    out.push(...(data as DbRow[]).map(fromDb))
    if (!data || data.length < size) break
  }
  return out
}

export type SyncSummary = { pushed: number; pulled: number; total: number }

/** Đồng bộ hai chiều: đẩy bản ghi chỉ có ở máy lên Supabase, kéo bản ghi chỉ có trên Supabase về máy. */
export async function syncAttendance(): Promise<SyncSummary> {
  const remote = await fetchAll()
  const local = loadAttendance()
  const key = (r: AttendanceRow) => `${r.studentId}|${r.date}`
  const remoteKeys = new Set(remote.map(key)), localKeys = new Set(local.map(key))

  const toPush = local.filter(r => !remoteKeys.has(key(r)))
  for (let i = 0; i < toPush.length; i += 500) {
    const { error } = await db().from('attendance')
      .upsert(toPush.slice(i, i + 500).map(toDb), { onConflict: 'student_id,attendance_date', ignoreDuplicates: true })
    if (error) throw new Error('Không đẩy được dữ liệu lên Supabase: ' + message(error))
  }

  const toPull = remote.filter(r => !localKeys.has(key(r)))
  const merged = [...local, ...toPull].sort((a, b) => a.scannedAt.localeCompare(b.scannedAt))
  if (toPull.length) saveAttendance(merged)
  return { pushed: toPush.length, pulled: toPull.length, total: merged.length }
}

/** Xóa toàn bộ điểm danh trên Supabase. Chỉ thành công khi đúng mật khẩu xóa (kiểm tra trong database). */
export async function clearRemoteAttendance(password: string): Promise<number> {
  const { data, error } = await db().rpc('clear_attendance', { p_password: password })
  if (error) {
    if (error.message.includes('WRONG_PASSWORD')) throw new Error('Mật khẩu xóa không đúng.')
    throw new Error('Không xóa được dữ liệu: ' + message(error))
  }
  return Number(data ?? 0)
}
