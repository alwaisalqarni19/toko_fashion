-- Buku alamat pengiriman akun pembeli (fitur Maps). Jalankan sekali di Supabase SQL Editor.
-- Catatan: bila tabel ini sudah ada (dibuat tim), perintah di bawah dilewati; backend sudah menyesuaikan dengan kolom yang ada.
create table if not exists alamat_pengiriman (
  id          bigint generated always as identity primary key,
  user_id     bigint not null references users(id) on delete cascade,
  label       text not null,
  penerima    text not null,
  hp          text not null,
  alamat      text not null,
  catatan     text not null default '',
  latitude    double precision,
  longitude   double precision,
  utama       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists alamat_pengiriman_user_idx on alamat_pengiriman(user_id);
-- RLS aktif tanpa kebijakan: hanya backend (service key) yang bisa membaca/menulis.
alter table alamat_pengiriman enable row level security;
