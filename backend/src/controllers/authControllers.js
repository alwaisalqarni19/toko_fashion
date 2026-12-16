const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const supabase = require('../config/supabase');

// Mesin pemeriksa token resmi Google (memakai GOOGLE_CLIENT_ID dari .env)
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Mesin pengirim email OTP lewat Gmail (memakai GMAIL_USER & GMAIL_APP_PASSWORD dari .env)
// Port 587 (STARTTLS) dipakai karena port 465 sering diputus (ECONNRESET) oleh antivirus / jaringan kampus.
// Bila perlu kembali ke 465, isi SMTP_PORT=465 di .env.
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587;
const pengirimEmail = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    requireTLS: SMTP_PORT !== 465,
    connectionTimeout: 15000,
    socketTimeout: 20000,
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
    }
});

// Pengaturan OTP (disamakan dengan aturan di Frontend AISANCE)
const BERLAKU_OTP_MENIT = 5;
const JEDA_KIRIM_ULANG_DETIK = 60;
const BATAS_SALAH_OTP = 5;
const BERLAKU_TOKEN_RESET_MENIT = 10;

// Fungsi bantu membuat kartu akses (Token JWT) yang berlaku 7 hari
function buatToken(user) {
    const isiKartu = {
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role
    };
    const token = jwt.sign(isiKartu, process.env.JWT_SECRET, { expiresIn: '7d' });
    return token;
}

// Fungsi bantu mengacak teks pendek (kode OTP / token reset) dengan SHA-256
function hashSha256(teks) {
    return crypto.createHash('sha256').update(teks).digest('hex');
}

// Fungsi bantu membuat kode OTP 6 angka acak yang aman (contoh: "048291")
function buatKodeOtp() {
    const angka = crypto.randomInt(0, 1000000);
    return String(angka).padStart(6, '0');
}

// ==========================================================
// 1. DAFTAR AKUN BARU (POST /api/auth/daftar)
// ==========================================================
async function daftar(req, res) {
    try {
        const nama = req.body.nama;
        const email = req.body.email;

        let password = req.body.sandi;
        if (!password) {
            password = req.body.password;
        }

        if (!nama) {
            return res.status(422).json({ success: false, pesan: 'Nama wajib diisi.' });
        }
        if (!email) {
            return res.status(422).json({ success: false, pesan: 'Email wajib diisi.' });
        }
        if (!password) {
            return res.status(422).json({ success: false, pesan: 'Kata sandi wajib diisi.' });
        }

        const namaBersih = nama.trim();
        const emailBersih = email.trim().toLowerCase();

        if (namaBersih.length < 2) {
            return res.status(422).json({ success: false, pesan: 'Nama minimal 2 huruf.' });
        }
        if (password.length < 8) {
            return res.status(422).json({ success: false, pesan: 'Kata sandi minimal 8 karakter.' });
        }

        const hasilCekEmail = await supabase
            .from('users')
            .select('id')
            .eq('email', emailBersih)
            .maybeSingle();

        if (hasilCekEmail.data) {
            return res.status(409).json({
                success: false,
                pesan: 'Email ini sudah terdaftar. Coba masuk saja.'
            });
        }

        const passwordAcak = await bcrypt.hash(password, 10);

        const hasilSimpan = await supabase
            .from('users')
            .insert([{
                nama: namaBersih,
                email: emailBersih,
                password: passwordAcak,
                role: 'pembeli'
            }])
            .select('id, nama, email, role, created_at')
            .single();

        if (hasilSimpan.error) {
            throw hasilSimpan.error;
        }

        const userBaru = hasilSimpan.data;
        const token = buatToken(userBaru);

        res.status(201).json({
            success: true,
            pesan: 'Pendaftaran berhasil!',
            token: token,
            pengguna: userBaru
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            pesan: 'Gagal mendaftar akun.',
            error: err.message
        });
    }
}

// ==========================================================
// 2. MASUK / LOGIN BIASA (POST /api/auth/masuk)
// ==========================================================
async function masuk(req, res) {
    try {
        const email = req.body.email;

        let password = req.body.sandi;
        if (!password) {
            password = req.body.password;
        }

        if (!email || !password) {
            return res.status(422).json({
                success: false,
                pesan: 'Email dan kata sandi wajib diisi.'
            });
        }

        const emailBersih = email.trim().toLowerCase();

        const hasilCari = await supabase
            .from('users')
            .select('*')
            .eq('email', emailBersih)
            .maybeSingle();

        const user = hasilCari.data;

        if (!user) {
            return res.status(401).json({
                success: false,
                pesan: 'Email atau kata sandi salah.'
            });
        }

        // Pengaman: kalau akun ini dibuat lewat Google dan belum punya kata sandi manual
        if (!user.password) {
            return res.status(401).json({
                success: false,
                pesan: 'Akun ini terdaftar lewat Google. Silakan masuk dengan Google.'
            });
        }

        const passwordCocok = await bcrypt.compare(password, user.password);

        if (passwordCocok === false) {
            return res.status(401).json({
                success: false,
                pesan: 'Email atau kata sandi salah.'
            });
        }

        const dataPengguna = {
            id: user.id,
            nama: user.nama,
            email: user.email,
            role: user.role
        };

        const token = buatToken(dataPengguna);

        res.json({
            success: true,
            pesan: 'Berhasil masuk!',
            token: token,
            pengguna: dataPengguna
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            pesan: 'Gagal masuk akun.',
            error: err.message
        });
    }
}

// ==========================================================
// 3. CEK PROFIL SENDIRI (GET /api/auth/saya) — Dijaga Satpam cekLogin
// ==========================================================
async function cekSaya(req, res) {
    try {
        const idUser = req.user.id;

        const hasilUser = await supabase
            .from('users')
            .select('id, nama, email, role, created_at')
            .eq('id', idUser)
            .single();

        if (hasilUser.error) {
            return res.status(404).json({
                success: false,
                pesan: 'Akun tidak ditemukan.'
            });
        }

        res.json({
            success: true,
            pengguna: hasilUser.data
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            pesan: 'Gagal memeriksa sesi.',
            error: err.message
        });
    }
}

// ==========================================================
// 4. MASUK / DAFTAR DENGAN GOOGLE (POST /api/auth/google)
// ==========================================================
async function masukGoogle(req, res) {
    try {
        const credential = req.body.credential;

        if (!credential) {
            return res.status(400).json({
                success: false,
                pesan: 'Token Google tidak ditemukan.'
            });
        }

        // 1. Verifikasi token langsung ke Google menggunakan GOOGLE_CLIENT_ID
        const tiket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = tiket.getPayload();

        if (!payload || !payload.email || !payload.email_verified) {
            return res.status(401).json({
                success: false,
                pesan: 'Email Google tidak valid atau belum terverifikasi.'
            });
        }

        const googleId = payload.sub;
        const emailBersih = payload.email.trim().toLowerCase();

        // Pastikan nama minimal 2 huruf (sesuai aturan CHECK di tabel users Supabase)
        let namaGoogle = (payload.name || '').trim();
        if (namaGoogle.length < 2) {
            namaGoogle = emailBersih.split('@')[0];
            if (namaGoogle.length < 2) {
                namaGoogle = 'Pengguna';
            }
        }

        // 2. Cari dulu di database berdasarkan google_id
        const cariGoogle = await supabase
            .from('users')
            .select('id, nama, email, role, google_id')
            .eq('google_id', googleId)
            .maybeSingle();

        if (cariGoogle.error) {
            throw cariGoogle.error;
        }

        let user = cariGoogle.data;

        // 3. Jika belum ketemu lewat google_id, cari berdasarkan email
        if (!user) {
            const cariEmail = await supabase
                .from('users')
                .select('id, nama, email, role, google_id')
                .eq('email', emailBersih)
                .maybeSingle();

            if (cariEmail.error) {
                throw cariEmail.error;
            }

            user = cariEmail.data;

            if (user) {
                // Email sudah pernah terdaftar biasa -> tautkan dengan google_id
                const hasilTautkan = await supabase
                    .from('users')
                    .update({
                        google_id: googleId,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', user.id);

                if (hasilTautkan.error) {
                    throw hasilTautkan.error;
                }
            } else {
                // Akun benar-benar baru -> simpan ke tabel users tanpa password
                const hasilBuat = await supabase
                    .from('users')
                    .insert([{
                        nama: namaGoogle,
                        email: emailBersih,
                        google_id: googleId,
                        role: 'pembeli'
                    }])
                    .select('id, nama, email, role')
                    .single();

                if (hasilBuat.error) {
                    throw hasilBuat.error;
                }

                user = hasilBuat.data;
            }
        }

        // 4. Buat Token JWT aplikasi kita (sama seperti login biasa)
        const dataPengguna = {
            id: user.id,
            nama: user.nama,
            email: user.email,
            role: user.role
        };

        const token = buatToken(dataPengguna);

        res.json({
            success: true,
            pesan: 'Berhasil masuk dengan Google!',
            token: token,
            pengguna: dataPengguna
        });
    } catch (err) {
        console.error('Error masukGoogle:', err.message);
        res.status(401).json({
            success: false,
            pesan: 'Login Google gagal atau token tidak valid.',
            error: err.message
        });
    }
}

// ==========================================================
// 5. LUPA KATA SANDI - TAHAP 1: KIRIM OTP KE GMAIL (POST /api/auth/lupa-sandi)
// ==========================================================
async function kirimOtp(req, res) {
    try {
        const email = req.body.email;

        if (!email) {
            return res.status(422).json({
                success: false,
                pesan: 'Email wajib diisi.'
            });
        }

        const emailBersih = email.trim().toLowerCase();

        const hasilCari = await supabase
            .from('users')
            .select('id, nama, email, role, kode_reset_terakhir')
            .eq('email', emailBersih)
            .maybeSingle();

        if (hasilCari.error) {
            throw hasilCari.error;
        }

        const user = hasilCari.data;

        // Demi keamanan: jika email tidak terdaftar atau akun admin,
        // tetap balas sukses yang sama tanpa mengirim email (jangan membocorkan daftar email)
        if (!user || user.role === 'admin') {
            return res.json({
                success: true,
                pesan: 'Jika email terdaftar, kode OTP 6 digit telah dikirim.'
            });
        }

        // Cek jeda kirim ulang (60 detik)
        if (user.kode_reset_terakhir) {
            const waktuTerakhir = new Date(user.kode_reset_terakhir).getTime();
            const jedaMs = JEDA_KIRIM_ULANG_DETIK * 1000;
            const sisaMs = (waktuTerakhir + jedaMs) - Date.now();

            if (sisaMs > 0) {
                const sisaDetik = Math.ceil(sisaMs / 1000);
                return res.status(429).json({
                    success: false,
                    pesan: `Tunggu ${sisaDetik} detik sebelum minta kode lagi.`,
                    sisaDetik: sisaDetik
                });
            }
        }

        // Buat kode OTP 6 digit acak dan simpan hash-nya ke Supabase (berlaku 5 menit)
        const kodeAsli = buatKodeOtp();
        const kodeHash = hashSha256(kodeAsli);
        const sekarang = new Date();
        const waktuExpired = new Date(sekarang.getTime() + BERLAKU_OTP_MENIT * 60 * 1000);

        const hasilSimpan = await supabase
            .from('users')
            .update({
                kode_reset: kodeHash,
                kode_reset_expired: waktuExpired.toISOString(),
                kode_reset_percobaan: 0,
                kode_reset_terakhir: sekarang.toISOString(),
                token_reset: null,
                token_reset_expired: null
            })
            .eq('id', user.id);

        if (hasilSimpan.error) {
            throw hasilSimpan.error;
        }

        // Kirim kode OTP asli ke inbox email user memakai nodemailer
        await pengirimEmail.sendMail({
            from: `"AISANCE Store" <${process.env.GMAIL_USER}>`,
            to: user.email,
            subject: 'Kode OTP Atur Ulang Kata Sandi - AISANCE',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5ddd3; border-radius: 12px;">
                    <h2 style="color: #474329; margin-top: 0;">Atur Ulang Kata Sandi</h2>
                    <p>Halo <strong>${user.nama}</strong>,</p>
                    <p>Masukkan kode OTP 6 digit di bawah ini untuk mengatur ulang kata sandimu di AISANCE:</p>
                    <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; padding: 16px; background: #F0E5DB; color: #474329; border-radius: 10px; margin: 20px 0;">
                        ${kodeAsli}
                    </div>
                    <p style="font-size: 13px; color: #666;">Kode ini hanya berlaku selama <strong>${BERLAKU_OTP_MENIT} menit</strong> dan bersifat rahasia. Abaikan email ini jika kamu tidak merasa memintanya.</p>
                </div>
            `
        });

        res.json({
            success: true,
            pesan: 'Jika email terdaftar, kode OTP 6 digit telah dikirim.'
        });
    } catch (err) {
        console.error('Error kirimOtp:', err.message);
        res.status(500).json({
            success: false,
            pesan: 'Gagal mengirim kode OTP. Coba lagi beberapa saat.',
            error: err.message
        });
    }
}

// ==========================================================
// 6. LUPA KATA SANDI - TAHAP 2: VERIFIKASI OTP (POST /api/auth/verifikasi-otp)
// ==========================================================
async function verifikasiOtp(req, res) {
    try {
        const email = req.body.email;
        const kodeMentah = req.body.kode;

        if (!email || !kodeMentah) {
            return res.status(422).json({
                success: false,
                pesan: 'Email dan kode OTP wajib diisi.'
            });
        }

        const emailBersih = email.trim().toLowerCase();
        const kodeBersih = String(kodeMentah).replace(/\D/g, '');

        const hasilCari = await supabase
            .from('users')
            .select('id, email, role, kode_reset, kode_reset_expired, kode_reset_percobaan')
            .eq('email', emailBersih)
            .maybeSingle();

        if (hasilCari.error) {
            throw hasilCari.error;
        }

        const user = hasilCari.data;

        if (!user || user.role === 'admin' || !user.kode_reset || !user.kode_reset_expired) {
            return res.status(400).json({
                success: false,
                pesan: 'Minta kode dulu, ya.',
                hangus: true
            });
        }

        // Cek apakah kode sudah kedaluwarsa (> 5 menit)
        if (Date.now() > new Date(user.kode_reset_expired).getTime()) {
            return res.status(400).json({
                success: false,
                pesan: 'Kodenya sudah kedaluwarsa. Kirim ulang untuk dapat kode baru.',
                hangus: true
            });
        }

        // Cek apakah sudah mencapai batas salah (5x)
        if (user.kode_reset_percobaan >= BATAS_SALAH_OTP) {
            return res.status(400).json({
                success: false,
                pesan: 'Terlalu banyak salah. Kirim ulang untuk dapat kode baru.',
                hangus: true
            });
        }

        // Cocokkan hash kode ketikan user dengan hash di database
        const cocok = hashSha256(kodeBersih) === user.kode_reset;

        if (!cocok) {
            const percobaanBaru = (user.kode_reset_percobaan || 0) + 1;
            await supabase
                .from('users')
                .update({ kode_reset_percobaan: percobaanBaru })
                .eq('id', user.id);

            const sisa = BATAS_SALAH_OTP - percobaanBaru;
            if (sisa > 0) {
                return res.status(400).json({
                    success: false,
                    pesan: `Kodenya belum cocok. Sisa ${sisa} percobaan.`
                });
            }

            return res.status(400).json({
                success: false,
                pesan: 'Terlalu banyak salah. Kirim ulang untuk dapat kode baru.',
                hangus: true
            });
        }

        // OTP cocok! Hapus kode OTP (sekali pakai) lalu buat tokenReset berlaku 10 menit
        const tokenReset = crypto.randomBytes(24).toString('hex');
        const tokenHash = hashSha256(tokenReset);
        const tokenExpired = new Date(Date.now() + BERLAKU_TOKEN_RESET_MENIT * 60 * 1000);

        const hasilUpdate = await supabase
            .from('users')
            .update({
                kode_reset: null,
                kode_reset_expired: null,
                kode_reset_percobaan: 0,
                token_reset: tokenHash,
                token_reset_expired: tokenExpired.toISOString()
            })
            .eq('id', user.id);

        if (hasilUpdate.error) {
            throw hasilUpdate.error;
        }

        res.json({
            success: true,
            pesan: 'Kode OTP cocok!',
            tokenReset: tokenReset
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            pesan: 'Gagal memverifikasi kode OTP.',
            error: err.message
        });
    }
}

// ==========================================================
// 7. LUPA KATA SANDI - TAHAP 3: SIMPAN SANDI BARU (POST /api/auth/atur-ulang-sandi)
// ==========================================================
async function aturUlangSandi(req, res) {
    try {
        const email = req.body.email;
        const tokenReset = req.body.tokenReset;
        let sandiBaru = req.body.sandiBaru;
        if (!sandiBaru) {
            sandiBaru = req.body.passwordBaru;
        }

        if (!email || !tokenReset || !sandiBaru) {
            return res.status(422).json({
                success: false,
                pesan: 'Email, token reset, dan kata sandi baru wajib diisi.'
            });
        }

        if (sandiBaru.length < 8 || !/[a-zA-Z]/.test(sandiBaru) || !/\d/.test(sandiBaru)) {
            return res.status(422).json({
                success: false,
                pesan: 'Kata sandi baru minimal 8 karakter, campuran huruf dan angka.'
            });
        }

        const emailBersih = email.trim().toLowerCase();

        const hasilCari = await supabase
            .from('users')
            .select('id, email, role, token_reset, token_reset_expired')
            .eq('email', emailBersih)
            .maybeSingle();

        if (hasilCari.error) {
            throw hasilCari.error;
        }

        const user = hasilCari.data;
        const pesanHabis = 'Sesi atur ulang sudah habis. Ulangi dari awal, ya.';

        if (!user || user.role === 'admin' || !user.token_reset || !user.token_reset_expired) {
            return res.status(400).json({ success: false, pesan: pesanHabis });
        }

        if (Date.now() > new Date(user.token_reset_expired).getTime()) {
            return res.status(400).json({ success: false, pesan: pesanHabis });
        }

        if (hashSha256(tokenReset) !== user.token_reset) {
            return res.status(400).json({ success: false, pesan: pesanHabis });
        }

        // Hash kata sandi baru pakai bcrypt lalu hapus token reset (sekali pakai)
        const passwordAcak = await bcrypt.hash(sandiBaru, 10);

        const hasilSimpan = await supabase
            .from('users')
            .update({
                password: passwordAcak,
                token_reset: null,
                token_reset_expired: null,
                kode_reset: null,
                kode_reset_expired: null,
                kode_reset_percobaan: 0,
                updated_at: new Date().toISOString()
            })
            .eq('id', user.id);

        if (hasilSimpan.error) {
            throw hasilSimpan.error;
        }

        res.json({
            success: true,
            pesan: 'Kata sandi berhasil diperbarui!'
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            pesan: 'Gagal menyimpan kata sandi baru.',
            error: err.message
        });
    }
}

module.exports = {
    daftar,
    masuk,
    cekSaya,
    masukGoogle,
    kirimOtp,
    verifikasiOtp,
    aturUlangSandi
};