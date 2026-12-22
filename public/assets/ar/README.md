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

| Index | Gambar marker (**ini yang dicetak**) | Yang muncul saat discan          |
| ----- | ------------------------------------ | -------------------------------- |
| 0     | `marker-seruling-kartu.png`          | Model 3D + nama alat musik       |
| 1     | `marker-gelombang-kartu.png`         | Infografis resonansi bambu (bergerak) + audio |
| 2     | `marker-video.png`                   | Video memainkan                  |

### Kenapa pakai versi kartu

`marker-seruling.png` dan `marker-gelombang.jpeg` adalah **foto asli** yang
dipakai di dalam kartu — keduanya tetap disimpan di folder ini sebagai sumber
gambar, tapi bukan itu yang dicetak.

Foto polos (objek mulus di atas latar hampir kosong) sulit dilacak MindAR
karena titik fiturnya sedikit. Dengan ditambahi bingkai, judul, dan teks,
titik tracking-nya naik banyak:

| Gambar                       | Titik tracking |
| ---------------------------- | -------------- |
| `marker-gelombang.jpeg`      | 9 / 4          |
| `marker-gelombang-kartu.png` | 19 / 14        |
| `marker-seruling.png`        | 24 / 17        |
| `marker-seruling-kartu.png`  | 28 / 25        |

Kartunya dibuat potret 1000x1400 karena model 3D diskalakan terhadap **lebar**
marker; marker yang lebih tinggi daripada lebarnya membuat model tetap berada
di dalam area cetak.

### Kenapa layout kedua kartu sengaja dibuat berbeda

Versi pertama memakai layout yang sama untuk kedua kartu (hanya beda warna,
judul, dan foto). Hasilnya kartu gelombang **terbaca sebagai marker seruling**
pada 3 dari 7 variasi framing — bagi MindAR keduanya terlalu mirip. Karena itu
sekarang tata letaknya dibedakan: kartu 1 judul di atas + strip blok hitam
vertikal di kiri, kartu 2 judul di bawah + angka besar berongga + garis
gelombang + strip blok horizontal. Pola blok hitamnya pun berbeda untuk tiap
kartu.

Kalau nanti menambah marker baru, jangan menyalin layout kartu yang sudah ada —
ubah susunannya, lalu uji ulang supaya tidak saling tertukar.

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

## Infografis resonansi (marker gelombang)

`resonansi-bambu.png` adalah gambar "Prinsip Resonansi pada Bambu" dari
klien yang tampil di atas marker gelombang. File ini PNG **berlatar
transparan**, jadi di AR hanya gambarnya yang menutupi marker, tanpa kotak
latar. **Busur gelombang bunyi di ujung
terbuka sudah dihapus dari file ini** karena busurnya digambar bergerak oleh
kode (`src/features/ar/wave/resonanceAnimation.js`), bersama aliran tiupan
dan gelombang stasioner di dalam bambu. Kalau gambarnya diganti, posisi
animasi (koordinat piksel di file .js itu) harus disesuaikan juga.
