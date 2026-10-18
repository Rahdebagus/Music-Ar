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
| 1     | `marker-gelombang.jpeg` | Konsep bunyi (gelombang) + audio |
| 2     | `marker-video.png`      | Video memainkan                  |

### Catatan tracking untuk `marker-gelombang.jpeg`

Foto ini objek mulus di atas latar hampir polos, jadi titik fitur yang bisa
dipakai MindAR sedikit (9 dan 4 titik tracking, dibanding 24/17 pada
`marker-seruling.png`). Hasil uji pencocokan: dari 5 variasi jarak/kemiringan,
hanya cocok saat gambar **memenuhi layar dan dipegang lurus**.

Cara memakainya: cetak besar, dekatkan kamera sampai gambar hampir memenuhi
layar, dan jaga HP sejajar dengan kertas. Kalau mau yang lebih mudah dilacak,
pakai gambar bergaya kartu (foto + teks + bingkai) — contohnya ada di
`public/marker-gelombang.png`; tinggal pindahkan ke folder ini, ganti nama file
di `targetRegistry.js` + `compile.html`, lalu kompilasi ulang.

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
  mengganti marker, pakai gambar bergaya kartu (foto + teks + bingkai).
- `target-suling.png` adalah target uji bawaan lama; tidak dipakai lagi oleh
  `targets.mind` saat ini.
