import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useKeranjang } from "../context/KeranjangContext";
import type { ItemGantungan } from "../data/produk";
import { pasangGantungan, type KendaliGantungan } from "./gantungan/interaksiGantungan";
import "./Gantungan.css";

/*
  Gantungan — rel gantungan baju (port referensi/2 "The Rail"), dipakai ulang oleh
  Gantungan Wanita dan Rel Streetwear dengan data & teks berbeda.
  Markup mengikuti HTML zip 2 (tanpa util bar & menu sendiri, karena sudah ada Navbar).
  Semua perilaku dipasang oleh pasangGantungan() di gantungan/interaksiGantungan.ts.
  Laci keranjang diletakkan di luar <section> supaya posisi fixed-nya tidak terganggu pin GSAP.
*/

type Props = {
  id: string; // id section (tujuan menu / scroll)
  kelas?: string; // kelas tambahan untuk penyesuaian tampilan per section
  produk: ItemGantungan[];
  urutan: number[]; // urutan baju di rel (indeks ke `produk`)
  mode?: "hover" | "tengah"; // baju menghadap depan saat disorot, atau saat di tengah
  eyebrowA: string;
  eyebrowB: string;
  judul?: ReactNode; // judul besar (boleh tidak ada)
  labelAria: string; // nama section untuk pembaca layar
  petunjukMouse: string;
  petunjukSentuh: string;
  kalimat: ReactNode; // teks kanan bawah
  tautan: string; // tombol kanan bawah (menggeser rel)
  cari?: boolean; // tampilkan kotak cari
  rel?: "lengkung" | "lurus"; // bentuk rel
  awal?: number; // barang terpilih di awal (sorotan menetap)
  bawah?: "sudut" | "tengah"; // teks bawah di sudut (zip 2) atau di tengah (nama + tombol pil)
  tautanBuka?: boolean; // tombol bawah membuka quick-view barang terpilih
  ukuran?: string[]; // pilihan ukuran di quick-view
};

export default function Gantungan(props: Props) {
  const { id, produk, urutan, mode = "hover", rel = "lengkung", awal, bawah = "sudut", tautanBuka = false } = props;
  const ukuran = props.ukuran || ["S", "M", "L", "XL"];
  const sectionRef = useRef<HTMLElement>(null);
  const laciRef = useRef<HTMLElement>(null);
  const kendaliRef = useRef<KendaliGantungan | null>(null);
  const keranjang = useKeranjang();
  const navigasi = useNavigate();
  const navRef = useRef(navigasi);
  navRef.current = navigasi;

  // Simpan fungsi keranjang terbaru di ref, supaya efek pemasangan cukup sekali
  const kRef = useRef(keranjang);
  kRef.current = keranjang;

  useEffect(() => {
    const kendali = pasangGantungan(sectionRef.current!, laciRef.current!, {
      produk,
      urutan,
      mode,
      rel,
      awal,
      tautan: tautanBuka ? "buka" : "geser",
      tambah: (item) => kRef.current.tambah(item),
      sisaStok: (idp, ukuran) => kRef.current.sisaStok(idp, ukuran),
      ubahJumlah: (idp, ukuran, d) => kRef.current.ubahJumlah(idp, ukuran, d),
      hapus: (idp, ukuran) => kRef.current.hapus(idp, ukuran),
      keCheckout: () => navRef.current("/checkout"),
    });
    kendaliRef.current = kendali;
    kendali.segarkanKeranjang(kRef.current.items);
    return () => {
      kendali.bersihkan();
      kendaliRef.current = null;
    };
  }, [produk, urutan, mode, rel, awal, tautanBuka]);

  // Setiap isi keranjang berubah, perbarui angka tas & laci
  useEffect(() => {
    kendaliRef.current?.segarkanKeranjang(keranjang.items);
  }, [keranjang.items]);

  const idJudul = `${id}-judul`;
  const idGradasi = `${id}-gradasi-rel`;

  return (
    <>
      {/* Pembungkus: GSAP menyisipkan "pin-spacer" di sekitar section, jadi React cukup mengelola div ini */}
      <div>
        <section
          ref={sectionRef}
          id={id}
          className={`gantungan ${mode === "tengah" ? "mode-tengah" : ""} rel-${rel} bawah-${bawah} ${props.kelas || ""} is-loading`}
          aria-label={props.labelAria}
        >
          <div className="page" data-el="page">
            <div className="stage" data-el="stage">
              {/* Cari + tas */}
              <div className="tools">
                <button type="button" className="search-pill" data-el="searchPill" aria-label="Cari baju di rel" hidden={props.cari === false}>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="10.5" cy="10.5" r="7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                    <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                  <span>Cari</span>
                  <input type="text" data-el="searchInput" placeholder="Cari baju…" aria-label="Cari baju di rel" />
                </button>
                <button type="button" className="bag-btn" data-el="bagBtn" aria-label="Buka keranjang">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M5 8h14l1.2 12.5a1 1 0 0 1-1 1.1H4.8a1 1 0 0 1-1-1.1L5 8z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="bag-count" data-el="bagCount">0</span>
                </button>
              </div>

              <div className="eyebrow">
                <span className="eyebrow-a">{props.eyebrowA}</span>
                <span className="eyebrow-div" aria-hidden="true"></span>
                <span className="eyebrow-b">{props.eyebrowB}</span>
              </div>

              {props.judul && <h2 className="headline" id={idJudul}>{props.judul}</h2>}

              {/* Rel melengkung + baju */}
              <div className="rail-zone" data-el="railZone">
                <svg className="rail-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id={idGradasi} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a39d77" />
                      <stop offset="45%" stopColor="#6b6542" />
                      <stop offset="100%" stopColor="#474329" />
                    </linearGradient>
                  </defs>
                  <path data-el="railShadow" fill="none" stroke="rgba(71,67,41,.14)" />
                  <path data-el="railMain" fill="none" stroke={`url(#${idGradasi})`} />
                  <path data-el="railHigh" fill="none" stroke="rgba(240,229,219,.75)" />
                </svg>
                {/* Penjepit di kedua ujung rel lurus */}
                {rel === "lurus" && <><span className="penjepit kiri" aria-hidden="true"></span><span className="penjepit kanan" aria-hidden="true"></span></>}
                <div className="garments" data-el="garments"></div>
              </div>

              <div className="foot-left">
                <div className="hint">
                  <span className="hint-rule" aria-hidden="true"></span>
                  <span className="hint-mouse">{props.petunjukMouse}</span>
                  <span className="hint-touch">{props.petunjukSentuh}</span>
                </div>
                <div className="hov-label" aria-live="polite">
                  <div className="hov-name" data-el="hovName"></div>
                  <div className="hov-price" data-el="hovPrice"></div>
                </div>
              </div>

              <div className="progress" aria-hidden="true">
                <div className="progress-thumb" data-el="progressThumb"></div>
              </div>

              <div className="foot-right">
                <div className="foot-copy">{props.kalimat}</div>
                <button type="button" className="shop-link" data-el="shopLink">
                  <span>{props.tautan}</span>
                  <svg viewBox="0 0 15 10" fill="none" aria-hidden="true">
                    <line x1="0" y1="5" x2="13.5" y2="5" stroke="currentColor" strokeWidth="1.3" />
                    <polyline points="9.5 1 14 5 9.5 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Quick-view */}
            <div className="qv" data-el="qv" role="dialog" aria-modal="true" aria-labelledby={`${id}-qv-nama`}>
              <div className="qv-rod" data-el="qvRod"></div>
              <div className="qv-img" data-el="qvImg">
                <div className="qv-face front" data-el="qvFront"></div>
                <div className="qv-face back" data-el="qvBack"></div>
              </div>
              <div className="qv-info" data-el="qvInfo">
                <div className="qv-item qv-counter" data-stagger="0" data-el="qvCounter">1 / {urutan.length}</div>
                <h3 className="qv-item qv-name" data-stagger="1" id={`${id}-qv-nama`} data-el="qvName"></h3>
                <div className="qv-item qv-price" data-stagger="2" data-el="qvPrice"></div>
                <div className="qv-item qv-tabs" data-stagger="3">
                  <button type="button" className="qv-tab is-active" data-el="tabFront">Depan</button>
                  <button type="button" className="qv-tab" data-el="tabBack">Belakang</button>
                </div>
                <div className="qv-item qv-size-lbl" data-stagger="4">UKURAN</div>
                <div className="qv-item qv-sizes" data-stagger="5" data-el="qvSizes" role="group" aria-label="Ukuran">
                  {ukuran.map((u) => (
                    <button key={u} type="button" className="qv-size" data-size={u}>{u}</button>
                  ))}
                </div>
                <button type="button" className="qv-item qv-add" data-stagger="6" data-el="qvAdd">
                  <span className="qv-spinner" aria-hidden="true"></span>
                  <span data-el="qvAddText">Masuk keranjang</span>
                </button>
                <div className="qv-item qv-meta" data-stagger="7">
                  <span data-el="qvMetaName"></span>
                  <button type="button" className="qv-meta-link" data-el="qvMetaLink" aria-expanded="false">Detail produk</button>
                </div>
                <div className="qv-note" data-el="qvNote"></div>
              </div>
              <button type="button" className="qv-close" data-el="qvClose">Tutup ×</button>
            </div>
          </div>
        </section>
      </div>

      {/* Laci keranjang */}
      <aside ref={laciRef} className="gantungan-laci" aria-label="Keranjang" aria-hidden="true">
        <div className="drawer-head">
          <div className="drawer-title-wrap">
            <h2 className="drawer-title">Keranjang</h2>
            <span className="drawer-chip" data-el="drawerChip">0</span>
          </div>
          <button type="button" className="drawer-close" data-el="drawerClose" aria-label="Tutup keranjang">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <line x1="2" y1="2" x2="14" y2="14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="14" y1="2" x2="2" y2="14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="drawer-list" data-el="drawerList"></div>
        <div className="drawer-foot">
          <div className="drawer-total-row">
            <span className="drawer-total-lbl">Perkiraan total</span>
            <span className="drawer-total-val" data-el="drawerTotal">Rp0</span>
          </div>
          <div className="drawer-note">Ongkir dihitung di langkah pembayaran.</div>
          <button type="button" className="checkout-btn" data-el="checkoutBtn">Lanjut ke Pembayaran</button>
        </div>
      </aside>
    </>
  );
}
