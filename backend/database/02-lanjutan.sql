-- =====================================================================
-- AISANCE — MIGRASI LANJUTAN (jalankan SETELAH skema.sql + seed.sql + kolom Google/OTP)
-- Aman dijalankan berulang (IF NOT EXISTS / DROP IF EXISTS).
-- Cara: Supabase > SQL Editor > tempel semua > Run.
-- PENTING: backend harus memakai SERVICE ROLE KEY (bukan anon key) di SUPABASE_KEY,
-- karena semua tabel dikunci RLS tanpa policy.
-- =====================================================================

-- ---------- 0. Kolom akun (Google + OTP) kalau belum ada ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id            TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kode_reset           TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kode_reset_expired   TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kode_reset_percobaan INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kode_reset_terakhir  TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_reset          TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_reset_expired  TIMESTAMPTZ;
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;   -- akun Google boleh tanpa kata sandi
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_unik ON users (google_id) WHERE google_id IS NOT NULL;

-- ---------- 1. Kacamata ----------
ALTER TABLE produk DROP CONSTRAINT IF EXISTS produk_kategori_check;
ALTER TABLE produk ADD  CONSTRAINT produk_kategori_check
  CHECK (kategori IN ('wanita','pria','sepatu','tas','kacamata'));
ALTER TABLE produk DROP CONSTRAINT IF EXISTS produk_rak_check;
ALTER TABLE produk ADD  CONSTRAINT produk_rak_check
  CHECK (rak IN ('lookbook','wanita','pria','streetwear','sepatu','tas','kacamata'));

-- ---------- 2. Pesanan: metode + pembayaran ----------
ALTER TABLE pesanan DROP CONSTRAINT IF EXISTS pesanan_metode_check;
ALTER TABLE pesanan ADD  CONSTRAINT pesanan_metode_check
  CHECK (metode IN ('Transfer bank','E-wallet','Bayar di tempat (COD)','Pembayaran online'));
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS status_bayar TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE pesanan DROP CONSTRAINT IF EXISTS pesanan_status_bayar_check;
ALTER TABLE pesanan ADD  CONSTRAINT pesanan_status_bayar_check
  CHECK (status_bayar IN ('menunggu','lunas','gagal','kedaluwarsa','manual'));
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS snap_token  TEXT;
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS batas_bayar TIMESTAMPTZ;
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;   -- titik antar dari peta (opsional)
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
CREATE INDEX IF NOT EXISTS pesanan_status ON pesanan (status, created_at DESC);

-- ---------- 3. Riwayat status ----------
CREATE TABLE IF NOT EXISTS pesanan_riwayat (
  id         BIGSERIAL PRIMARY KEY,
  pesanan_id BIGINT NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  status     TEXT   NOT NULL CHECK (status IN ('diproses','dikirim','selesai','batal')),
  waktu      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pesanan_riwayat_pesanan ON pesanan_riwayat (pesanan_id, waktu);

-- ---------- 4. Ulasan ----------
CREATE TABLE IF NOT EXISTS ulasan (
  id         BIGSERIAL PRIMARY KEY,
  produk_id  TEXT   NOT NULL REFERENCES produk(id)  ON UPDATE CASCADE ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  pesanan_id BIGINT NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  bintang    INT    NOT NULL CHECK (bintang BETWEEN 1 AND 5),
  komentar   TEXT   NOT NULL DEFAULT '' CHECK (char_length(komentar) <= 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (produk_id, pesanan_id)
);
CREATE INDEX IF NOT EXISTS ulasan_produk ON ulasan (produk_id, created_at DESC);

-- Ringkasan rating per produk (rata, jumlah, sebaran)
CREATE OR REPLACE VIEW ringkasan_rating AS
SELECT produk_id,
       ROUND(AVG(bintang)::numeric, 2)        AS rata,
       COUNT(*)::int                          AS jumlah,
       COUNT(*) FILTER (WHERE bintang = 1)::int AS b1,
       COUNT(*) FILTER (WHERE bintang = 2)::int AS b2,
       COUNT(*) FILTER (WHERE bintang = 3)::int AS b3,
       COUNT(*) FILTER (WHERE bintang = 4)::int AS b4,
       COUNT(*) FILTER (WHERE bintang = 5)::int AS b5,
       MAX(created_at)                        AS terakhir
FROM ulasan GROUP BY produk_id;

-- ---------- 5. Pesan kontak (aman kalau sudah ada) + pengaturan + favorit ----------
CREATE TABLE IF NOT EXISTS pesan_kontak (
  id           BIGSERIAL PRIMARY KEY,
  nama         TEXT NOT NULL,
  email        TEXT NOT NULL,
  topik        TEXT NOT NULL CHECK (topik IN ('Pesanan','Ukuran & stok','Kerja sama','Lainnya')),
  pesan        TEXT NOT NULL CHECK (char_length(trim(pesan)) >= 10),
  sudah_dibaca BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS favorit (
  user_id    BIGINT NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  produk_id  TEXT   NOT NULL REFERENCES produk(id) ON UPDATE CASCADE ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, produk_id)
);
CREATE TABLE IF NOT EXISTS pengaturan (
  kunci TEXT PRIMARY KEY,
  nilai JSONB NOT NULL
);
INSERT INTO pengaturan (kunci, nilai) VALUES
  ('ambang_stok', '5'::jsonb),
  -- Lokasi toko untuk peta di halaman Kontak (ganti ke alamat asli sebelum presentasi)
  ('lokasi_toko', '{"nama":"AISANCE","alamat":"Mataram, Nusa Tenggara Barat","lat":-8.5833,"lng":116.1167}'::jsonb)
ON CONFLICT (kunci) DO NOTHING;

-- ---------- 6. Fungsi transaksi ----------

-- 6a. Buat pesanan: stok dikunci + dikurangi, total dihitung dari harga DB (bukan dari browser).
--     p_items = [{"id":"w-blazer","ukuran":"M","jumlah":2}, ...]
CREATE OR REPLACE FUNCTION buat_pesanan(
  p_user_id BIGINT, p_nama TEXT, p_alamat TEXT, p_hp TEXT, p_metode TEXT, p_items JSONB,
  p_lat DOUBLE PRECISION DEFAULT NULL, p_lng DOUBLE PRECISION DEFAULT NULL
) RETURNS TABLE (pesanan_id BIGINT, nomor TEXT, total BIGINT, status_bayar TEXT, batas_bayar TIMESTAMPTZ)
LANGUAGE plpgsql AS $$
DECLARE
  it        JSONB;
  v_id      TEXT;
  v_ukuran  TEXT;
  v_jumlah  INT;
  v_nama    TEXT;
  v_harga   BIGINT;
  v_aktif   BOOLEAN;
  v_stok    INT;
  v_total   BIGINT := 0;
  v_nomor   TEXT;
  v_pid     BIGINT;
  v_online  BOOLEAN := (p_metode = 'Pembayaran online');
  v_bayar   TEXT;
  v_batas   TIMESTAMPTZ;
  v_baris   JSONB := '[]'::jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'KERANJANG_KOSONG';
  END IF;
  IF p_metode NOT IN ('Transfer bank','E-wallet','Bayar di tempat (COD)','Pembayaran online') THEN
    RAISE EXCEPTION 'METODE_TIDAK_VALID';
  END IF;
  IF v_online AND p_user_id IS NULL THEN
    RAISE EXCEPTION 'ONLINE_BUTUH_LOGIN';
  END IF;

  -- Urutkan per (produk, ukuran) supaya dua pesanan bersamaan tidak saling mengunci (deadlock)
  FOR it IN
    SELECT e FROM jsonb_array_elements(p_items) e ORDER BY e->>'id', e->>'ukuran'
  LOOP
    v_id := it->>'id';  v_ukuran := it->>'ukuran';  v_jumlah := (it->>'jumlah')::int;
    IF v_id IS NULL OR v_ukuran IS NULL OR v_jumlah IS NULL OR v_jumlah <= 0 OR v_jumlah > 99 THEN
      RAISE EXCEPTION 'ITEM_TIDAK_VALID';
    END IF;

    SELECT nama, harga, aktif INTO v_nama, v_harga, v_aktif FROM produk WHERE id = v_id;
    IF NOT FOUND OR NOT v_aktif THEN RAISE EXCEPTION 'PRODUK_TIDAK_ADA:%', v_id; END IF;

    SELECT stok INTO v_stok FROM produk_ukuran WHERE produk_id = v_id AND ukuran = v_ukuran FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'UKURAN_TIDAK_ADA:% %', v_nama, v_ukuran; END IF;
    IF v_stok < v_jumlah THEN RAISE EXCEPTION 'STOK_KURANG:% %', v_nama, v_ukuran; END IF;

    UPDATE produk_ukuran SET stok = stok - v_jumlah WHERE produk_id = v_id AND ukuran = v_ukuran;
    v_total := v_total + v_harga * v_jumlah;
    v_baris := v_baris || jsonb_build_object('id', v_id, 'nama', v_nama, 'harga', v_harga, 'ukuran', v_ukuran, 'jumlah', v_jumlah);
  END LOOP;

  -- Nomor unik "NT-" + 8 angka
  LOOP
    v_nomor := 'NT-' || lpad((floor(random() * 100000000))::bigint::text, 8, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM pesanan p WHERE p.nomor = v_nomor);
  END LOOP;

  v_bayar := CASE WHEN v_online THEN 'menunggu' ELSE 'manual' END;
  v_batas := CASE WHEN v_online THEN now() + interval '24 hours' ELSE NULL END;

  INSERT INTO pesanan (nomor, user_id, nama, alamat, hp, metode, status, total, status_bayar, batas_bayar, lat, lng)
  VALUES (v_nomor, p_user_id, p_nama, p_alamat, p_hp, p_metode, 'diproses', v_total, v_bayar, v_batas, p_lat, p_lng)
  RETURNING id INTO v_pid;

  INSERT INTO pesanan_item (pesanan_id, produk_id, nama, harga, ukuran, jumlah)  -- kolom "harga" = harga satuan (lihat 04)
  SELECT v_pid, b->>'id', b->>'nama', (b->>'harga')::bigint, b->>'ukuran', (b->>'jumlah')::int
  FROM jsonb_array_elements(v_baris) b;

  INSERT INTO pesanan_riwayat (pesanan_id, status) VALUES (v_pid, 'diproses');

  RETURN QUERY SELECT v_pid, v_nomor, v_total, v_bayar, v_batas;
END $$;

-- 6b. Batalkan pesanan + kembalikan stok. Hanya dari diproses / dikirim.
--     p_status_bayar (opsional) = 'gagal' / 'kedaluwarsa' dicatat sekalian.
CREATE OR REPLACE FUNCTION batalkan_pesanan(p_nomor TEXT, p_status_bayar TEXT DEFAULT NULL)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE v_id BIGINT; v_status TEXT;
BEGIN
  SELECT id, status INTO v_id, v_status FROM pesanan WHERE nomor = p_nomor FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF v_status NOT IN ('diproses','dikirim') THEN
    IF p_status_bayar IS NOT NULL THEN
      UPDATE pesanan SET status_bayar = p_status_bayar, updated_at = now() WHERE id = v_id;
    END IF;
    RETURN FALSE;
  END IF;

  UPDATE produk_ukuran u SET stok = u.stok + i.jumlah
  FROM pesanan_item i
  WHERE i.pesanan_id = v_id AND i.produk_id IS NOT NULL
    AND u.produk_id = i.produk_id AND u.ukuran = i.ukuran;

  UPDATE pesanan
     SET status = 'batal', updated_at = now(),
         status_bayar = COALESCE(p_status_bayar, status_bayar)
   WHERE id = v_id;
  INSERT INTO pesanan_riwayat (pesanan_id, status) VALUES (v_id, 'batal');
  RETURN TRUE;
END $$;

-- 6c. Ubah status maju (diproses -> dikirim -> selesai). Menolak "dikirim" bila belum dibayar.
CREATE OR REPLACE FUNCTION majukan_status_pesanan(p_nomor TEXT, p_status TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE v_id BIGINT; v_status TEXT; v_bayar TEXT;
BEGIN
  SELECT id, status, status_bayar INTO v_id, v_status, v_bayar FROM pesanan WHERE nomor = p_nomor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PESANAN_TIDAK_ADA'; END IF;
  IF NOT ((v_status = 'diproses' AND p_status = 'dikirim') OR (v_status = 'dikirim' AND p_status = 'selesai')) THEN
    RAISE EXCEPTION 'STATUS_TIDAK_SAH:% %', v_status, p_status;
  END IF;
  IF p_status = 'dikirim' AND v_bayar = 'menunggu' THEN RAISE EXCEPTION 'BELUM_DIBAYAR'; END IF;
  UPDATE pesanan SET status = p_status, updated_at = now() WHERE id = v_id;
  INSERT INTO pesanan_riwayat (pesanan_id, status) VALUES (v_id, p_status);
END $$;

-- ---------- 7. Keamanan: kunci semua tabel baru (backend pakai service role) ----------
ALTER TABLE pesanan_riwayat ENABLE ROW LEVEL SECURITY;
ALTER TABLE ulasan          ENABLE ROW LEVEL SECURITY;
ALTER TABLE pesan_kontak    ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorit         ENABLE ROW LEVEL SECURITY;
ALTER TABLE pengaturan      ENABLE ROW LEVEL SECURITY;
-- Fungsi hanya boleh dipanggil backend, bukan lewat API publik Supabase
REVOKE ALL ON FUNCTION buat_pesanan(BIGINT,TEXT,TEXT,TEXT,TEXT,JSONB,DOUBLE PRECISION,DOUBLE PRECISION) FROM PUBLIC;
REVOKE ALL ON FUNCTION batalkan_pesanan(TEXT,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION majukan_status_pesanan(TEXT,TEXT) FROM PUBLIC;
