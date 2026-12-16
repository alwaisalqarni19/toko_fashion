require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Cek isian .env sebelum membuat klien. NILAI tidak pernah dicetak, hanya NAMA variabelnya.
const WAJIB = ['SUPABASE_URL', 'SUPABASE_KEY', 'JWT_SECRET'];
const kosong = WAJIB.filter((k) => !String(process.env[k] || '').trim());
if (kosong.length) {
    console.error(`[AISANCE] Isian .env belum lengkap: ${kosong.join(', ')}.`);
    console.error('[AISANCE] Salin .env.example ke .env lalu isi nilainya (lihat PANDUAN.md bagian 2). Server dihentikan.');
    process.exit(1);
}

// Backend butuh service_role / secret key: semua tabel dikunci RLS, anon key akan selalu mengembalikan data kosong / ditolak.
function jenisKunci(kunci) {
    if (kunci.startsWith('sb_publishable_')) return 'publishable';
    if (kunci.startsWith('sb_secret_')) return 'secret';
    try {
        const isi = JSON.parse(Buffer.from(kunci.split('.')[1] || '', 'base64url').toString('utf8'));
        return isi.role || 'tidak dikenal';
    } catch {
        return 'tidak dikenal';
    }
}
const jenis = jenisKunci(process.env.SUPABASE_KEY.trim());
if (jenis === 'anon' || jenis === 'publishable') {
    console.warn(`[AISANCE] PERINGATAN: SUPABASE_KEY adalah kunci ${jenis}. Pakai service_role/secret key (Supabase > Settings > API), kalau tidak, semua query diblok RLS.`);
}

const supabase = createClient(process.env.SUPABASE_URL.trim(), process.env.SUPABASE_KEY.trim());

module.exports = supabase;
