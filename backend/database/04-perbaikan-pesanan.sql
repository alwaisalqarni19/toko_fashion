-- =====================================================================
-- AISANCE — PERBAIKAN 04 (jalankan SETELAH 02-lanjutan.sql). Aman dijalankan berulang.
-- Ditemukan oleh tests/integrasi.js terhadap database asli:
--   1. Tabel pesanan_item di database memakai kolom "harga" (bukan "harga_satuan") dan punya kolom
--      "gambar" wajib. Fungsi buat_pesanan versi 02 menulis ke "harga_satuan" -> semua checkout gagal.
--   2. Kolom lama pesanan.riwayat (jsonb) WAJIB diisi tetapi tanpa nilai bawaan -> INSERT pesanan gagal.
--      Riwayat status sekarang disimpan di tabel pesanan_riwayat; kolom lama cukup diberi default '[]'.
-- Cara: Supabase > SQL Editor > tempel semua > Run.
-- =====================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'pesanan' AND column_name = 'riwayat') THEN
    ALTER TABLE pesanan ALTER COLUMN riwayat SET DEFAULT '[]'::jsonb;
  END IF;
END $$;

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
  v_gambar  TEXT;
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

    SELECT nama, harga, COALESCE(gambar, ''), aktif INTO v_nama, v_harga, v_gambar, v_aktif FROM produk WHERE id = v_id;
    IF NOT FOUND OR NOT v_aktif THEN RAISE EXCEPTION 'PRODUK_TIDAK_ADA:%', v_id; END IF;

    SELECT stok INTO v_stok FROM produk_ukuran WHERE produk_id = v_id AND ukuran = v_ukuran FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'UKURAN_TIDAK_ADA:% %', v_nama, v_ukuran; END IF;
    IF v_stok < v_jumlah THEN RAISE EXCEPTION 'STOK_KURANG:% %', v_nama, v_ukuran; END IF;

    UPDATE produk_ukuran SET stok = stok - v_jumlah WHERE produk_id = v_id AND ukuran = v_ukuran;
    v_total := v_total + v_harga * v_jumlah;
    v_baris := v_baris || jsonb_build_object('id', v_id, 'nama', v_nama, 'harga', v_harga, 'gambar', v_gambar,
                                             'ukuran', v_ukuran, 'jumlah', v_jumlah);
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

  -- Kolom harga = harga satuan saat dibeli; gambar = salinan foto saat dibeli
  INSERT INTO pesanan_item (pesanan_id, produk_id, nama, harga, gambar, ukuran, jumlah)
  SELECT v_pid, b->>'id', b->>'nama', (b->>'harga')::bigint, b->>'gambar', b->>'ukuran', (b->>'jumlah')::int
  FROM jsonb_array_elements(v_baris) b;

  INSERT INTO pesanan_riwayat (pesanan_id, status) VALUES (v_pid, 'diproses');

  RETURN QUERY SELECT v_pid, v_nomor, v_total, v_bayar, v_batas;
END $$;

-- Fungsi hanya untuk backend (service_role). Di Supabase, anon & authenticated punya GRANT sendiri,
-- jadi REVOKE FROM PUBLIC saja tidak cukup: tanpa baris kedua, pemegang anon key bisa memanggil
-- /rest/v1/rpc/batalkan_pesanan atau buat_pesanan langsung.
REVOKE ALL ON FUNCTION buat_pesanan(BIGINT,TEXT,TEXT,TEXT,TEXT,JSONB,DOUBLE PRECISION,DOUBLE PRECISION) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION batalkan_pesanan(TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION majukan_status_pesanan(TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION buat_pesanan(BIGINT,TEXT,TEXT,TEXT,TEXT,JSONB,DOUBLE PRECISION,DOUBLE PRECISION) TO service_role;
GRANT EXECUTE ON FUNCTION batalkan_pesanan(TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION majukan_status_pesanan(TEXT,TEXT) TO service_role;
