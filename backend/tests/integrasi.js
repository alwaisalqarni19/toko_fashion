/*
  Uji integrasi AISANCE: memakai server yang SEDANG JALAN + database Supabase sungguhan.

  Cara pakai (server sudah `npm run dev` di terminal lain):
    BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_SANDI=... npm run test:integrasi
  - BASE_URL    bawaan http://localhost:3000
  - ADMIN_EMAIL / ADMIN_SANDI  akun admin asli. Kalau kosong, dibuat akun admin SEMENTARA "uji-admin-..."
                langsung di database (dihapus lagi di akhir).
  - Kunci Supabase dibaca dari backend/.env (hanya untuk menyiapkan admin sementara & MEMBERSIHKAN data uji).

  Semua data uji berawalan "uji-": akun, produk, pesan kontak, ulasan. Produk uji dibuat sendiri,
  jadi stok produk asli tidak tersentuh. Data uji DIHAPUS di akhir, juga saat ada langkah yang gagal.
  Look & pengaturan hanya disimpan ulang dengan nilai yang sama (tidak ada perubahan data).
  Tidak ada token, kata sandi, atau kunci yang dicetak.
*/
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const bcrypt = require('bcryptjs');
const supabase = require('../src/config/supabase');

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const CAP = Date.now().toString(36);
const EMAIL_UJI = `uji-${CAP}@contoh.test`;
const SANDI_UJI = `Uji${CAP}x123`;
const NAMA_PRODUK = `uji-produk-${CAP}`;

const hasil = [];      // baris tabel laporan
let gagal = 0;

async function panggil(method, url, { token, body } = {}) {
    const r = await fetch(BASE + url, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await r.json().catch(() => ({}));
    return { status: r.status, json };
}

// Satu langkah uji: status HTTP harus salah satu dari `harap`, lalu cek isi (kembalikan string = alasan gagal)
async function uji(langkah, method, url, opsi, harap, cek) {
    const daftarHarap = Array.isArray(harap) ? harap : [harap];
    let r, alasan = '';
    // Data dari langkah sebelumnya tidak ada (mis. nomor pesanan) -> lewati, jangan sampai lulus palsu
    if (/\/undefined(\/|$)/.test(url) || (opsi && opsi.butuh && opsi.butuh.some((v) => v === undefined || v === null))) {
        gagal++;
        hasil.push({ langkah, endpoint: `${method} ${url.replace(/\?.*$/, '')}`, status: '-', lulus: false, alasan: 'DILEWATI: langkah sebelumnya gagal' });
        console.log(`DILEWATI      ${method.padEnd(6)} ${url}  — ${langkah}`);
        return {};
    }
    try {
        r = await panggil(method, url, opsi);
        if (!daftarHarap.includes(r.status)) alasan = `harap ${daftarHarap.join('/')}; pesan: ${r.json.pesan || ''}${r.json.error ? ' | ' + r.json.error : ''}`;
        else if (typeof r.json.success !== 'boolean') alasan = 'balasan tanpa "success"';
        else if (cek) { const c = await cek(r.json); if (typeof c === 'string') alasan = c; }
    } catch (e) {
        alasan = 'galat: ' + e.message;
        r = r || { status: '-', json: {} };
    }
    const lulus = !alasan;
    if (!lulus) gagal++;
    hasil.push({ langkah, endpoint: `${method} ${url.replace(/\?.*$/, '')}`, status: r.status, lulus, alasan });
    console.log(`${lulus ? 'LULUS' : 'GAGAL'}  ${String(r.status).padEnd(3)} ${method.padEnd(6)} ${url}  — ${langkah}${alasan ? '  [' + alasan + ']' : ''}`);
    return r.json;
}

const harus = (kondisi, alasan) => (kondisi ? true : alasan);

async function stokProduk(id) {
    const { json } = await panggil('GET', `/api/produk/${id}`);
    const peta = {};
    (json.data?.ukuran || []).forEach((u) => { peta[u.ukuran] = u.stok; });
    return peta;
}

// ---------- Admin: akun asli dari env, atau akun sementara ----------
let adminSementara = null;
async function siapkanAdmin() {
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_SANDI) {
        return { email: process.env.ADMIN_EMAIL, sandi: process.env.ADMIN_SANDI, sumber: 'ADMIN_EMAIL dari env' };
    }
    const email = `uji-admin-${CAP}@contoh.test`;
    const sandi = `UjiAdmin${CAP}9`;
    const { error } = await supabase.from('users').insert([{ nama: 'uji-Admin', email, password: await bcrypt.hash(sandi, 10), role: 'admin' }]);
    if (error) throw new Error('Gagal membuat admin sementara: ' + error.message);
    adminSementara = email;
    return { email, sandi, sumber: 'admin sementara uji-admin-* (ADMIN_EMAIL/ADMIN_SANDI kosong)' };
}

// ---------- Pembersihan: hapus SEMUA data berawalan uji- ----------
async function bersihkan() {
    const catatan = [];
    const hapus = async (tabel, q) => {
        const { data, error } = await q.select();
        if (error) catatan.push(`${tabel}: GAGAL (${error.message})`);
        else catatan.push(`${tabel}: ${data.length}`);
    };
    const { data: akun } = await supabase.from('users').select('id').ilike('email', 'uji-%@contoh.test');
    const idAkun = (akun || []).map((u) => u.id);
    const { data: produk } = await supabase.from('produk').select('id').ilike('nama', 'uji-produk-%');
    const idProduk = (produk || []).map((p) => p.id);

    // Pesanan milik akun uji ATAU berisi produk uji
    let idPesanan = [];
    if (idAkun.length) {
        const { data } = await supabase.from('pesanan').select('id').in('user_id', idAkun);
        idPesanan.push(...(data || []).map((p) => p.id));
    }
    if (idProduk.length) {
        const { data } = await supabase.from('pesanan_item').select('pesanan_id').in('produk_id', idProduk);
        idPesanan.push(...(data || []).map((p) => p.pesanan_id));
    }
    idPesanan = [...new Set(idPesanan)];

    if (idPesanan.length) {
        await hapus('ulasan', supabase.from('ulasan').delete().in('pesanan_id', idPesanan));
        await hapus('pesanan_riwayat', supabase.from('pesanan_riwayat').delete().in('pesanan_id', idPesanan));
        await hapus('pesanan_item', supabase.from('pesanan_item').delete().in('pesanan_id', idPesanan));
        await hapus('pesanan', supabase.from('pesanan').delete().in('id', idPesanan));
    }
    if (idAkun.length) {
        await hapus('ulasan (akun)', supabase.from('ulasan').delete().in('user_id', idAkun));
        await hapus('favorit', supabase.from('favorit').delete().in('user_id', idAkun));
    }
    if (idProduk.length) {
        await hapus('favorit (produk)', supabase.from('favorit').delete().in('produk_id', idProduk));
        await hapus('look_produk', supabase.from('look_produk').delete().in('produk_id', idProduk));
        await hapus('produk_ukuran', supabase.from('produk_ukuran').delete().in('produk_id', idProduk));
        await hapus('produk', supabase.from('produk').delete().in('id', idProduk));
    }
    await hapus('pesan_kontak', supabase.from('pesan_kontak').delete().ilike('nama', 'uji-%'));
    if (idAkun.length) await hapus('users', supabase.from('users').delete().in('id', idAkun));

    // Pastikan benar-benar bersih
    const sisa = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }).ilike('email', 'uji-%@contoh.test'),
        supabase.from('produk').select('id', { count: 'exact', head: true }).ilike('nama', 'uji-produk-%'),
        supabase.from('pesan_kontak').select('id', { count: 'exact', head: true }).ilike('nama', 'uji-%'),
    ]);
    const totalSisa = sisa.reduce((n, r) => n + (r.count || 0), 0);
    return { catatan, totalSisa };
}

async function jalankan() {
    console.log(`Uji integrasi ke ${BASE}\n`);
    const cekServer = await fetch(BASE + '/').catch(() => null);
    if (!cekServer) throw new Error(`Server tidak bisa dihubungi di ${BASE}. Jalankan "npm run dev" dulu.`);

    // ===== 1. Akun =====
    const admin = await siapkanAdmin();
    console.log('Admin: ' + admin.sumber + '\n');
    const adm = await uji('admin masuk', 'POST', '/api/auth/masuk', { body: { email: admin.email, sandi: admin.sandi } }, 200,
        (j) => harus(j.token && j.pengguna?.role === 'admin', 'token admin / role admin tidak ada'));
    const tokAdmin = adm.token;
    if (!tokAdmin) throw new Error('Tidak bisa masuk sebagai admin; langkah lain dihentikan.');

    await uji('daftar akun uji', 'POST', '/api/auth/daftar', { body: { nama: 'uji-Pembeli', email: EMAIL_UJI, sandi: SANDI_UJI } }, 201,
        (j) => harus(j.token && j.pengguna?.email === EMAIL_UJI, 'token/pengguna tidak ada'));
    await uji('daftar email sama ditolak', 'POST', '/api/auth/daftar', { body: { nama: 'uji-Pembeli', email: EMAIL_UJI, sandi: SANDI_UJI } }, 409);
    await uji('masuk sandi salah', 'POST', '/api/auth/masuk', { body: { email: EMAIL_UJI, sandi: 'salah-sekali-123' } }, 401);
    const masuk = await uji('masuk akun uji', 'POST', '/api/auth/masuk', { body: { email: EMAIL_UJI, sandi: SANDI_UJI } }, 200,
        (j) => harus(j.token && j.pengguna?.role === 'pembeli', 'token/role pembeli tidak ada'));
    const tok = masuk.token;
    if (!tok) throw new Error('Tidak bisa masuk dengan akun uji; langkah lain dihentikan.');
    await uji('profil sendiri', 'GET', '/api/auth/saya', { token: tok }, 200, (j) => harus(j.pengguna?.email === EMAIL_UJI, 'email tidak cocok'));

    // ===== 2. Produk uji (stok tersendiri) =====
    const prod = await uji('admin tambah produk uji', 'POST', '/api/admin/produk', {
        token: tokAdmin,
        body: { nama: NAMA_PRODUK, kategori: 'wanita', rak: 'wanita', jenis: 'Atasan', harga: 100000, deskripsi: 'uji- produk integrasi', aktif: true,
            ukuran: [{ ukuran: 'M', stok: 5 }, { ukuran: 'L', stok: 2 }] },
    }, 201, (j) => harus(j.data?.id, 'id produk tidak ada'));
    const idP = prod.data?.id;
    if (!idP) throw new Error('Produk uji tidak terbuat; langkah lain dihentikan.');
    await uji('produk uji muncul di katalog', 'GET', '/api/produk', {}, 200, (j) => harus(j.data.some((p) => p.id === idP), 'produk uji tidak ada di /api/produk'));
    await uji('detail produk uji', 'GET', `/api/produk/${idP}`, {}, 200,
        (j) => harus(j.data.ukuran.map((u) => u.ukuran).join() === 'M,L' && j.data.ukuran[0].stok === 5, 'ukuran/stok awal salah'));
    await uji('admin daftar produk', 'GET', '/api/admin/produk', { token: tokAdmin }, 200,
        (j) => harus(j.data.find((p) => p.id === idP)?.totalStok === 7, 'totalStok produk uji bukan 7'));

    // ===== 3. Pesanan COD: stok berkurang =====
    const pembeli = { nama: 'uji-Pembeli', alamat: 'Jl. Uji Integrasi No. 1', hp: '081234567890' };
    const cod = await uji('buat pesanan COD (M x2)', 'POST', '/api/pesanan', {
        token: tok, body: { ...pembeli, metode: 'Bayar di tempat (COD)', items: [{ id: idP, ukuran: 'M', jumlah: 2 }] },
    }, 201, (j) => harus(j.data?.nomor && j.data.total === 200000 && j.data.items?.[0]?.harga === 100000 && j.data.status_bayar === 'manual'
        && j.data.email === EMAIL_UJI && j.data.riwayat?.length === 1, 'bentuk pesanan salah (nomor/total/items/email/riwayat)'));
    const nomorCod = cod.data?.nomor;
    let s = await stokProduk(idP);
    hasil.push({ langkah: 'stok M berkurang 5 -> 3', endpoint: `GET /api/produk/${idP}`, status: 200, lulus: s.M === 3, alasan: s.M === 3 ? '' : `stok M = ${s.M}` });
    if (s.M !== 3) gagal++;
    console.log(`${s.M === 3 ? 'LULUS' : 'GAGAL'}  cek stok M = ${s.M} (harap 3)`);

    // ===== 4. Stok kurang: 409 + stok tidak berubah =====
    await uji('pesanan stok kurang (M x10) ditolak', 'POST', '/api/pesanan', {
        token: tok, body: { ...pembeli, metode: 'Bayar di tempat (COD)', items: [{ id: idP, ukuran: 'M', jumlah: 10 }] },
    }, 409);
    await uji('pesanan campuran, satu stok kurang -> ditolak utuh', 'POST', '/api/pesanan', {
        token: tok, body: { ...pembeli, metode: 'Bayar di tempat (COD)', items: [{ id: idP, ukuran: 'L', jumlah: 1 }, { id: idP, ukuran: 'M', jumlah: 4 }] },
    }, 409);
    s = await stokProduk(idP);
    const tetap = s.M === 3 && s.L === 2;
    hasil.push({ langkah: 'stok tidak berubah setelah ditolak', endpoint: `GET /api/produk/${idP}`, status: 200, lulus: tetap, alasan: tetap ? '' : `M=${s.M} L=${s.L}` });
    if (!tetap) gagal++;
    console.log(`${tetap ? 'LULUS' : 'GAGAL'}  cek stok M=${s.M} L=${s.L} (harap 3 dan 2)`);

    await uji('pesanan saya', 'GET', '/api/pesanan/saya', { token: tok }, 200, (j) => harus(j.data.some((p) => p.nomor === nomorCod), 'pesanan COD tidak ada'));
    await uji('detail pesanan (pemilik)', 'GET', `/api/pesanan/${nomorCod}`, { token: tok }, 200,
        (j) => harus(j.data.items[0].id === idP && j.data.items[0].nama === NAMA_PRODUK, 'item pesanan salah'));
    await uji('boleh-ulas sebelum selesai = false', 'GET', `/api/produk/${idP}/boleh-ulas`, { token: tok }, 200, (j) => harus(j.boleh === false, 'boleh seharusnya false'));

    // ===== 5. Admin: diproses -> dikirim -> selesai =====
    await uji('admin daftar pesanan', 'GET', '/api/admin/pesanan', { token: tokAdmin }, 200,
        (j) => harus(j.data.some((p) => p.nomor === nomorCod && p.email === EMAIL_UJI), 'pesanan uji tidak ada / email kosong'));
    await uji('admin status selesai dari diproses ditolak', 'PUT', `/api/admin/pesanan/${nomorCod}/status`, { token: tokAdmin, body: { status: 'selesai' } }, 422);
    await uji('admin status -> dikirim', 'PUT', `/api/admin/pesanan/${nomorCod}/status`, { token: tokAdmin, body: { status: 'dikirim' } }, 200,
        (j) => harus(j.data?.status === 'dikirim', 'status bukan dikirim'));
    await uji('admin status -> selesai', 'PUT', `/api/admin/pesanan/${nomorCod}/status`, { token: tokAdmin, body: { status: 'selesai' } }, 200,
        (j) => harus(j.data?.status === 'selesai' && j.data.riwayat.map((r) => r.status).join() === 'diproses,dikirim,selesai', 'status/riwayat salah'));
    await uji('admin batalkan pesanan selesai ditolak', 'PUT', `/api/admin/pesanan/${nomorCod}/status`, { token: tokAdmin, body: { status: 'batal' } }, 422);

    // ===== 6. Ulasan =====
    await uji('boleh-ulas setelah selesai = true', 'GET', `/api/produk/${idP}/boleh-ulas`, { token: tok }, 200,
        (j) => harus(j.boleh === true && j.pesananId === nomorCod, 'boleh/pesananId salah'));
    await uji('ringkasan produk sebelum ulasan', 'GET', `/api/produk/${idP}/ulasan`, {}, 200, (j) => harus(j.ringkasan?.jumlah === 0, 'jumlah ulasan awal bukan 0'));
    const ul = await uji('kirim ulasan', 'POST', `/api/produk/${idP}/ulasan`, { token: tok, body: { bintang: 4, komentar: 'uji- ulasan integrasi' }, butuh: [nomorCod] }, 201,
        (j) => harus(j.data?.pesananId === nomorCod && j.data.namaPengguna === 'uji-Pembeli', 'embed pesanan/user di ulasan salah'));
    await uji('ulasan kedua untuk pesanan sama ditolak', 'POST', `/api/produk/${idP}/ulasan`, { token: tok, body: { bintang: 5, komentar: 'lagi' }, butuh: [nomorCod] }, 403);
    await uji('ringkasan semua berubah', 'GET', '/api/ulasan/ringkasan', {}, 200,
        (j) => harus(j.data?.[idP]?.jumlah === 1 && j.data[idP].rata === 4, 'ringkasan produk uji bukan {rata 4, jumlah 1}'));
    await uji('ulasan produk + ringkasan', 'GET', `/api/produk/${idP}/ulasan`, {}, 200,
        (j) => harus(j.ringkasan.jumlah === 1 && j.ringkasan.sebaran[3] === 1 && j.data[0]?.pesananId === nomorCod, 'ringkasan/daftar ulasan salah'));
    await uji('ubah ulasan (pemilik)', 'PUT', `/api/ulasan/${ul.data?.id}`, { token: tok, body: { bintang: 5, komentar: 'uji- diubah' } }, 200, (j) => harus(j.data?.bintang === 5, 'bintang tidak berubah'));
    await uji('rating tertinggi', 'GET', '/api/ulasan/tertinggi?batas=6', {}, 200, (j) => harus(Array.isArray(j.data), 'data bukan array'));
    await uji('admin daftar ulasan', 'GET', '/api/admin/ulasan', { token: tokAdmin }, 200, (j) => harus(j.data.some((u) => u.produkId === idP), 'ulasan uji tidak ada'));

    // ===== 7. Pesanan online: menunggu, tidak boleh dikirim, batal -> stok kembali =====
    await uji('pesanan online tanpa login ditolak', 'POST', '/api/pesanan', {
        body: { ...pembeli, metode: 'Pembayaran online', items: [{ id: idP, ukuran: 'L', jumlah: 1 }] },
    }, 403);
    const onl = await uji('buat pesanan online (L x2)', 'POST', '/api/pesanan', {
        token: tok, body: { ...pembeli, metode: 'Pembayaran online', items: [{ id: idP, ukuran: 'L', jumlah: 2 }] },
    }, 201, (j) => harus(j.data?.status_bayar === 'menunggu' && j.data.batas_bayar, 'status_bayar bukan menunggu / batas_bayar kosong'));
    const nomorOnl = onl.data?.nomor;
    s = await stokProduk(idP);
    console.log(`       cek stok L = ${s.L} setelah pesanan online (harap 0)`);
    await uji('status pembayaran', 'GET', `/api/pembayaran/${nomorOnl}`, { token: tok }, 200, (j) => harus(j.status_bayar === 'menunggu', 'status_bayar bukan menunggu'));
    await uji('buat token Snap (503 bila Midtrans belum diisi)', 'POST', '/api/pembayaran', { token: tok, body: { nomor: nomorOnl }, butuh: [nomorOnl] }, [200, 503]);
    await uji('admin kirim pesanan belum dibayar DITOLAK', 'PUT', `/api/admin/pesanan/${nomorOnl}/status`, { token: tokAdmin, body: { status: 'dikirim' } }, 422);
    await uji('admin batalkan pesanan online', 'PUT', `/api/admin/pesanan/${nomorOnl}/status`, { token: tokAdmin, body: { status: 'batal' } }, 200,
        (j) => harus(j.data?.status === 'batal', 'status bukan batal'));
    s = await stokProduk(idP);
    const kembali = s.L === 2;
    hasil.push({ langkah: 'stok L kembali 0 -> 2 setelah batal', endpoint: `GET /api/produk/${idP}`, status: 200, lulus: kembali, alasan: kembali ? '' : `stok L = ${s.L}` });
    if (!kembali) gagal++;
    console.log(`${kembali ? 'LULUS' : 'GAGAL'}  cek stok L = ${s.L} (harap 2)`);
    await uji('batal kedua kali ditolak (stok tidak dobel)', 'PUT', `/api/admin/pesanan/${nomorOnl}/status`, { token: tokAdmin, body: { status: 'batal' } }, 422);
    s = await stokProduk(idP);
    if (s.L !== 2) { gagal++; hasil.push({ langkah: 'stok L tetap 2 setelah batal kedua', endpoint: `GET /api/produk/${idP}`, status: 200, lulus: false, alasan: `stok L = ${s.L}` }); }

    // ===== 8. Kontak + notifikasi =====
    await uji('kirim pesan kontak', 'POST', '/api/kontak', { body: { nama: 'uji-Kontak', email: EMAIL_UJI, topik: 'Lainnya', pesan: 'uji- pesan dari uji integrasi otomatis' } }, 201);
    const kontak = await uji('admin daftar pesan kontak', 'GET', '/api/admin/pesan-kontak', { token: tokAdmin }, 200,
        (j) => harus(j.data.some((m) => m.nama === 'uji-Kontak' && m.dibaca === false), 'pesan uji tidak ada / sudah dibaca'));
    const idKontak = (kontak.data || []).find((m) => m.nama === 'uji-Kontak')?.id;
    await uji('notifikasi admin', 'GET', '/api/admin/notifikasi', { token: tokAdmin }, 200,
        (j) => harus(Number.isInteger(j.pesananBaru) && j.pesanBelumDibaca >= 1, 'angka notifikasi salah'));
    await uji('tandai pesan kontak dibaca', 'PUT', `/api/admin/pesan-kontak/${idKontak}`, { token: tokAdmin, body: { dibaca: true } }, 200, (j) => harus(j.data?.dibaca === true, 'dibaca bukan true'));
    await uji('hapus pesan kontak', 'DELETE', `/api/admin/pesan-kontak/${idKontak}`, { token: tokAdmin }, 200);

    // ===== 9. Favorit =====
    await uji('tambah favorit', 'POST', `/api/favorit/${idP}`, { token: tok }, 201, (j) => harus(j.data?.includes(idP), 'produk tidak ada di favorit'));
    await uji('favorit produk tidak ada', 'POST', '/api/favorit/uji-tidak-ada-xyz', { token: tok }, 404);
    await uji('ambil favorit', 'GET', '/api/favorit', { token: tok }, 200, (j) => harus(j.data?.length === 1 && j.data[0] === idP, 'isi favorit salah'));
    await uji('sinkron favorit (abaikan id palsu)', 'POST', '/api/favorit/sinkron', { token: tok, body: { ids: [idP, 'uji-tidak-ada-xyz'] } }, 200,
        (j) => harus(j.data?.length === 1, 'id palsu ikut tersimpan'));
    await uji('buang favorit', 'DELETE', `/api/favorit/${idP}`, { token: tok }, 200, (j) => harus(j.data?.length === 0, 'favorit belum terbuang'));

    // ===== 10. Look (disimpan ulang dengan isi yang SAMA) =====
    const look = await uji('look publik', 'GET', '/api/look', {}, 200,
        (j) => harus(Array.isArray(j.data) && j.data.every((l) => Array.isArray(l.produk)), 'bentuk look salah'));
    const l1 = (look.data || []).find((l) => l.produk.length > 0);
    if (l1) {
        await uji(`admin simpan look ${l1.jenis}/${l1.urutan} (isi sama)`, 'PUT', `/api/admin/look/${l1.jenis}/${l1.urutan}`, { token: tokAdmin, body: { produk: l1.produk } }, 200,
            (j) => harus(j.data?.produk.join() === l1.produk.join(), 'isi look berubah'));
    }
    await uji('admin look isian salah', 'PUT', '/api/admin/look/hero/1', { token: tokAdmin, body: { produk: [] } }, 422);

    // ===== 11. Pengaturan (disimpan ulang dengan nilai yang SAMA) =====
    await uji('pengaturan publik', 'GET', '/api/pengaturan', {}, 200, (j) => harus(j.data && 'lokasiToko' in j.data && !('ambangStok' in j.data), 'bentuk pengaturan publik salah'));
    const peng = await uji('pengaturan admin', 'GET', '/api/admin/pengaturan', { token: tokAdmin }, 200, (j) => harus(Number.isInteger(j.data?.ambangStok), 'ambangStok bukan angka'));
    await uji('admin simpan pengaturan (nilai sama)', 'PUT', '/api/admin/pengaturan', { token: tokAdmin, body: { ambangStok: peng.data?.ambangStok } }, 200,
        (j) => harus(j.data?.ambangStok === peng.data?.ambangStok, 'ambang berubah'));
    await uji('admin pengaturan lokasi salah', 'PUT', '/api/admin/pengaturan', { token: tokAdmin, body: { lokasiToko: { alamat: '', lat: 999, lng: 0 } } }, 422);

    // ===== 12. Lain-lain admin =====
    await uji('admin daftar pelanggan', 'GET', '/api/admin/pelanggan', { token: tokAdmin }, 200,
        (j) => harus(j.data.some((p) => p.email === EMAIL_UJI && p.jumlahPesanan === 2 && p.totalBelanja === 200000), 'pelanggan uji salah (jumlah/total)'));
    await uji('pembeli tidak boleh ke admin', 'GET', '/api/admin/pesanan', { token: tok }, 403);
    await uji('admin hapus produk yang pernah dipesan -> dinonaktifkan', 'DELETE', `/api/admin/produk/${idP}`, { token: tokAdmin }, 200, (j) => harus(j.dihapus === false, 'seharusnya dinonaktifkan'));
    await uji('produk nonaktif tidak tampil', 'GET', `/api/produk/${idP}`, {}, 404);
}

function cetakTabel() {
    const lebar = (k) => Math.min(60, Math.max(k.length, ...hasil.map((h) => String(h[k]).length)));
    const kol = ['endpoint', 'status', 'langkah'];
    const w = Object.fromEntries(kol.map((k) => [k, lebar(k)]));
    const baris = (h) => `| ${kol.map((k) => String(h[k]).slice(0, w[k]).padEnd(w[k])).join(' | ')} | ${h.lulus === 'hasil' ? 'hasil' : h.lulus ? 'LULUS' : 'GAGAL'} |`;
    console.log('\n' + baris({ endpoint: 'endpoint', status: 'status', langkah: 'langkah', lulus: 'hasil' }));
    console.log(`|${kol.map((k) => '-'.repeat(w[k] + 2)).join('|')}|-------|`);
    hasil.forEach((h) => console.log(baris(h)));
}

(async () => {
    let galatUtama = null;
    try { await jalankan(); } catch (e) { galatUtama = e; gagal++; }
    let bersih;
    try { bersih = await bersihkan(); } catch (e) { bersih = { catatan: ['GAGAL: ' + e.message], totalSisa: -1 }; }
    cetakTabel();
    if (galatUtama) console.log('\nDIHENTIKAN: ' + galatUtama.message);
    console.log(`\nPembersihan data uji -> ${bersih.catatan.join(', ')}`);
    console.log(bersih.totalSisa === 0 ? 'Database bersih dari data uji-.' : `PERINGATAN: masih ada ${bersih.totalSisa} baris uji- tersisa.`);
    const lulus = hasil.filter((h) => h.lulus).length;
    console.log(`\n${lulus}/${hasil.length} langkah lulus${gagal ? ` — ${gagal} GAGAL` : ' — SEMUA LULUS'}`);
    process.exit(gagal || bersih.totalSisa ? 1 : 0);
})();
