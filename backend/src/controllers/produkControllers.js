const supabase = require('../config/supabase');
const { kirimGalat } = require('../utils/bantu');

const URUTAN_UKURAN = ['S', 'M', 'L', 'XL', '40', '41', '42', '43', '44', '45', '46', 'Sempit', 'Sedang', 'Lebar', 'Satu ukuran'];

function rapikanProduk(produk) {
    // 1. Ambil daftar ukuran dari produk (kalau kosong, pakai array kosong)
    let daftarUkuran = produk.ukuran;
    if (!daftarUkuran) {
        daftarUkuran = [];
    }

    // 2. Urutkan daftar ukuran sesuai URUTAN_UKURAN (S, M, L, XL, 40...46)
    daftarUkuran.sort(function (a, b) {
        const posisiA = URUTAN_UKURAN.indexOf(a.ukuran);
        const posisiB = URUTAN_UKURAN.indexOf(b.ukuran);
        return posisiA - posisiB;
    });

    // 3. Masukkan kembali daftar ukuran yang sudah rapi ke produk
    produk.ukuran = daftarUkuran;
    return produk;
}

const getAllProduk = async (req, res) => {
    try {
        const { kategori, rak } = req.query;

        let query = supabase
            .from('produk')
            .select('*, ukuran:produk_ukuran(ukuran, stok)')
            .eq('aktif', true)
            .order('urutan', { ascending: true });

        if (kategori) {
            query = query.eq('kategori', kategori);
        }

        if (rak) {
            query = query.eq('rak', rak);
        }

        const { data, error } = await query;

        if (error) throw error;

        res.json({
            success: true,
            total: data.length,
            data: data.map(rapikanProduk) 
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengambil data produk');
    }
};

const getProdukById = async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('produk')
            .select('*, ukuran:produk_ukuran(ukuran, stok)')
            .eq('id', id)
            .eq('aktif', true)
            .single();

        if (error || !data) {
            return res.status(404).json({
                success: false,
                pesan: 'Produk tidak ditemukan'
            });
        }

        res.json({
            success: true,
            data: rapikanProduk(data)
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengambil detail produk');
    }
};

// ==========================================================
// BAGIAN ADMIN: CRUD PRODUK (VERSI MUDAH DIPAHAMI)
// ==========================================================

// Fungsi bantu membuat ID produk otomatis (contoh: "w-blazer-hitam-4821")
function buatIdProduk(nama, rak) {
    // 1. Tentukan huruf awalan berdasarkan nama rak
    let awalan = 'p';
    if (rak === 'lookbook') awalan = 'lb';
    else if (rak === 'wanita') awalan = 'w';
    else if (rak === 'pria') awalan = 'p';
    else if (rak === 'streetwear') awalan = 'sw';
    else if (rak === 'sepatu') awalan = 's';
    else if (rak === 'tas') awalan = 't';
    else if (rak === 'kacamata') awalan = 'k';

    // 2. Ubah nama produk jadi huruf kecil dan ganti spasi dengan tanda strip (-)
    const namaKecil = nama.toLowerCase();
    const slug = namaKecil.replace(/[^a-z0-9]+/g, '-').slice(0, 35);

    // 3. Tambahkan 4 angka acak di belakang supaya ID tidak pernah kembar
    const angkaAcak = Math.floor(100 + Math.random() * 900);

    return awalan + '-' + slug + '-' + angkaAcak;       
}

// 1. READ ADMIN: Mengambil semua produk (termasuk yang nonaktif) + total stok
async function getAllProdukAdmin(req, res) {
    try {
        const hasilQuery = await supabase
            .from('produk')
            .select('*, ukuran:produk_ukuran(ukuran, stok)')
            .order('urutan', { ascending: true });

        if (hasilQuery.error) {
            throw hasilQuery.error;
        }

        const daftarProduk = hasilQuery.data;
        const hasilAkhir = [];

        // Loop satu per satu produk untuk dirapikan ukurannya & dihitung total stoknya
        for (let i = 0; i < daftarProduk.length; i++) {
            const produk = rapikanProduk(daftarProduk[i]);

            // Hitung total stok dari semua ukuran
            let totalStok = 0;
            for (let j = 0; j < produk.ukuran.length; j++) {
                totalStok = totalStok + produk.ukuran[j].stok;
            }
            produk.totalStok = totalStok;

            hasilAkhir.push(produk);
        }

        res.json({
            success: true,
            total: hasilAkhir.length,
            data: hasilAkhir
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengambil data produk admin');
    }
}

// 2. CREATE: Menambah produk baru ke tabel 'produk' dan 'produk_ukuran'
async function tambahProduk(req, res) {
    try {
        // Ambil data yang dikirim oleh Frontend / Postman
        const nama = req.body.nama;
        const kategori = req.body.kategori;
        const rak = req.body.rak;
        const jenis = req.body.jenis;
        const harga = req.body.harga;
        const deskripsi = req.body.deskripsi;
        const gambar = req.body.gambar;
        const urutan = req.body.urutan;
        const aktif = req.body.aktif;
        const ukuran = req.body.ukuran;

        // Cek apakah data wajib sudah diisi
        if (!nama || !kategori || !rak || harga === undefined) {
            return res.status(422).json({
                success: false,
                pesan: 'Nama, kategori, rak, dan harga wajib diisi.'
            });
        }

        // Siapkan nilai default kalau ada kolom opsional yang dikosongkan
        const idBaru = buatIdProduk(nama, rak);

        let jenisFinal = 'Pakaian';
        if (jenis) {
            jenisFinal = jenis;
        }

        let urutanFinal = 999;
        if (urutan !== undefined) {
            urutanFinal = Number(urutan);
        }

        let aktifFinal = true;
        if (aktif !== undefined) {
            aktifFinal = aktif;
        }

        // Langkah A: Simpan ke tabel 'produk'
        const hasilSimpan = await supabase
            .from('produk')
            .insert([{
                id: idBaru,
                nama: nama.trim(),
                kategori: kategori,
                rak: rak,
                jenis: jenisFinal,
                harga: Number(harga),
                deskripsi: deskripsi || '',
                gambar: gambar || '',
                urutan: urutanFinal,
                aktif: aktifFinal
            }])
            .select()
            .single();

        if (hasilSimpan.error) {
            throw hasilSimpan.error;
        }

        const produkBaru = hasilSimpan.data;

        // Langkah B: Kalau ada daftar ukuran & stok, simpan ke tabel 'produk_ukuran'
        if (Array.isArray(ukuran) && ukuran.length > 0) {
            const barisUkuran = [];
            for (let i = 0; i < ukuran.length; i++) {
                barisUkuran.push({
                    produk_id: idBaru,
                    ukuran: ukuran[i].ukuran,
                    stok: Number(ukuran[i].stok) || 0
                });
            }

            const hasilUkuran = await supabase
                .from('produk_ukuran')
                .insert(barisUkuran);

            if (hasilUkuran.error) {
                throw hasilUkuran.error;
            }
        }

        // Tambahkan daftar ukuran ke objek balasan
        produkBaru.ukuran = ukuran || [];

        res.status(201).json({
            success: true,
            pesan: 'Produk berhasil ditambahkan!',
            data: produkBaru
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal menambah produk');
    }
}

// 3. UPDATE: Mengubah data produk & stok ukurannya berdasarkan ID
async function ubahProduk(req, res) {
    try {
        const id = req.params.id;

        // Siapkan objek kosong berisi kolom apa saja yang mau diubah
        const dataUpdate = {
            updated_at: new Date().toISOString()
        };

        if (req.body.nama !== undefined) dataUpdate.nama = req.body.nama.trim();
        if (req.body.kategori !== undefined) dataUpdate.kategori = req.body.kategori;
        if (req.body.rak !== undefined) dataUpdate.rak = req.body.rak;
        if (req.body.jenis !== undefined) dataUpdate.jenis = req.body.jenis;
        if (req.body.harga !== undefined) dataUpdate.harga = Number(req.body.harga);
        if (req.body.deskripsi !== undefined) dataUpdate.deskripsi = req.body.deskripsi;
        if (req.body.gambar !== undefined) dataUpdate.gambar = req.body.gambar;
        if (req.body.urutan !== undefined) dataUpdate.urutan = Number(req.body.urutan);
        if (req.body.aktif !== undefined) dataUpdate.aktif = req.body.aktif;

        // Langkah A: Update tabel 'produk'
        const hasilUpdate = await supabase
            .from('produk')
            .update(dataUpdate)
            .eq('id', id)
            .select()
            .single();

        if (hasilUpdate.error || !hasilUpdate.data) {
            return res.status(404).json({
                success: false,
                pesan: 'Produk tidak ditemukan'
            });
        }

        // Langkah B: Kalau Frontend mengirim daftar 'ukuran' baru, perbarui tabel 'produk_ukuran'
        if (Array.isArray(req.body.ukuran)) {
            // Hapus dulu ukuran lama milik produk ini
            await supabase
                .from('produk_ukuran')
                .delete()
                .eq('produk_id', id);

            // Masukkan daftar ukuran yang baru
            if (req.body.ukuran.length > 0) {
                const barisUkuran = [];
                for (let i = 0; i < req.body.ukuran.length; i++) {
                    barisUkuran.push({
                        produk_id: id,
                        ukuran: req.body.ukuran[i].ukuran,
                        stok: Number(req.body.ukuran[i].stok) || 0
                    });
                }

                const hasilUkuran = await supabase
                    .from('produk_ukuran')
                    .insert(barisUkuran);

                if (hasilUkuran.error) {
                    throw hasilUkuran.error;
                }
            }
        } 

        res.json({
            success: true,
            pesan: 'Produk berhasil diperbarui!',
            data: hasilUpdate.data
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengubah produk');
    }
}

// 4. DELETE: Menghapus produk (atau menonaktifkan jika pernah dipesan)
async function hapusProduk(req, res) {
    try {
        const id = req.params.id;

        // Cek dulu apakah produk ini pernah ada di tabel 'pesanan_item'
        const cekPesanan = await supabase
            .from('pesanan_item')
            .select('id')
            .eq('produk_id', id)
            .limit(1);

        if (cekPesanan.data && cekPesanan.data.length > 0) {
            // Kalau pernah dipesan: JANGAN dihapus, cukup ubah aktif menjadi false
            const hasilNonaktif = await supabase
                .from('produk')
                .update({
                    aktif: false,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            if (hasilNonaktif.error) {
                throw hasilNonaktif.error;
            }

            return res.json({
                success: true,
                dihapus: false,
                pesan: 'Produk pernah dipesan, jadi tidak dihapus tetapi dinonaktifkan.'
            });
        }

        // Kalau belum pernah dipesan: hapus ukurannya dulu, lalu hapus produknya
        await supabase.from('produk_ukuran').delete().eq('produk_id', id);

        const hasilHapus = await supabase
            .from('produk')
            .delete()
            .eq('id', id);

        if (hasilHapus.error) {
            throw hasilHapus.error;
        }

        res.json({
            success: true,
            dihapus: true,
            pesan: 'Produk berhasil dihapus permanen.'
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal menghapus produk');
    }
}


module.exports = {
    getAllProduk,
    getProdukById,
    getAllProdukAdmin,
    tambahProduk,
    ubahProduk,
    hapusProduk
};
