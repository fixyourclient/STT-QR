-- Chạy toàn bộ file này trong Supabase → SQL Editor.
-- TRƯỚC KHI CHẠY: đổi 'DOI-MAT-KHAU-XOA' ở cuối file thành mật khẩu xóa dữ liệu của bạn
-- (mật khẩu này KHÁC mật mã quản trị của ứng dụng).

create extension if not exists pgcrypto with schema extensions;

-- 1) Bảng điểm danh
create table if not exists public.attendance (
  id              uuid primary key,
  student_id      text        not null,
  attendance_date date        not null,
  scanned_at      timestamptz not null,
  full_name       text        not null,
  age             int,
  class_name      text        not null default '',
  class_number    int         not null default 0,
  division        text        not null default '',
  created_at      timestamptz not null default now(),
  unique (student_id, attendance_date)   -- mỗi người chỉ điểm danh 1 lần/ngày
);

alter table public.attendance enable row level security;

-- anon chỉ được ĐỌC và THÊM. Không có policy update/delete => không ai xóa/sửa trực tiếp được.
drop policy if exists "anon select" on public.attendance;
drop policy if exists "anon insert" on public.attendance;
create policy "anon select" on public.attendance for select to anon using (true);
create policy "anon insert" on public.attendance for insert to anon with check (true);

-- 2) Nơi lưu mật khẩu xóa (đã băm bcrypt, anon không đọc được)
create table if not exists public.app_secrets (
  key   text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;   -- không có policy nào
revoke all on public.app_secrets from anon, authenticated;

-- 3) Hàm xóa toàn bộ điểm danh, chỉ chạy khi đúng mật khẩu xóa
create or replace function public.clear_attendance(p_password text)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  stored text;
  n integer;
begin
  select value into stored from public.app_secrets where key = 'delete_password_hash';
  if stored is null or p_password is null or crypt(p_password, stored) <> stored then
    raise exception 'WRONG_PASSWORD';
  end if;
  delete from public.attendance where true;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.clear_attendance(text) from public;
grant execute on function public.clear_attendance(text) to anon;

-- 4) Đặt / đổi mật khẩu xóa (đổi chuỗi bên dưới rồi chạy lại khi muốn đổi)
insert into public.app_secrets (key, value)
values ('delete_password_hash', crypt('465472', gen_salt('bf')))
on conflict (key) do update set value = excluded.value;
