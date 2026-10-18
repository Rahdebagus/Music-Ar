# Folder target AR

Berisi gambar marker + file **`targets.mind`** (hasil kompilasi marker) yang
dipakai MindAR:

```
public/assets/ar/targets.mind
```

## Setup saat ini — 3 marker untuk 1 alat musik

Alat musik: **Bambu Sorume Baasi** — Kolaka, Sulawesi Tenggara.
Satu marker = satu tampilan AR. Urutan index di bawah **harus sama** dengan
urutan gambar saat kompilasi dan dengan `src/features/ar/services/targetRegistry.js`:

| Index | Gambar marker (dicetak) | Yang muncul saat discan          |
| ----- | ----------------------- | -------------------------------- |
| 0     | `marker-seruling.png`   | Model 3D + nama alat musik       |
| 1     | `marker-gelombang.png`  | Konsep bunyi (gelombang) + audio |
| 2     | `marker-video.png`      | Video memainkan                  |

`marker-gelombang.jpeg` adalah **foto asli** yang dipakai di dalam kartu
`marker-gelombang.png`. Foto polosnya sendiri hampir tidak bisa dilacak MindAR
(titik fiturnya terlalu sedikit, hanya terdeteksi kalau gambar memenuhi layar
dan benar-benar lurus), jadi yang **dicetak dan dikompilasi adalah versi kartu
`.png`**, bukan `.jpeg`-nya.

`targets.mind` di folder ini sudah berisi ketiga marker tersebut, jadi normalnya
tidak perlu kompilasi ulang.

## Kompilasi ulang (kalau marker diganti)

1. Timpa file gambar di folder ini (**pertahankan nama file**), atau ganti
   daftarnya di `public/compile.html` + `targetRegistry.js` agar tetap sinkron.
2. Jalankan `npm run dev`, buka **http://localhost:5173/compile.html**
3. Klik **"Kompilasi 3 marker proyek → targets.mind"**, tunggu 100%.
4. Simpan / pindahkan hasilnya ke **`public/assets/ar/targets.mind`**.

> Kompilasi MindAR butuh browser (TensorFlow.js), karena itu dijalankan lewat
> halaman `/compile.html`. Alternatif: MindAR Image Target Compiler →
> https://hiukim.github.io/mind-ar-js-doc/tools/compile/

## Tips agar tracking stabil

- Cetak marker cukup besar (minimal ± 10 cm) dan tidak mengilap.
- Pencahayaan rata, seluruh gambar terlihat kamera, kamera jangan terlalu jauh.
- Marker dengan banyak detail/kontras (teks, bingkai, garis tegas) jauh lebih
  mudah dilacak daripada foto objek polos di atas latar kosong. Kalau mau
  mengganti marker, pakai gambar bergaya kartu seperti `marker-gelombang.png`.
- `target-suling.png` adalah target uji bawaan lama; tidak dipakai lagi oleh
  `targets.mind` saat ini.
