import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { NAMA_TOKO, SLOGAN } from "../data/toko";
import { useAkun } from "../context/AkunContext";
import { kirimPesanKontak } from "../data/kontak";
import { PetaToko, type LokasiToko } from "../komponen/peta/Peta";
import { ambilLokasiToko, LOKASI_BAWAAN } from "../layanan/tokoApi";
import { useJudul } from "../hooks/useJudul";
import "./Halaman.css";
import "./Akun.css";

/*
  Halaman Tentang (/tentang) dan Kontak (/kontak).
  Form kontak: diperiksa di browser, lalu dikirim lewat kirimPesanKontak (data/kontak.ts,
  meniru POST /kontak) supaya bisa dibaca di admin. Tidak ada data yang dikirim ke server.
*/

// ---------- Tentang ----------
export function Tentang() {
  useJudul("Tentang kami", `Tentang ${NAMA_TOKO}: ${SLOGAN}`);
  return (
    <main className="halaman">
      <div className="halaman__isi tentang">
        <p className="halaman__label">Tentang kami</p>
        <h1 className="halaman__judul">{NAMA_TOKO}</h1>
        <p className="halaman__script">santai, tetap gaya</p>

        <p className="tentang__lead">Baju yang enak dipakai dari pagi sampai malam, tanpa harus mikir lama di depan lemari.</p>

        <div className="tentang__kolom">
          <div>
            <h2>Pilihan secukupnya</h2>
            <p>Kami memajang koleksi kecil yang gampang dipadukan: blazer, kaus, hoodie, sepatu, dan tas untuk hari-hari biasa.</p>
          </div>
          <div>
            <h2>Bahan yang awet</h2>
            <p>Kain tebal, jahitan rapi, potongan yang tidak cepat ketinggalan zaman. Dibeli sekali, dipakai lama.</p>
          </div>
          <div>
            <h2>Belanja tanpa ribet</h2>
            <p>Lihat look, pilih ukuran, masuk keranjang. Ongkir gratis ke seluruh Indonesia.</p>
          </div>
        </div>

        <div className="tentang__aksi">
          <Link to="/koleksi" className="tombol-pink">Lihat koleksi</Link>
          <Link to="/kontak" className="tombol-garis">Hubungi kami</Link>
        </div>
      </div>
    </main>
  );
}

// ---------- Kontak ----------
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOPIK = ["Pesanan", "Ukuran & stok", "Kerja sama", "Lainnya"];

export function Kontak() {
  useJudul("Kontak", `Hubungi ${NAMA_TOKO} untuk pertanyaan soal pesanan, ukuran, atau kerja sama.`);
  const { pengguna } = useAkun();
  const [nama, setNama] = useState(pengguna?.nama ?? "");
  const [email, setEmail] = useState(pengguna?.email ?? "");
  const [topik, setTopik] = useState(TOPIK[0]);
  const [pesan, setPesan] = useState("");
  const [salah, setSalah] = useState<{ nama?: string; email?: string; pesan?: string }>({});
  const [terkirim, setTerkirim] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [lokasi, setLokasi] = useState<LokasiToko>(LOKASI_BAWAAN);
  useEffect(() => {
    ambilLokasiToko().then(setLokasi);
  }, []);
  const [galatKirim, setGalatKirim] = useState("");

  async function kirim(e: FormEvent) {
    e.preventDefault();
    const s: typeof salah = {};
    if (nama.trim().length < 2) s.nama = "Isi namamu, ya.";
    if (!POLA_EMAIL.test(email.trim())) s.email = "Email belum benar, contoh: nama@email.com.";
    if (pesan.trim().length < 10) s.pesan = "Tulis pesannya sedikit lebih lengkap (minimal 10 huruf).";
    setSalah(s);
    if (Object.keys(s).length) return;
    // Dikirim ke Backend (POST /api/kontak); admin membacanya di /admin/pesan
    setMengirim(true);
    setGalatKirim("");
    try {
      await kirimPesanKontak({ nama, email, topik, pesan });
      setTerkirim(true);
    } catch (err) {
      setGalatKirim((err as Error).message);
    } finally {
      setMengirim(false);
    }
  }

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <p className="halaman__label">Kontak</p>
        <h1 className="halaman__judul">Ada yang bisa dibantu?</h1>
        <p className="halaman__script">kami balas secepatnya</p>

        <div className="kontak">
          <div className="kontak__info">
            <p><span>Jam layanan</span>Senin–Sabtu, 09.00–18.00 WIB</p>
            <p><span>Email (contoh)</span>halo@aisance.test</p>
            <p><span>WhatsApp (contoh)</span>0812 0000 0000</p>
            <p><span>Alamat</span>{lokasi.alamat}</p>
            <p className="akun__catatan" style={{ textAlign: "left", margin: 0 }}>Email dan WhatsApp di atas masih contoh.</p>
            <PetaToko lokasi={lokasi} />
          </div>

          <div className="kartu">
            {terkirim ? (
              <div className="kontak__terkirim" role="status">
                <p className="halaman__script">makasih, {nama.trim().split(" ")[0]}!</p>
                <p>Pesanmu sudah kami catat. Tim kami akan membalas lewat email.</p>
                <button
                  type="button"
                  className="tombol-garis"
                  onClick={() => {
                    setPesan("");
                    setTerkirim(false);
                  }}
                >
                  Tulis pesan lain
                </button>
              </div>
            ) : (
              <form className="form" onSubmit={kirim} noValidate>
                <div className="form__baris">
                  <label htmlFor="k-nama">Nama</label>
                  <input id="k-nama" value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" aria-invalid={!!salah.nama} aria-describedby="k-nama-salah" />
                  {salah.nama && <p className="form__salah" id="k-nama-salah">{salah.nama}</p>}
                </div>
                <div className="form__baris">
                  <label htmlFor="k-email">Email</label>
                  <input id="k-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!salah.email} aria-describedby="k-email-salah" />
                  {salah.email && <p className="form__salah" id="k-email-salah">{salah.email}</p>}
                </div>
                <fieldset>
                  <legend className="form__legend">Topik</legend>
                  <div className="form__metode" role="radiogroup" aria-label="Topik">
                    {TOPIK.map((t) => (
                      <button key={t} type="button" role="radio" className="pil-pilih" aria-checked={topik === t} onClick={() => setTopik(t)}>{t}</button>
                    ))}
                  </div>
                </fieldset>
                <div className="form__baris">
                  <label htmlFor="k-pesan">Pesan</label>
                  <textarea id="k-pesan" value={pesan} onChange={(e) => setPesan(e.target.value)} aria-invalid={!!salah.pesan} aria-describedby="k-pesan-salah" placeholder="Ceritakan pertanyaanmu…" />
                  {salah.pesan && <p className="form__salah" id="k-pesan-salah">{salah.pesan}</p>}
                </div>
                {galatKirim && <p className="form__salah" role="alert">{galatKirim}</p>}
                <button type="submit" className="tombol-pink" disabled={mengirim}>{mengirim ? "Mengirim…" : "Kirim pesan"}</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
