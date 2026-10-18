import { useState } from 'react';
import { Button } from '@/components/ui/Button.jsx';
import { getMarkerList } from '@/features/ar/services/targetRegistry.js';
import { assetUrl } from '@/utils/media.js';
import { cn } from '@/utils/cn.js';

/** Marker → tampilan AR, langsung dari registry yang dipakai scene AR. */
const MARKERS = getMarkerList();

const STEPS = [
  'Buka menu AR (tombol "Mulai AR").',
  'Izinkan akses kamera saat browser meminta.',
  'Arahkan kamera ke salah satu gambar marker pada modul/poster.',
  'Pastikan seluruh gambar terlihat penuh dan pencahayaan cukup.',
  'Tunggu beberapa saat hingga konten AR muncul.',
  'Tekan tombol 🔊 untuk mendengar suara instrumen.',
  'Tekan tombol ℹ️ untuk membaca penjelasan.',
  'Tekan tombol ▶ untuk melihat video demonstrasi.',
];

const TROUBLE = [
  {
    q: 'Kamera tidak muncul',
    a: 'Pastikan kamu membuka situs lewat HTTPS dan sudah mengizinkan akses kamera. Cek ikon gembok di address bar → Izin → Kamera → Izinkan, lalu muat ulang halaman.',
  },
  {
    q: 'Target tidak terdeteksi',
    a: 'Dekatkan kamera, pastikan seluruh gambar terlihat dan tidak buram. Hindari pantulan cahaya pada kertas glossy serta bayangan yang menutupi gambar.',
  },
  {
    q: 'Suara tidak berbunyi',
    a: 'Pastikan volume HP tidak senyap. Pada beberapa HP, suara baru aktif setelah kamu menekan tombol Play. Coba tekan 🔊 sekali lagi.',
  },
  {
    q: 'Video tidak berjalan',
    a: 'Tekan tombol ▶ untuk memulai (video tidak diputar otomatis). Jika gagal, periksa koneksi internet lalu coba kembali.',
  },
];

export function GuidePage() {
  const [open, setOpen] = useState(0);

  return (
    <div className="container-page py-4">
      <p className="mb-5 text-sm text-wood-600">
        Panduan singkat memakai fitur AR dan mengatasi masalah umum.
      </p>

      <section className="card-surface mb-6 p-6">
        <h2 className="text-lg font-semibold text-wood-900">
          3 marker, 3 tampilan berbeda
        </h2>
        <p className="mt-1 text-sm text-wood-600">
          Ketiga marker ini untuk alat musik yang sama (Bambu Sorume Baasi).
          Isi AR mengikuti marker yang kamu scan.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {MARKERS.map((m) => (
            <li
              key={m.index}
              className="flex gap-3 rounded-card border border-stone-100 p-3 sm:flex-col"
            >
              <img
                src={assetUrl(m.markerImage)}
                alt={`Marker ${m.meta.label}`}
                loading="lazy"
                className="h-20 w-20 shrink-0 rounded-xl bg-wood-50 object-contain sm:h-24 sm:w-full"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-wood-900">
                  {m.meta.icon} {m.meta.label}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-wood-600">
                  {m.meta.hint}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface p-6">
          <h2 className="mb-4 text-lg font-semibold text-wood-900">
            Langkah-langkah
          </h2>
          <ol className="space-y-3">
            {STEPS.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <span className="text-sm text-wood-700">{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6">
            <Button to="/ar" variant="accent" fullWidth>
              📷 Mulai AR
            </Button>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-wood-900">
            Masalah &amp; Solusi
          </h2>
          <div className="space-y-2">
            {TROUBLE.map((t, i) => (
              <div key={i} className="card-surface overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? -1 : i)}
                  aria-expanded={open === i}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="text-sm font-medium text-wood-900">
                    {t.q}
                  </span>
                  <span
                    className={cn(
                      'text-wood-400 transition-transform',
                      open === i && 'rotate-180'
                    )}
                  >
                    ▾
                  </span>
                </button>
                {open === i && (
                  <p className="border-t border-stone-100 px-4 py-3 text-sm text-wood-700">
                    {t.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
