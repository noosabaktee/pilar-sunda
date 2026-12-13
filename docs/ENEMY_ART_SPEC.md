# Spesifikasi gambar musuh dan NPC Adventure

Dokumen ini adalah pesanan gambar untuk musuh dan warga (NPC) di Prolog dan Babak I. Semua gambar ini sekarang masih **pinjaman**: musuh dan warga memakai kostum Zeus atau Prabu yang diberi warna lain (lihat `content/adventure.json`, kolom `skinId`, `tint`, dan `art: "placeholder"`). Begitu gambar baru masuk ke folder yang disebut di bawah, kodenya akan disambungkan (lihat bagian 7).

> **Status (13 Desember 2026):** atas permintaan pengguna, semua tokoh di dokumen ini tidak dipesan ke Astra, melainkan digambar lewat kode oleh `tools/draw_story_cast.py` (boneka berangka dengan bayangan volume dan ramp warna yang dikalibrasi dari sprite Prabu, tanpa gambar acuan): keempat musuh di bagian 4 dan warga di bagian 5 (ibu pedagang, pemuda, punggawa, juru tani, serta tiga warga kerumunan). Efek anak panah dan notifikasi ponsel dibuat oleh `tools/draw_story_fx.py`. Semuanya mengikuti format dan daftar pose di dokumen ini dan sudah dipakai di game. Persetujuan pengguna atas tampilannya masih ditunggu. Jika suatu saat gambar dari alat lain dipakai, simpan di folder yang sama lalu hapus `drawn.json` tokoh itu, agar `tools/pack_fighters.py` tidak lagi memaksakan satu tinggi badan.
>
> **Babak II (13 Desember 2026):** dengan cara yang sama, `tools/draw_story_cast.py` menggambar Nyi Sekar (`references/sekar/`, petarung khusus cerita), Serdadu Kompeni (`zeus:serdadu-kompeni`, seragam khaki polos tanpa lambang, senapan; pelurunya dari `tools/draw_story_fx.py`), Kapten Vos (`prabu:kapten-vos`, seragam perwira rekaan tanpa lambang, sabel dan pistol), serta warga Jang Seuneu dan Pejuang. Semuanya **gambar sementara**: pengguna meminta Astra memolesnya nanti, dengan format dan daftar pose yang sama seperti di dokumen ini.

Gaya acuannya adalah sheet yang sudah ada, terutama `references/prabu/senapati/`. Lampirkan sheet itu ke Astra sebagai **acuan gaya**, bukan acuan wajah.

---

## 1. Daftar pesanan dan prioritas

| Prioritas | Tokoh | Jenis | Gerak dipinjam dari | Folder tujuan |
| --- | --- | --- | --- | --- |
| 1 | **Admin Judol** | Musuh, tampil di Prolog dan Babak III | Zeus | `references/zeus/admin-judol/` |
| 1 | **Senapati Kalamerta** | Bos Babak I | Prabu | `references/prabu/senapati-kalamerta/` |
| 2 | **Prajurit Kala** | Anak buah Babak I | Prabu | `references/prabu/prajurit-kala/` |
| 2 | **Pemanah Kala** | Anak buah Babak I | Zeus | `references/zeus/pemanah-kala/` |
| 3 | Ibu pedagang, Pemuda, Punggawa, Juru tani | NPC lembur | (tidak bertarung) | `references/npc/<id>/` |

Prajurit Kala dan Pemanah Kala adalah **bayangan** (Jurig Kala). Di layar mereka tetap diberi tint gelap oleh kode, jadi yang paling penting adalah **siluetnya**: bentuk kepala, senjata di punggung, dan potongan baju harus terbaca walau gambarnya digelapkan. Kalau waktunya terbatas, keduanya boleh tetap memakai recolor seperti sekarang, karena memang begitu rencana awal di `docs/ADVENTURE_STORY.md`.

---

## 2. Aturan teknis (wajib, sama dengan petarung)

Setiap musuh membutuhkan **4 file** di folder tujuannya:

| File | Ukuran | Isi |
| --- | --- | --- |
| `motion.png` | 1536×1024 | 12 pose gerak dan reaksi |
| `normal.png` | 1536×1024 | 12 pose serangan dasar (6 pasang) |
| `special.png` | 1536×1024 | 12 pose jurus (6 pasang) |
| `selection-chest.png` | sekitar 1400×1100 | Potret dada ke atas, menghadap ke kanan |

Aturan untuk ketiga sheet pose:

1. **Latar transparan penuh.** Bukan putih, bukan abu-abu, bukan kotak-kotak "transparan" yang tergambar. Packer membuang piksel dengan alpha di bawah sekitar 70%, jadi bayangan tipis atau kabut akan hilang atau menjadi kotor.
2. **Grid 4 kolom × 3 baris**, satu pose per sel, dibaca dari kiri ke kanan lalu ke bawah. Ukuran sel 384×341 piksel.
3. **Tidak boleh ada tangan, kaki, atau senjata yang melewati batas sel.** Packer memotong tepat di garis sel. Ini yang dulu harus diakali untuk kostum Linmas, jadi beri ruang kosong di setiap sisi.
4. **Semua pose menghadap ke KANAN**, sudut pandang samping tiga perempat yang sama seperti sheet Prabu.
5. **Seluruh badan terlihat**, termasuk kaki dan tangan. Kaki berpijak pada garis dasar yang sama di setiap sel (kecuali pose melompat, jatuh, dan berbaring).
6. **Skala badan sama di ke-12 pose.** Tinggi akhir di layar diatur oleh packer per pose, jadi tokoh yang lebih besar (misalnya Senapati) dibuat terlihat besar lewat **bahu, baju zirah, dan sikap badan**, bukan lewat ukuran gambar.
7. **Tanpa teks, angka, logo, bingkai sel, lantai, bayangan di tanah, garis gerak, atau efek** (petir, cahaya, debu, panah terbang). Efek dibuat terpisah.
8. Gaya **pixel art arcade 1990-an** buatan tangan: tepi tajam, palet terbatas yang konsisten, tanpa anti-aliasing atau tepi yang dihaluskan. Ukuran gugus piksel seperti sheet Prabu.

Aturan isi (dari `AGENTS.md`):

- Semua tokoh **rekaan**. Wajah tidak boleh meniru orang nyata.
- Tanpa merek, logo, lambang partai, lambang negara, atau insignia militer dan kepolisian yang nyata.
- Admin Judol tidak boleh menampilkan nama atau logo situs judi yang nyata. Cukup simbol umum seperti koin atau ceri.
- Jangan memakai gambar stok, gambar ber-watermark, atau sprite dari game lain sebagai acuan.

---

## 3. Isi setiap sheet

Urutan sel tidak boleh berubah, karena packer membaca nomor sel untuk menyusun animasi.

### 3.1 `motion.png` (sama untuk semua musuh)

| Sel | Animasi | Pose |
| --- | --- | --- |
| 1 | idle, walk | Kuda-kuda siap, tumit belakang sedikit terangkat |
| 2 | walk, lompat awal | Langkah tengah, kaki menyilang, lutut terangkat |
| 3 | walk | Langkah panjang ke depan |
| 4 | dash | Menerjang rendah ke kanan, badan condong |
| 5 | crouch | Jongkok bertahan |
| 6 | jump | Melompat, kedua lutut ditekuk |
| 7 | block | Berdiri, kedua lengan bawah diangkat menangkis |
| 8 | hit | Terdorong ke belakang karena kena pukul |
| 9 | knockdown | Jatuh miring ke belakang |
| 10 | knockdown, defeat | Terbaring telentang, **kepala di KIRI** |
| 11 | getup | Bangkit dari satu lutut |
| 12 | victory | Pose menang (berbeda per tokoh, lihat bagian 4) |

### 3.2 `normal.png` (pasangan ancang-ancang lalu kena)

| Sel | Serangan | Pose |
| --- | --- | --- |
| 1–2 | Ringan (light) | Ancang-ancang pukulan cepat, lalu pukulan pendek ke kanan |
| 3–4 | Sedang (medium) | Berat badan di kaki belakang, lalu pukulan atau telapak lurus ke kanan |
| 5–6 | Berat (heavy) | Lutut ditarik, lalu tendangan samping tinggi ke kanan |
| 7–8 | Bawah (low) | Turun rendah, lalu sapuan kaki dekat lantai |
| 9–10 | Udara (air) | Di udara dengan lutut ditekuk, lalu tendangan terbang mendatar |
| 11–12 | Bantingan (throw) | Kedua tangan meraih ke depan, lalu gerak akhir bantingan bahu (lawan tidak digambar) |

### 3.3 `special.png` (pasangan per jurus)

Isi `special.png` berbeda untuk musuh Zeus dan musuh Prabu, karena jurusnya mengikuti petarung yang dipinjam. Penjelasan per tokoh ada di bagian 4.

| Sel | Musuh berbasis Zeus | Musuh berbasis Prabu |
| --- | --- | --- |
| 1–2 | Jurus 1: tembakan mendatar (proyektil) | Jurus 1: maju sambil memukul |
| 3–4 | Jurus 2: hentakan ke tanah | Jurus 2: serangan jangkauan panjang |
| 5–6 | Jurus 3: serangan naik (anti-udara) | Jurus 3: tiga serangan beruntun |
| 7–8 | Jurus 4: membidik, lalu serangan jatuh dari atas | Jurus 4: sikap menambah kekuatan (buff) |
| 9–10 | Jurus 5: sikap menambah kekuatan (buff) | Jurus 5: hentakan ke tanah dengan aba-aba |
| 11–12 | Super: ancang-ancang rendah, lalu lepasan besar | Super: ancang-ancang rendah, lalu serangan besar ke depan |

---

## 4. Desain per tokoh

### 4.1 Admin Judol (berbasis Zeus)

**Peran:** penghasut di balik layar ponsel. Musuh komedik yang selalu kabur. Tidak menakutkan, lebih banyak sombong dan licik.

**Desain:**
- Laki-laki muda rekaan, badan kurus, sikap petantang-petenteng, senyum licik.
- Hoodie kebesaran warna ungu neon (sejalan dengan tint `#e29cff` yang dipakai sekarang) dengan motif koin dan ceri sederhana, **tanpa tulisan**.
- Topi dipakai terbalik, kacamata hitam kecil, kalung tali panjang (lanyard) tanpa kartu bertulisan.
- Celana jogger gelap dan sepatu kets putih polos, tanpa logo merek.
- Ponsel di tangan kanan adalah ciri khasnya. Layarnya hanya cahaya polos, tanpa tulisan.

**Ponsel:** dipegang di sel `motion` 12 dan di jurus 1, 3, dan 4. Di pose lain ponsel masuk saku agar tangan bebas dan siklus jalan tidak berkedip.

| Sel `special` | Pose |
| --- | --- |
| 1–2 | Menarik ponsel ke belakang, lalu menyodorkan ponsel lurus ke kanan seperti melempar notifikasi |
| 3–4 | Berjongkok, lalu kedua telapak menghantam tanah (efek koin dibuat terpisah) |
| 5–6 | Jongkok, lalu melompat dengan tinju naik serong ke kanan, ponsel di tangan satunya |
| 7–8 | Mengangkat ponsel seperti membidik, lalu menunjuk ke bawah dengan gaya memerintah |
| 9–10 | Menggosok kedua tangan dengan rakus, lalu berjoget sombong dengan kedua tangan terbuka |
| 11–12 | Merunduk dengan kedua tangan rapat, lalu melempar kedua tangan ke depan sambil berteriak |

**Pose menang (`motion` sel 12):** tertawa terbahak, satu tangan memegang perut, tangan lain mengacungkan ponsel.

**Potret:** muka licik menyeringai, kacamata turun sedikit, cahaya layar ponsel di dagu.

### 4.2 Senapati Kalamerta (berbasis Prabu)

**Peran:** panglima sebuah kerajaan rekaan yang dihasut Sang Kala agar merebut tanah Pakuan. Gagah, keras, dan penuh amarah. Ia bukan orang jahat sejak awal.

**Desain:**
- Laki-laki dewasa rekaan, sekitar 40 tahun, badan besar dan bahu lebar, kumis tebal, rambut panjang diikat.
- Iket batik warna nila gelap dengan ujung tegak.
- Baju zirah sisik perunggu kusam di bahu dan dada, kain dalam merah bata gelap, sabuk kain lebar.
- Keris bersarung di pinggang, **tidak pernah dicabut**, supaya tangan tetap bebas untuk jurus.
- Celana pangsi gelap dan pelindung betis kulit.
- Warna utama perunggu, merah bata, dan nila. Hindari merah marun dan emas terang milik Prabu agar keduanya mudah dibedakan.

**Fase kerasukan** di ronde terakhir tidak membutuhkan gambar baru. Kode memberi tint ungu gelap (`#5a3f6e`) dan efek.

| Sel `special` | Pose |
| --- | --- |
| 1–2 | Bahu diturunkan, lalu menerjang dengan bahu dan telapak ke depan |
| 3–4 | Kuda-kuda lebar, lalu telapak terdorong sejauh mungkin ke kanan |
| 5–6 | Lengan bawah menyilang siap memukul, lalu pukulan ganda cepat ke depan |
| 7–8 | Berdiri tegak menarik napas, lalu mengangkat kedua tangan, dada membusung |
| 9–10 | Mengangkat satu kaki tinggi, lalu menghentak bumi dengan kaki dan kepalan |
| 11–12 | Merunduk dengan tangan mencakar, lalu sapuan lebar kedua lengan ke kanan |

**Pose menang:** kedua tangan di pinggang, dagu terangkat, menatap rendah.

**Potret:** tatapan tajam dan marah, alis bertaut, zirah sisik terlihat di bahu.

### 4.3 Prajurit Kala (berbasis Prabu)

**Peran:** prajurit perbatasan yang menjadi bayangan Kala. Di layar akan digelapkan oleh tint `#56506e`.

**Desain:**
- Prajurit muda rekaan, badan sedang dan ramping.
- Ikat kepala kain dengan ujung panjang yang berkibar (siluet khas).
- Rompi kulit tanpa lengan, kain sarung pendek di atas lutut, celana pangsi, kaki telanjang.
- **Tombak di punggung**, ujungnya mencuat di atas bahu kiri (siluet khas).
- Warna dasar cokelat tanah dan abu kebiruan, supaya tetap terbaca setelah digelapkan.

**Tombak:** hanya dipegang di jurus 2 (sel `special` 3–4). Di semua pose lain tombak tetap di punggung.

| Sel `special` | Pose |
| --- | --- |
| 1–2 | Kuda-kuda rendah, lalu melangkah maju dengan telapak terdorong |
| 3–4 | Menarik tombak dari punggung ke posisi siap, lalu menusukkan tombak lurus ke kanan dengan lengan terentang |
| 5–6 | Lengan menyilang, lalu tiga pukulan cepat (gambar pukulan terakhir) |
| 7–8 | Berdiri tegak dengan tangan terkatup di dada, lalu kedua tangan terbuka tinggi |
| 9–10 | Satu kaki terangkat, lalu menghentak tanah dengan telapak |
| 11–12 | Merunduk dengan tangan cakar, lalu menerjang dengan kedua lengan menyapu ke kanan |

**Pose menang:** mengacungkan kepalan ke atas sambil berteriak.

**Potret:** wajah muda yang keras, mata kosong seperti terhipnotis.

### 4.4 Pemanah Kala (berbasis Zeus)

**Peran:** pemanah bayangan dari Leuweung Sagara. Di ujian Babak I pemain harus menang tanpa kena tiga panah. Di layar akan digelapkan oleh tint `#7f8f76`.

**Desain:**
- Pemburu hutan rekaan, badan ramping dan liat.
- Tudung kain hijau lumut dan selendang daun kering di bahu (siluet khas).
- Tabung anak panah dari bambu di punggung, ujung bulu panah terlihat di atas bahu.
- Busur bambu, dipegang di tangan kiri hanya di jurus 1 dan 4. Di pose lain busur tersampir menyilang di punggung.
- Baju kain kasar cokelat zaitun, pelindung lengan kulit, kaki dibebat kain.

| Sel `special` | Pose |
| --- | --- |
| 1–2 | Menarik tali busur mendatar ke arah kanan, lalu melepas (busur masih terangkat, tangan kanan terbuka di belakang). **Anak panah terbang tidak digambar.** |
| 3–4 | Berlutut satu kaki, lalu menancapkan telapak ke tanah |
| 5–6 | Jongkok, lalu melompat dengan lutut dan telapak naik serong ke kanan |
| 7–8 | Membidik ke langit dengan busur serong ke atas, lalu melepas ke atas (hujan panah jatuh di tempat yang dibidik) |
| 9–10 | Berdiri diam memusatkan napas, lalu merentangkan kedua lengan |
| 11–12 | Merunduk rendah, lalu menerjang ke depan dengan kedua tangan |

**Pose menang:** berdiri menyamping, busur diturunkan, tangan satunya menarik anak panah dari tabung.

**Potret:** sebagian wajah tertutup tudung, satu mata tajam terlihat.

**Efek tambahan (gambar kecil terpisah):** satu anak panah terbang mendatar, sekitar 48×12 piksel, menghadap kanan, latar transparan. Simpan sebagai `references/zeus/pemanah-kala/arrow.png`.

---

## 5. NPC lembur (lebih ringan)

NPC tidak bertarung, jadi cukup **satu sheet 12 pose** dengan format yang sama (1536×1024, 4×3, transparan, menghadap kanan) ditambah **satu potret dada**. Simpan di `references/npc/<id>/npc.png` dan `references/npc/<id>/selection-chest.png`.

| Sel | Pose |
| --- | --- |
| 1 | Diam berdiri |
| 2 | Melangkah, kaki kiri di depan |
| 3 | Melangkah, kaki kanan di depan |
| 4 | Bicara, satu tangan terangkat setinggi dada |
| 5 | Menunjuk ke kanan |
| 6 | Terkejut, kedua tangan terangkat |
| 7 | Sedih atau cemas, kepala tertunduk |
| 8 | Senang, tersenyum lebar |
| 9 | Menatap ponsel (khusus warga kota; tokoh Babak I menatap ke bawah saja) |
| 10 | Membungkuk hormat |
| 11 | Duduk bersila atau jongkok |
| 12 | Melambai |

| ID | Tokoh | Zaman | Desain |
| --- | --- | --- | --- |
| `ibu` | Ibu pedagang | Kini | Ibu paruh baya, kerudung sederhana, kebaya kerja, kain batik, celemek pedagang. |
| `pemuda` | Pemuda | Kini | Pemuda kurus, kaus polos tanpa tulisan, kemeja flanel terbuka, celana pendek, sandal jepit. Raut lesu. |
| `punggawa` | Punggawa | Babak I | Abdi karaton rekaan: iket, baju takwa sederhana, kain samping. Bukan prajurit, tidak membawa senjata. |
| `petani` | Juru tani | Babak I | Petani tua: caping, baju pangsi hitam, celana digulung, kaki telanjang. |

---

## 6. Templat prompt untuk Astra

Prompt ditulis dalam bahasa Inggris karena alat gambar biasanya lebih patuh. Gabungkan **A + B + C** untuk satu sheet. Lampirkan potret tokoh (`selection-chest.png`) sebagai acuan wajah setelah potret itu disetujui, dan sheet Prabu yang sejenis sebagai acuan gaya.

**Urutan kerja:** buat potret dulu. Setelah potret disetujui, buat `motion`, lalu `normal`, lalu `special`, dengan potret dan `motion` yang sudah jadi sebagai acuan. Dengan urutan ini wajah dan baju tetap konsisten di semua sheet.

### A. Aturan bersama (tempel di setiap sheet)

```
Professional side-view 2D fighting game KEY POSE ATLAS of ONE original fictional character.
Canvas 1536x1024, LANDSCAPE, fully TRANSPARENT background.
EXACTLY four columns by three rows: twelve equal cells, one complete full-body sprite per cell,
read left to right, top to bottom. Every pose faces the screen RIGHT, same near three-quarter
side view, same body scale in every cell, feet on a shared invisible baseline.
Leave generous empty padding inside every cell: no hand, foot, weapon or cloth may cross a cell edge.
Hand-pixelled 1990s arcade sprite style, crisp hard-edged pixel clusters, limited consistent
palette, no anti-aliasing, no smoothing. Match the pixel density and shading of the attached
style reference sheet.
No text, no numbers, no logos, no cell borders, no floor, no ground shadows, no motion trails,
no glow, no lightning, no projectiles, no effects. Nobody else in the image.
```

### B. Deskripsi tokoh (pilih satu)

```
ADMIN JUDOL: skinny young man, smug sly grin, oversized neon purple hoodie with a simple
coin-and-cherry pattern and no lettering, backwards cap, small dark sunglasses, plain lanyard
with no card, dark joggers, plain white sneakers without logos, a smartphone with a plain
glowing screen in his right hand where the pose list says so.
```

```
SENAPATI KALAMERTA: powerful fictional Sundanese-inspired war general around forty, broad
shoulders, thick moustache, long tied hair, dark indigo batik head cloth with upright tip,
dull bronze scale armour on shoulders and chest over dark brick-red cloth, wide cloth belt,
sheathed kris at the waist never drawn, dark loose trousers, leather shin guards, stern angry face.
```

```
PRAJURIT KALA: lean young fictional border soldier, head cloth with long trailing tails,
sleeveless leather vest, short sarong above the knee over loose trousers, bare feet,
a spear strapped diagonally across the back with its blade above the left shoulder.
Earth brown and blue-grey palette. Strong readable silhouette.
```

```
PEMANAH KALA: lean wiry fictional forest hunter, moss green cloth hood, mantle of dry leaves
over the shoulders, bamboo arrow quiver on the back with fletching above the shoulder,
olive brown rough cloth tunic, leather arm guards, cloth-wrapped feet, a bamboo bow slung
across the back unless the pose list says it is in hand. Strong readable silhouette.
```

### C. Daftar pose (pilih satu sheet)

```
MOTION SHEET. Row 1: (1) ready guard stance, rear heel lifted, (2) passing step with legs
crossing and knee lifted, (3) long reaching step forward, (4) very low forward dash leaning right.
Row 2: (1) crouched defensive pose, (2) jump with both knees tucked, (3) standing with forearms
raised blocking, (4) recoiling backwards from a hit.
Row 3: (1) falling diagonally backward, (2) lying flat on the back with the head to the LEFT,
(3) getting up from one knee, (4) [VICTORY POSE FROM SECTION 4].
```

```
NORMAL SHEET. Row 1: (1) light jab startup, (2) fast short jab to the right, (3) medium strike
with weight on the rear foot, (4) straight palm or cross fully extended right.
Row 2: (1) chambering a heavy side kick, (2) fully extended high side kick to the right,
(3) dropping low to wind up a sweep, (4) deep crouched long leg sweep close to the floor.
Row 3: (1) airborne with knee tucked, (2) flying horizontal kick toward the right,
(3) both arms reaching forward to grab, (4) shoulder throw follow-through, nobody else shown.
```

```
SPECIAL SHEET. [Tulis 12 pose dari tabel "Sel special" tokoh itu di bagian 4, dalam bahasa
Inggris, dengan format yang sama: Row 1: (1) ..., (2) ..., (3) ..., (4) ...]
Empty hands unless the pose list names the prop. No effects drawn.
```

```
PORTRAIT. Chest-up portrait of the same character facing RIGHT in three-quarter view, about
1400x1100, transparent background, same pixel art style and palette as the sprite sheets,
expressive face, no text, no frame.
```

---

## 7. Setelah gambar masuk

Pekerjaan kode yang akan dilakukan setelah file ada di folder tujuan (belum dikerjakan):

1. Menambah kostum **khusus cerita** di `content/skins.json` (misalnya `zeus:admin-judol`) dengan penanda agar tidak muncul di toko dan layar pilih karakter, lalu mengubah `skinId` dan `art` musuh di `content/adventure.json`.
2. Menjalankan `tools/pack_fighters.py` untuk memotong sheet menjadi 24 animasi, lalu `npm run validate:assets`.
3. Membuat packer kecil untuk sheet NPC dan menyambungkannya ke lembur.
4. Menambah efek anak panah untuk Pemanah Kala dan efek notifikasi ponsel untuk Admin Judol.
5. Menghapus tint pinjaman, kecuali tint bayangan Prajurit dan Pemanah Kala.
6. Mencatat asal gambar (alat, tanggal, prompt) di `references/ART_LOG.md`, sama seperti kostum lain.

## 8. Daftar periksa sebelum menyerahkan

- [ ] Latar benar-benar transparan (cek di editor gambar, bukan dari tampilan pratinjau).
- [ ] 12 pose berbeda, urutan sesuai tabel, semua menghadap kanan.
- [ ] Tidak ada bagian badan atau senjata yang melewati garis sel.
- [ ] Wajah, baju, dan warna sama di ketiga sheet dan potret.
- [ ] Tidak ada teks, angka, logo, atau insignia nyata.
- [ ] Pose `motion` sel 10 berbaring dengan kepala di kiri.
