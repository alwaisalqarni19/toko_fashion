import { useEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { Link } from "react-router-dom";
import { cariKatalog, semuaKatalog, urlGambar, useVersiKatalog, type ProdukKatalog } from "../data/katalog";
import { formatRupiah } from "../data/format";
import { useKeranjang } from "../context/KeranjangContext";
import { useJudul } from "../hooks/useJudul";
import { kurangiGerak } from "../animations/scroll";
import PapanOutfit from "../komponen/mixmatch/PapanOutfit";
import PemilihProduk from "../komponen/mixmatch/PemilihProduk";
import DaftarLook from "../komponen/mixmatch/DaftarLook";
import {
  MAKS_LOOK, bacaLookSaya, bisaDipilih, cocokGender, produkUntukSlot, slotTampil, tulisLookSaya, ukuranTersedia,
  type Gender, type IsiPapan, type KunciSlot, type LookSaya,
} from "../komponen/mixmatch/data";
import "./Halaman.css";
import "./MixMatch.css";

/*
  Mix & Match (/mix-match): susun satu outfit dari katalog di papan flat lay, lihat totalnya,
  lalu masukkan semua ke keranjang atau simpan sebagai "Look saya". Tanpa backend.
*/
export default function MixMatch() {
  useJudul("Mix & Match", "Susun outfit sendiri dari koleksi AISANCE, lihat totalnya, lalu masukkan ke keranjang.");
  useVersiKatalog(); // gambar ulang bila katalog diubah admin
  const { tambah } = useKeranjang();
  const slot = slotTampil();
  const [isi, setIsi] = useState<IsiPapan>({});
  const [aktif, setAktif] = useState<KunciSlot>("atasan");
  const [gender, setGender] = useState<Gender>("semua");
  const [perluUkuran, setPerluUkuran] = useState<Set<KunciSlot>>(new Set());
  const [pesan, setPesan] = useState("");
  const [namaLook, setNamaLook] = useState("");
  const [daftarLook, setDaftarLook] = useState<LookSaya[]>(() => bacaLookSaya());
  const pemilihRef = useRef<HTMLDivElement>(null);

  const slotAktif = slot.find((s) => s.kunci === aktif) ?? slot[0]!;
  const produk = produkUntukSlot(slotAktif, gender);

  // Isi papan yang produknya masih ada di katalog
  const terisi = slot.flatMap((s) => {
    const x = isi[s.kunci];
    const p = x ? cariKatalog(x.id) : undefined;
    return x && p ? [{ slot: s, isi: x, produk: p }] : [];
  });
  const total = terisi.reduce((n, x) => n + x.produk.harga, 0);

  // Pesan status hilang sendiri setelah beberapa detik
  useEffect(() => {
    if (!pesan) return;
    const t = setTimeout(() => setPesan(""), 5000);
    return () => clearTimeout(t);
  }, [pesan]);

  // Animasi singkat: salinan foto terbang dari kartu produk ke slot
  function terbang(dari: HTMLImageElement | null, k: KunciSlot) {
    if (!dari || kurangiGerak()) return;
    const a = dari.getBoundingClientRect();
    requestAnimationFrame(() => {
      const tujuan = document.querySelector<HTMLImageElement>(`[data-slot="${k}"] .mm-slot__foto img`);
      if (!tujuan) return;
      const b = tujuan.getBoundingClientRect();
      const salinan = dari.cloneNode() as HTMLImageElement;
      salinan.className = "mm-terbang";
      Object.assign(salinan.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
      document.body.appendChild(salinan);
      gsap.set(tujuan, { opacity: 0 });
      gsap.to(salinan, {
        x: b.left - a.left,
        y: b.top - a.top,
        width: b.width,
        height: b.height,
        duration: 0.45,
        ease: "power3.inOut",
        onComplete: () => {
          salinan.remove();
          gsap.to(tujuan, { opacity: 1, duration: 0.15 });
        },
      });
    });
  }

  // Slot kosong berikutnya (yang wajib dulu), untuk pindah otomatis setelah memilih
  function slotKosongBerikut(baru: IsiPapan, dari: KunciSlot): KunciSlot {
    const urut = slot.filter((s) => !s.opsional);
    const mulai = urut.findIndex((s) => s.kunci === dari);
    for (let i = 1; i <= urut.length; i++) {
      const s = urut[(mulai + i + urut.length) % urut.length]!;
      if (!baru[s.kunci]) return s.kunci;
    }
    return dari;
  }

  function pilihProduk(p: ProdukKatalog, img: HTMLImageElement | null) {
    if (!bisaDipilih(p)) return;
    const ukuran = ukuranTersedia(p);
    const baru: IsiPapan = { ...isi, [aktif]: { id: p.id, ukuran: ukuran.length === 1 ? ukuran[0]! : null } };
    setIsi(baru);
    setPerluUkuran((s) => {
      const n = new Set(s);
      n.delete(aktif);
      return n;
    });
    terbang(img, aktif);
    setPesan(`${p.nama} dipasang di slot ${slotAktif.label}.`);
    setAktif(slotKosongBerikut(baru, aktif));
  }

  function pilihSlot(k: KunciSlot) {
    setAktif(k);
    // Di HP pemilih ada di bawah papan: gulir ke sana
    if (window.matchMedia("(max-width: 899px)").matches) {
      pemilihRef.current?.scrollIntoView({ behavior: kurangiGerak() ? "auto" : "smooth", block: "start" });
    }
  }

  function pilihUkuran(k: KunciSlot, u: string) {
    setIsi((lama) => (lama[k] ? { ...lama, [k]: { ...lama[k]!, ukuran: u } } : lama));
    setPerluUkuran((s) => {
      const n = new Set(s);
      n.delete(k);
      return n;
    });
  }

  function hapus(k: KunciSlot) {
    setIsi((lama) => {
      const n = { ...lama };
      delete n[k];
      return n;
    });
    setAktif(k);
  }

  // Seperti "Belanja look ini" di Hero: kalau ada yang belum berukuran, buka pemilih ukurannya dulu
  function tambahSemua() {
    if (!terisi.length) return;
    const kurang = terisi.filter((x) => !x.isi.ukuran);
    if (kurang.length) {
      setPerluUkuran(new Set(kurang.map((x) => x.slot.kunci)));
      setPesan(`Pilih ukuran dulu, ya: ${kurang.map((x) => x.produk.nama).join(", ")}.`);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-ukuran-slot="${kurang[0]!.slot.kunci}"] button`)?.focus());
      return;
    }
    let masuk = 0;
    for (const x of terisi) masuk += tambah({ id: x.produk.id, nama: x.produk.nama, harga: x.produk.harga, gambar: urlGambar(x.produk.gambar), ukuran: x.isi.ukuran! }, 1);
    setPesan(masuk === terisi.length ? `${masuk} barang masuk keranjang.` : `${masuk} dari ${terisi.length} barang masuk keranjang (sisanya stok tidak cukup).`);
  }

  // Isi slot kosong (yang wajib) dengan produk acak yang stoknya ada, sesuai tab gender
  function acak() {
    const baru: IsiPapan = { ...isi };
    let n = 0;
    for (const s of slot.filter((s) => !s.opsional)) {
      if (baru[s.kunci]) continue;
      const calon = semuaKatalog().filter((p) => s.jenis.includes(p.jenis) && cocokGender(p, gender) && bisaDipilih(p));
      if (!calon.length) continue;
      const p = calon[Math.floor(Math.random() * calon.length)]!;
      const uk = ukuranTersedia(p);
      baru[s.kunci] = { id: p.id, ukuran: uk.length === 1 ? uk[0]! : null };
      n++;
    }
    setIsi(baru);
    setPesan(n ? `${n} slot diisi acak. Jangan lupa pilih ukurannya.` : "Semua slot sudah terisi. Kosongkan dulu kalau mau mengacak ulang.");
  }

  function kosongkan() {
    setIsi({});
    setPerluUkuran(new Set());
    setAktif("atasan");
  }

  function simpanLook(e: FormEvent) {
    e.preventDefault();
    if (!terisi.length) return;
    const nama = namaLook.trim() || `Look ${daftarLook.length + 1}`;
    const look: LookSaya = {
      id: Date.now().toString(36),
      nama: nama.slice(0, 40),
      dibuat: new Date().toISOString(),
      isi: Object.fromEntries(terisi.map((x) => [x.slot.kunci, x.isi])),
    };
    const daftar = [look, ...daftarLook].slice(0, MAKS_LOOK);
    try {
      tulisLookSaya(daftar);
      setDaftarLook(daftar);
      setNamaLook("");
      setPesan(`Look "${look.nama}" tersimpan.`);
    } catch {
      setPesan("Look tidak bisa disimpan: penyimpanan browser penuh.");
    }
  }

  // Muat look: produk yang dihapus/habis dilewati, ukuran yang stoknya habis dikosongkan
  function muatLook(l: LookSaya) {
    const baru: IsiPapan = {};
    let lewat = 0;
    for (const s of slot) {
      const x = l.isi[s.kunci];
      if (!x) continue;
      const p = cariKatalog(x.id);
      if (!bisaDipilih(p)) {
        lewat++;
        continue;
      }
      baru[s.kunci] = { id: x.id, ukuran: x.ukuran && ukuranTersedia(p).includes(x.ukuran) ? x.ukuran : null };
    }
    setIsi(baru);
    setPerluUkuran(new Set());
    setPesan(`Look "${l.nama}" dimuat${lewat ? `. ${lewat} produk dilewati karena tidak tersedia` : ""}.`);
    document.getElementById("mm-papan-judul")?.scrollIntoView({ behavior: kurangiGerak() ? "auto" : "smooth", block: "start" });
  }

  function hapusLook(id: string) {
    const daftar = daftarLook.filter((l) => l.id !== id);
    tulisLookSaya(daftar);
    setDaftarLook(daftar);
  }

  const penuh = daftarLook.length >= MAKS_LOOK;

  return (
    <main className="halaman mm">
      <div className="halaman__isi">
        <p className="halaman__label">Susun sendiri</p>
        <h1 className="halaman__judul">Mix &amp; Match</h1>
        <p className="halaman__script">padu-padan sesukamu</p>

        <div className="mm-tata">
          <div className="mm-kiri">
            <h2 id="mm-papan-judul" className="mm-sub">Papan outfit</h2>
            <PapanOutfit slot={slot} isi={isi} aktif={aktif} perluUkuran={perluUkuran} pilihSlot={pilihSlot} pilihUkuran={pilihUkuran} hapus={hapus} />

            <div className="mm-ringkas" aria-label="Ringkasan outfit">
              <div className="mm-ringkas__angka">
                <span>{terisi.length} item</span>
                <strong>{formatRupiah(total)}</strong>
              </div>
              <div className="mm-ringkas__aksi">
                <button type="button" className="tombol-pink" onClick={tambahSemua} disabled={!terisi.length}>
                  Tambah semua ke keranjang
                </button>
                <button type="button" className="tombol-garis" onClick={acak}>Acak</button>
                <button type="button" className="tombol-garis" onClick={kosongkan} disabled={!terisi.length}>Kosongkan</button>
              </div>
              <p className="mm-ringkas__pesan" role="status" aria-live="polite">
                {pesan}
                {pesan.includes("masuk keranjang") && <> <Link to="/keranjang">Lihat keranjang</Link></>}
              </p>
            </div>

            <section className="mm-simpan" aria-labelledby="mm-look-judul">
              <h2 id="mm-look-judul" className="mm-sub">Look saya</h2>
              <form className="mm-simpan__form" onSubmit={simpanLook}>
                <label htmlFor="mm-nama" className="mm-simpan__label">Nama look</label>
                <input
                  id="mm-nama"
                  value={namaLook}
                  onChange={(e) => setNamaLook(e.target.value)}
                  maxLength={40}
                  placeholder="mis. Ngopi Sabtu sore"
                  aria-describedby="mm-simpan-ket"
                />
                <button type="submit" className="tombol-garis" disabled={!terisi.length || penuh}>Simpan look</button>
                <p id="mm-simpan-ket" className="mm-simpan__ket">
                  {penuh ? `Sudah ${MAKS_LOOK} look (maksimum). Hapus salah satu untuk menyimpan yang baru.` : `Tersimpan di browser ini, maksimum ${MAKS_LOOK} look.`}
                </p>
              </form>
              <DaftarLook daftar={daftarLook} muat={muatLook} hapus={hapusLook} />
            </section>
          </div>

          <div className="mm-kanan" ref={pemilihRef}>
            <PemilihProduk slot={slotAktif} gender={gender} gantiGender={setGender} produk={produk} terpilihId={isi[aktif]?.id} pilih={pilihProduk} />
          </div>
        </div>
      </div>
    </main>
  );
}
