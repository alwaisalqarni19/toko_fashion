import type { CSSProperties, ReactNode } from "react";

/*
  KartuAdmin — panel melayang membulat (radius 24px) untuk semua blok di admin.
  `aksi` = isi pojok kanan atas (mis. pilihan rentang), `sorot` = kartu gradasi Mocha,
  `urutan` = urutan muncul bertahap saat halaman dibuka.
*/
type Props = {
  judul?: ReactNode;
  sub?: ReactNode;
  aksi?: ReactNode;
  sorot?: boolean;
  urutan?: number;
  className?: string;
  children: ReactNode;
};

export default function KartuAdmin({ judul, sub, aksi, sorot = false, urutan = 0, className = "", children }: Props) {
  return (
    <section
      className={`admin-kartu${sorot ? " admin-kartu--sorot" : ""} ${className}`}
      style={{ "--urutan": urutan } as CSSProperties}
    >
      {(judul || aksi) && (
        <div className="admin-kartu__kepala">
          <div>
            {judul && <h2 className="admin-kartu__judul">{judul}</h2>}
            {sub && <div className="admin-kartu__sub">{sub}</div>}
          </div>
          {aksi && <div className="admin-kartu__aksi">{aksi}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
