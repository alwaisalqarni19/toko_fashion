import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ambilPesanKontak, tandaiPesanKontak, hapusPesanKontak, type PesanKontak as DataPesan } from "../layanan/adminApi";
import { normalisasi } from "../data/cari";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import KolomCari from "./komponen/KolomCari";
import KonfirmasiHapus from "./komponen/KonfirmasiHapus";

/*
  Pesan Kontak (/admin/pesan) — kotak masuk dari form Kontak.
  Daftar di kiri (Semua / Belum dibaca, cari), isi pesan di kanan.
  Tombol: Tandai sudah/belum dibaca, Balas lewat email (membuka aplikasi email), Hapus (dengan konfirmasi).
  Pesan terpilih disimpan di alamat (?id=), jadi di HP daftar & isi tampil bergantian dan tombol Kembali jalan.
*/

// Beri tahu LayoutAdmin supaya angka "belum dibaca" di sidebar & lonceng ikut diperbarui
export const segarkanNotifikasi = () => window.dispatchEvent(new Event("admin-segarkan-notifikasi"));

function waktuRelatif(iso: string) {
  const menit = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.round(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
const formatLengkap = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function PesanKontak() {
  useJudul("Pesan kontak · Admin");
  const [sp, setSp] = useSearchParams();
  const idPilih = sp.get("id") ?? "";
  const hanyaBelum = sp.get("f") === "belum";
  const [q, setQ] = useState("");
  const [daftar, setDaftar] = useState<DataPesan[] | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [info, setInfo] = useState("");

  const muat = () => ambilPesanKontak().then(setDaftar);
  useEffect(() => {
    muat();
  }, []);

  function atur(baru: Record<string, string>) {
    const s = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(baru)) v ? s.set(k, v) : s.delete(k);
    setSp(s); // tidak replace: tombol Kembali di HP kembali ke daftar
  }

  const belum = daftar?.filter((m) => !m.dibaca).length ?? 0;
  const tampil = useMemo(() => {
    const kata = normalisasi(q).split(" ").filter(Boolean);
    return (daftar ?? []).filter(
      (m) => (!hanyaBelum || !m.dibaca) && kata.every((k) => normalisasi(`${m.nama} ${m.email} ${m.topik} ${m.pesan}`).includes(k))
    );
  }, [daftar, q, hanyaBelum]);
  const pilih = daftar?.find((m) => m.id === idPilih) ?? null;

  async function tandai(m: DataPesan, dibaca: boolean) {
    await tandaiPesanKontak(m.id, dibaca);
    await muat();
    segarkanNotifikasi();
    setInfo(dibaca ? "Ditandai sudah dibaca." : "Ditandai belum dibaca.");
  }

  async function hapus() {
    if (!hapusId) return;
    setProses(true);
    await hapusPesanKontak(hapusId);
    await muat();
    segarkanNotifikasi();
    setProses(false);
    setHapusId(null);
    setInfo("Pesan dihapus.");
    atur({ id: "" });
  }

  const pesanHapus = daftar?.find((m) => m.id === hapusId);

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Kotak masuk</p>
          <h1 className="admin-judul">Pesan kontak</h1>
        </div>
        <p className="admin-catatan">Dari form di halaman Kontak toko. {belum > 0 ? `${belum} belum dibaca.` : "Semua sudah dibaca."}</p>
      </div>

      {info && (
        <div className="admin-banner" role="status">
          <span>{info}</span>
          <button type="button" onClick={() => setInfo("")} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <div className={"admin-kotak-masuk" + (pilih ? " is-buka" : "")}>
        {/* ---------- Daftar ---------- */}
        <KartuAdmin className="admin-kotak-masuk__daftar" urutan={0}>
          <div className="admin-tab-status" role="tablist" aria-label="Saring pesan">
            <button type="button" role="tab" aria-selected={!hanyaBelum} onClick={() => atur({ f: "" })}>
              Semua <span>{daftar?.length ?? "…"}</span>
            </button>
            <button type="button" role="tab" aria-selected={hanyaBelum} onClick={() => atur({ f: "belum" })}>
              Belum dibaca <span>{belum}</span>
            </button>
          </div>
          <div className="admin-alat">
            <KolomCari nilai={q} ubah={setQ} placeholder="Cari nama, email, atau isi…" label="Cari pesan" />
          </div>
          {!daftar ? (
            <div className="admin-kerangka" style={{ minHeight: 240, borderRadius: 16 }} aria-busy="true" />
          ) : tampil.length === 0 ? (
            <p className="admin-kosong">{daftar.length === 0 ? "Belum ada pesan masuk." : hanyaBelum ? "Tidak ada pesan yang belum dibaca." : "Tidak ada pesan yang cocok."}</p>
          ) : (
            <ul className="admin-pesan-daftar">
              {tampil.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className={"admin-pesan-baris" + (m.dibaca ? "" : " is-baru") + (m.id === idPilih ? " is-pilih" : "")}
                    aria-current={m.id === idPilih ? "true" : undefined}
                    onClick={() => atur({ id: m.id })}
                  >
                    <span className="admin-pesan-baris__atas">
                      <strong>{m.nama}</strong>
                      <time dateTime={m.tanggal}>{waktuRelatif(m.tanggal)}</time>
                    </span>
                    <span className="admin-pesan-baris__topik">
                      {!m.dibaca && <i className="admin-titik-baru" aria-label="Belum dibaca" />}
                      {m.topik}
                    </span>
                    <span className="admin-pesan-baris__isi">{m.pesan}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </KartuAdmin>

        {/* ---------- Isi pesan ---------- */}
        <KartuAdmin className="admin-kotak-masuk__isi" urutan={1}>
          {!pilih ? (
            <div className="admin-kosong admin-kosong--besar">
              <p className="admin-angka">✉</p>
              <p>{idPilih ? "Pesan ini sudah tidak ada." : "Pilih pesan di kiri untuk membacanya."}</p>
            </div>
          ) : (
            <article className="admin-pesan-isi" aria-labelledby="pesan-judul">
              <button type="button" className="admin-kembali admin-pesan-isi__kembali" onClick={() => atur({ id: "" })}>← Semua pesan</button>
              <div className="admin-pesan-isi__kepala">
                <span className="admin-pelanggan__inisial" aria-hidden="true">{pilih.nama.trim().charAt(0).toUpperCase()}</span>
                <div>
                  <h2 id="pesan-judul">{pilih.nama}</h2>
                  <a href={`mailto:${pilih.email}`} className="admin-tautan-halus">{pilih.email}</a>
                </div>
                <span className={"admin-status " + (pilih.dibaca ? "admin-status--selesai" : "admin-status--diproses")}>
                  {pilih.dibaca ? "Sudah dibaca" : "Belum dibaca"}
                </span>
              </div>
              <dl className="admin-info admin-info--baris">
                <div><dt>Topik</dt><dd>{pilih.topik}</dd></div>
                <div><dt>Dikirim</dt><dd>{formatLengkap(pilih.tanggal)}</dd></div>
              </dl>
              <p className="admin-pesan-isi__teks">{pilih.pesan}</p>
              <div className="admin-aksi-status">
                {pilih.dibaca ? (
                  <button type="button" className="admin-tombol" onClick={() => tandai(pilih, false)}>Tandai belum dibaca</button>
                ) : (
                  <button type="button" className="admin-tombol admin-tombol--aksen" onClick={() => tandai(pilih, true)}>Tandai sudah dibaca</button>
                )}
                <a className="admin-tombol" href={`mailto:${pilih.email}?subject=${encodeURIComponent(`Balasan: ${pilih.topik}`)}`}>Balas lewat email</a>
                <button type="button" className="admin-tombol admin-tombol--bahaya" onClick={() => setHapusId(pilih.id)}>Hapus</button>
              </div>
            </article>
          )}
        </KartuAdmin>
      </div>

      {pesanHapus && (
        <KonfirmasiHapus judul="Hapus pesan ini?" labelYa="Ya, hapus" proses={proses} ya={hapus} batal={() => setHapusId(null)}>
          <p>Pesan dari <strong>{pesanHapus.nama}</strong> ({pesanHapus.topik}) akan dihapus. Tindakan ini <strong>tidak bisa dibatalkan</strong>.</p>
        </KonfirmasiHapus>
      )}
    </div>
  );
}
