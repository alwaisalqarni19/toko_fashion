import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useKeranjang, type ItemKeranjang } from "../context/KeranjangContext";
import { useAkun } from "../context/AkunContext";
import { buatPesanan as kirimPesananKeServer } from "../layanan/pesananApi";
import { stokUkuran } from "../data/katalog";
import PilihLokasiPeta from "../komponen/peta/PilihLokasiPeta";
import { ambilAlamatSaya, hapusAlamat, simpanAlamatBaru, type AlamatTersimpan } from "../layanan/lokasiApi";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import "./Halaman.css";

/*
  Checkout: form nama, alamat, no. HP, metode pembayaran, ringkasan.
  Pesanan dikirim ke Backend (POST /api/pesanan): server menghitung total dari harga di database dan
  mengurangi stok dalam satu transaksi. "Pembayaran online" (Midtrans) hanya untuk akun yang sudah masuk.
*/
// "Pembayaran online" (simulasi ala Midtrans Snap, lihat layanan/pembayaranApi.ts) hanya untuk yang sudah masuk akun

export const METODE_ONLINE = "Pembayaran online";
export const METODE_EWALLET = "E-wallet";
const METODE = ["Bayar di tempat (COD)", METODE_EWALLET, METODE_ONLINE];
// E-wallet dan Pembayaran online sama-sama lewat Midtrans, jadi wajib masuk akun
const butuhAkun = (m: string) => m === METODE_ONLINE || m === METODE_EWALLET;

export type DataPesanan = {
  tersimpan?: boolean; // true = masuk riwayat "Pesanan saya"
  nomor: string;
  nama: string;
  metode: string;
  items: ItemKeranjang[];
  total: number;
  bayarOnline?: boolean; // true = buka jendela pembayaran begitu halaman "Pesanan berhasil" tampil
};

type Salah = { nama?: string; alamat?: string; hp?: string };

export default function Checkout() {
  useJudul("Checkout");
  const { items, kosongkan } = useKeranjang();
  const { pengguna } = useAkun();
  const navigasi = useNavigate();
  const [nama, setNama] = useState(pengguna?.nama ?? "");
  const [alamat, setAlamat] = useState("");
  const [hp, setHp] = useState("");
  const [metode, setMetode] = useState(METODE[0]);
  const [salah, setSalah] = useState<Salah>({});
  const [galatStok, setGalatStok] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [daftarAlamat, setDaftarAlamat] = useState<AlamatTersimpan[]>([]);
  const [alamatAktifId, setAlamatAktifId] = useState<number | null>(null);
  const [bukaSimpan, setBukaSimpan] = useState(false);
  const [labelBaru, setLabelBaru] = useState("Rumah");
  const [jadiUtama, setJadiUtama] = useState(true);
  const [menyimpanAlamat, setMenyimpanAlamat] = useState(false);
  const [infoAlamat, setInfoAlamat] = useState("");
  const [membuat, setMembuat] = useState(false);
  function pilihAlamatTersimpan(a: AlamatTersimpan) {
    setAlamatAktifId(a.id);
    setNama(a.penerima);
    setHp(a.hp);
    setAlamat(a.alamat);
    setLat(a.latitude ?? null);
    setLng(a.longitude ?? null);
    setSalah({});
  }

  // Muat buku alamat akun yang masuk; alamat utama (paling atas) langsung terisi bila form masih kosong
  useEffect(() => {
    if (!pengguna) {
      setDaftarAlamat([]);
      setAlamatAktifId(null);
      return;
    }
    let batal = false;
    ambilAlamatSaya().then((daftar) => {
      if (batal) return;
      setDaftarAlamat(daftar);
      if (daftar.length > 0 && !alamat.trim()) pilihAlamatTersimpan(daftar[0]);
    });
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pengguna?.email]);

  const total = items.reduce((s, i) => s + i.harga * i.jumlah, 0);

  if (items.length === 0) {
    return (
      <main className="halaman">
        <div className="halaman__isi kosong">
          <h1 className="halaman__judul">Checkout</h1>
          <p>Keranjangmu masih kosong, jadi belum ada yang bisa dibayar.</p>
          <Link to="/koleksi" className="tombol-pink">Mulai belanja</Link>
        </div>
      </main>
    );
  }

  // Cek isian sederhana (semua wajib, nomor HP 9–15 angka)
  function periksa(): Salah {
    const s: Salah = {};
    if (nama.trim().length < 2) s.nama = "Isi nama lengkap, ya.";
    if (alamat.trim().length < 10) s.alamat = "Alamatnya kurang lengkap.";
    const angka = hp.replace(/[\s-]/g, "");
    if (!/^(\+62|0)\d{8,14}$/.test(angka)) s.hp = "Nomor HP belum benar, contoh: 0812 3456 7890.";
    return s;
  }

  async function buatPesanan(e: FormEvent) {
    e.preventDefault();
    if (membuat) return;
    const s = periksa();
    setSalah(s);
    if (Object.keys(s).length > 0) return;

    // Cek stok di tampilan dulu (server tetap memeriksa ulang; bila kurang, tidak ada yang tersimpan)
    const kurang = items.find((i) => i.jumlah > stokUkuran(i.id, i.ukuran));
    if (kurang) {
      setGalatStok(`Stok ukuran ${kurang.ukuran} untuk ${kurang.nama} tinggal ${stokUkuran(kurang.id, kurang.ukuran)}. Ubah jumlahnya di keranjang dulu, ya.`);
      return;
    }

    const online = butuhAkun(metode) && !!pengguna;
    setMembuat(true);
    setGalatStok("");
    let dibuat;
    try {
      dibuat = await kirimPesananKeServer({
        nama: nama.trim(),
        alamat: alamat.trim(),
        hp: hp.replace(/[\s-]/g, ""),
        metode,
        items: items.map((i) => ({ id: i.id, ukuran: i.ukuran, jumlah: i.jumlah })),
        lat,
        lng,
      });
    } catch (err) {
      setMembuat(false);
      setGalatStok((err as Error).message);
      return;
    }
    // Total & nomor dari server (bukan dari browser)
    const pesanan: DataPesanan = { nomor: dibuat.nomor, nama: dibuat.nama, metode: dibuat.metode, items, total: dibuat.total };
    kosongkan();
    navigasi("/pesanan-berhasil", { state: { ...pesanan, tersimpan: !!pengguna, bayarOnline: online } });
  }

  // Tamu hanya boleh melihat-lihat: checkout wajib masuk akun
  if (!pengguna) {
    return (
      <main className="halaman">
        <div className="halaman__isi">
          <Link to="/keranjang" className="halaman__kembali">← Kembali ke keranjang</Link>
          <h1 className="halaman__judul">Checkout</h1>
          <div className="kartu form">
            <p className="form__info">
              Masuk dulu untuk melanjutkan checkout. Tanpa akun, kamu tetap bisa melihat-lihat produk dan mengisi keranjang.
            </p>
            <p>
              <Link to="/masuk?ke=/checkout" className="tombol-pink">Masuk</Link>{" "}
              <Link to="/daftar?ke=/checkout" className="tombol-garis">Daftar</Link>
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <Link to="/keranjang" className="halaman__kembali">← Kembali ke keranjang</Link>
        <h1 className="halaman__judul">Checkout</h1>
        <p className="halaman__script">tinggal selangkah lagi</p>

        <div className="checkout">
          <form className="kartu form" onSubmit={buatPesanan} noValidate>
            {galatStok && (
              <p className="form__info" role="alert" style={{ background: "rgb(252 117 180 / .18)" }}>
                {galatStok} <Link to="/keranjang">Buka keranjang</Link>
              </p>
            )}
            {pengguna ? (
              <p className="form__info">Masuk sebagai <strong>{pengguna.nama}</strong>. Pesanan ini akan tercatat di <Link to="/pesanan-saya">Pesanan saya</Link>.</p>
            ) : (
              <p className="form__info">
                <Link to="/masuk?ke=/checkout">Masuk</Link> atau <Link to="/daftar?ke=/checkout">daftar</Link> dulu supaya pesananmu tercatat di riwayat. Bisa juga lanjut tanpa akun.
              </p>
            )}
            {pengguna && daftarAlamat.length > 0 && (
              <div className="alamat-tersimpan">
                <span className="form__legend">Alamat tersimpan</span>
                <div className="alamat-tersimpan__daftar">
                  {daftarAlamat.map((a) => (
                    <div
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      className={`alamat-kartu${alamatAktifId === a.id ? " is-aktif" : ""}`}
                      onClick={() => pilihAlamatTersimpan(a)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          pilihAlamatTersimpan(a);
                        }
                      }}
                    >
                      <div className="alamat-kartu__atas">
                        <span className="alamat-kartu__label">{a.label}</span>
                        {a.utama && <span className="alamat-kartu__utama">Utama</span>}
                      </div>
                      <span className="alamat-kartu__isi">
                        <strong>{a.penerima}</strong> · {a.alamat}
                      </span>
                      <button
                        type="button"
                        className="alamat-kartu__hapus"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await hapusAlamat(a.id);
                            setDaftarAlamat((prev) => prev.filter((x) => x.id !== a.id));
                            if (alamatAktifId === a.id) setAlamatAktifId(null);
                          } catch (err) {
                            setInfoAlamat(err instanceof Error ? err.message : "Gagal menghapus alamat.");
                          }
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="form__baris">
              <label htmlFor="co-nama">Nama lengkap</label>
              <input id="co-nama" value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" aria-invalid={!!salah.nama} aria-describedby="co-nama-salah" />
              {salah.nama && <p className="form__salah" id="co-nama-salah">{salah.nama}</p>}
            </div>

            <div className="form__baris">
              <span className="form__legend">Pilih lokasi tujuan di peta (opsional)</span>
              <PilihLokasiPeta
                lat={lat}
                lng={lng}
                onPilih={(hasil) => {
                  setLat(hasil.lat);
                  setLng(hasil.lng);
                  if (hasil.alamat) setAlamat(hasil.alamat);
                  setAlamatAktifId(null);
                }}
              />
            </div>


            <div className="form__baris">
              <label htmlFor="co-alamat">Alamat pengiriman lengkap</label>
              <textarea id="co-alamat" value={alamat} onChange={(e) => { setAlamat(e.target.value); setAlamatAktifId(null); }} autoComplete="street-address" placeholder="Contoh: Jl. Sudirman No. 12, RT 03/RW 04, Kel. Menteng, Jakarta Pusat" aria-invalid={!!salah.alamat} aria-describedby="co-alamat-salah" />
              {salah.alamat && <p className="form__salah" id="co-alamat-salah">{salah.alamat}</p>}
              {pengguna && (
                <div>
                  {!bukaSimpan ? (
                    <button
                      type="button"
                      className="peta-pilih__tautan"
                      style={{ fontSize: 12.5 }}
                      onClick={() => {
                        setInfoAlamat("");
                        setBukaSimpan(true);
                      }}
                    >
                      + Simpan alamat ini ke akun
                    </button>
                  ) : (
                    <div className="simpan-alamat">
                      <div className="form__baris">
                        <label htmlFor="co-label-alamat">Label alamat (mis. Rumah, Kos, Kantor)</label>
                        <input
                          id="co-label-alamat"
                          value={labelBaru}
                          onChange={(e) => setLabelBaru(e.target.value)}
                          placeholder="Rumah"
                        />
                      </div>
                      <label className="simpan-alamat__cek">
                        <input
                          type="checkbox"
                          checked={jadiUtama}
                          onChange={(e) => setJadiUtama(e.target.checked)}
                        />
                        Jadikan alamat utama
                      </label>
                      {infoAlamat && <p className="form__salah">{infoAlamat}</p>}
                      <div className="simpan-alamat__aksi">
                        <button
                          type="button"
                          className="tombol-pink"
                          disabled={menyimpanAlamat}
                          onClick={async () => {
                            const s = periksa();
                            setSalah(s);
                            if (Object.keys(s).length > 0) {
                              setInfoAlamat("Lengkapi nama, alamat, dan nomor HP terlebih dahulu.");
                              return;
                            }
                            setMenyimpanAlamat(true);
                            setInfoAlamat("");
                            try {
                              const baru = await simpanAlamatBaru({
                                label: labelBaru.trim() || "Rumah",
                                penerima: nama.trim(),
                                hp: hp.replace(/[\s-]/g, ""),
                                alamat: alamat.trim(),
                                latitude: lat,
                                longitude: lng,
                                utama: jadiUtama,
                              });
                              const terbaru = await ambilAlamatSaya();
                              setDaftarAlamat(terbaru);
                              setAlamatAktifId(baru.id);
                              setBukaSimpan(false);
                            } catch (err) {
                              setInfoAlamat(err instanceof Error ? err.message : "Gagal menyimpan alamat.");
                            } finally {
                              setMenyimpanAlamat(false);
                            }
                          }}
                        >
                          {menyimpanAlamat ? "Menyimpan…" : "Simpan alamat"}
                        </button>
                        <button type="button" className="tombol-garis" onClick={() => setBukaSimpan(false)}>
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="form__baris">
              <label htmlFor="co-hp">No. HP</label>
              <input id="co-hp" type="tel" inputMode="tel" value={hp} onChange={(e) => setHp(e.target.value)} autoComplete="tel" placeholder="0812 3456 7890" aria-invalid={!!salah.hp} aria-describedby="co-hp-salah" />
              {salah.hp && <p className="form__salah" id="co-hp-salah">{salah.hp}</p>}
            </div>
            <fieldset>
              <legend className="form__legend">Metode pembayaran</legend>
              <div className="form__metode" role="radiogroup" aria-label="Metode pembayaran">
                {METODE.map((m) => {
                  const terkunci = butuhAkun(m) && !pengguna;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      className="pil-pilih"
                      aria-checked={metode === m}
                      aria-disabled={terkunci || undefined}
                      aria-describedby={butuhAkun(m) ? "co-online-ket" : undefined}
                      data-terkunci={terkunci || undefined}
                      onClick={() => !terkunci && setMetode(m)}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
              {pengguna ? (
                <p className="form__catatan" id="co-online-ket" style={{ marginTop: 8 }}>
                  {metode === METODE_EWALLET
                    ? "E-wallet: bayar lewat GoPay atau ShopeePay. Jendela pembayaran langsung terbuka setelah pesanan dibuat."
                    : metode === METODE_ONLINE
                      ? "Pembayaran online: transfer bank lewat virtual account (BCA, BNI, BRI, Permata) atau kartu. Jendela pembayaran langsung terbuka setelah pesanan dibuat."
                      : "Bayar di tempat (COD): bayar tunai saat pesanan sampai."}
                </p>
              ) : (
                <p className="form__info" id="co-online-ket" style={{ marginTop: 10 }}>
                  Mau bayar lewat e-wallet atau bank? <Link to="/masuk?ke=/checkout">Masuk</Link> atau{" "}
                  <Link to="/daftar?ke=/checkout">daftar</Link> dulu, ya. Metode lain tetap bisa dipakai tanpa akun.
                </p>
              )}
            </fieldset>
            <p className="form__catatan">
              Pembayaran e-wallet dan bank diproses aman lewat Midtrans.
            </p>
            <button type="submit" className="tombol-pink" disabled={membuat}>{membuat ? "Membuat pesanan…" : "Buat Pesanan"}</button>
          </form>

          <aside className="kartu ringkasan" aria-label="Ringkasan pesanan">
            <p className="halaman__label">Ringkasan pesanan</p>
            <ul className="mini">
              {items.map((i) => (
                <li key={i.id + i.ukuran}>
                  <img src={i.gambar} alt="" />
                  <span>{i.nama}<small>Ukuran {i.ukuran} · {i.jumlah} ×</small></span>
                  <span>{formatRupiah(i.harga * i.jumlah)}</span>
                </li>
              ))}
            </ul>
            <div className="ringkasan__baris"><span>Ongkir</span><span>Gratis</span></div>
            <div className="ringkasan__total"><span>Total</span><strong>{formatRupiah(total)}</strong></div>
          </aside>
        </div>
      </div>
    </main>
  );
}
