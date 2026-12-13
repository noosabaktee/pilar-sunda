# Adventure — naskah alur "Lima Pilar"

Status: **Prolog dan Babak I dapat dimainkan sejak 12 Desember 2026, Babak II sejak 13 Desember 2026.** Babak III, Final dan Epilog masih rancangan. Dokumen ini tetap menjadi acuan isi `content/adventure.json` (adegan, dialog, musuh, kartu fakta, musik) dan daftar aset yang perlu dibuat. Musuh Fase 1 masih memakai sprite petarung lain yang diberi warna (placeholder). Rincian teknis dan hal yang belum selesai ada di `HANDOFF.md`.

Keputusan yang sudah disepakati (Desember 2026):
- Sistem: peta dunia, lembur side-scrolling, lalu duel 1 lawan 1 memakai combat core yang sudah ada.
- Struktur: prolog di zaman kiwari, lalu kilas balik ke Karajaan dan Kolonial, kemudian kembali ke Kiwari.
- Zeus membantu melawan Bandar Judol, tetapi **bukan sekutu**.
- Nada campuran. Yang dijadikan lelucon hanya pelaku dan ego Zeus. Korban, sejarah, dan kartu fakta selalu serius.
- Kartu fakta edukasi tampil setelah setiap bos.
- Semua nama tempat fiktif. Tidak ada kabupaten atau kota nyata yang disebut sebagai sarang masalah.

---

## 1. Rambu konten (wajib)

1. **Fiksi.** Layar pembuka menampilkan teks berikut:
   > *Kisah ini fiksi. Tokoh yang terinspirasi orang nyata tidak menggambarkan ucapan, tindakan, atau kebijakan aslinya. Permainan ini tidak berkaitan dengan kampanye atau partai politik mana pun.*
2. **KDM** adalah gubernur yang sedang menjabat. Karena itu tidak boleh ada pemilu, ajakan memilih, slogan, logo, nama program pemerintah, atau klaim dukungan. Sebelum rilis publik, minta izin dari pihak KDM (lihat `AGENTS.md` dan `docs/CHARACTER_LIKENESS.md`).
3. **Semua penjahat adalah arketipe rekaan.** Tidak memakai nama orang, ormas, perusahaan, situs judi, atau lembaga nyata. Tidak memakai seragam atau insignia aparat yang nyata.
4. **Korban diselamatkan, tidak dipukuli.** Warga yang terjerat dibebaskan dari pengaruh *Jurig Kala*. Duelnya melawan bayangan yang merasukinya, lalu warga itu sadar.
5. **Narkoba, miras, dan judi tidak boleh terlihat menyenangkan.** Tidak menyebut nama obat secara detail. Efek dan akibatnya selalu merugikan. **Tidak ada mekanik mirip judi**: tidak ada slot, gacha, atau undian yang memberi koin.
6. **Sejarah** diperlakukan dengan hormat: tanpa darah dan tanpa kekejaman. Tokoh Babak II fiktif tetapi **terinspirasi** sejarah, bukan penggambaran pahlawan nyata.
7. **Angka di kartu fakta** wajib memakai sumber resmi beserta tahunnya, dan diperiksa ulang sebelum rilis.

---

## 2. Premis

Sejak zaman karuhun, Tatar Pasundan ditopang **Lima Pilar**, yaitu lima sifat ideal urang Sunda:

| Pilar | Makna | Lawannya |
| --- | --- | --- |
| **Cageur** | sehat lahir dan batin | kecanduan |
| **Bageur** | baik dan peduli sesama serta alam | perusakan dan pemerasan |
| **Bener** | jujur dan lurus | korupsi dan pungli |
| **Pinter** | cerdas, tidak mudah ditipu | hasutan dan jerat utang |
| **Singer** | sigap dan berani berbuat baik | kekerasan tanpa arah |

**Sang Kala** adalah wujud *keserakahan*. "Kala" berarti waktu sekaligus raksasa pemangsa. Ia hidup dari keserakahan manusia di setiap zaman: mengadu domba kerajaan, menunggangi penjajahan, lalu kini bersembunyi di balik layar ponsel. Pengaruhnya berbentuk **Jurig Kala**, bayangan yang merasuki orang lemah lalu menjadikannya anak buah.

---

## 3. Tokoh

### Pahlawan

| Tokoh | Zaman | Peran | Status aset |
| --- | --- | --- | --- |
| **Prabu Siliwangi** | Karajaan | Pemeran Babak I. Ia menanam Lima Pilar dan menitipkan *wangsit*. | Sudah ada |
| **Nyi Sekar** | Kolonial (1946) | Pemeran Babak II. Anggota laskar wanita rekaan yang terinspirasi LASWI. Bersenjata bambu runcing dan kujang kecil, cepat, jangkauan menengah. Super *Api Parahyangan*. | **Baru** |
| **Jang Seuneu** | Kolonial (1946) | Rekan cerita (NPC). Pemuda nekat penyabot gudang mesiu, terinspirasi pemuda Bandung Lautan Api. | Baru, cukup potret dan sprite NPC |
| **KDM** | Kiwari | Pemeran prolog dan Babak III. Penjaga Pasundan masa kini. | Sudah ada |
| **Nini Sekar** | Kiwari | Nyi Sekar di usia senja. Memberi wejangan, sekaligus bos rahasia. | Baru, bisa memakai variasi sprite Nyi Sekar |
| **Zeus** | Kiwari | Rival yang hanya membantu di bab Bandar Judol. | Sudah ada |

### Musuh

| Babak | Musuh | Peran | Status aset |
| --- | --- | --- | --- |
| I | **Prajurit Kala** (tombak) dan **Pemanah Kala** | Anak buah | Bayangan, recolor dari petarung yang ada |
| I | **Senapati Kalamerta** | Bos. Panglima kerajaan rekaan yang dihasut Sang Kala. | Baru |
| II | **Serdadu Kompeni** (senapan) | Anak buah. Menembak dari jauh, memakai sistem proyektil. | Baru |
| II | **Kapten Vos** | Bos. Perwira rekaan dengan pistol dan sabel. | Baru |
| III | **Admin Judol** | Musuh berulang dan komedik, selalu kabur | Baru |
| III | **Mang Tagih** | Bos pilar Pinter (pinjol) | Baru |
| III | **Raja Jalanan** | Bos pilar Singer (geng motor) | Baru |
| III | **Si Racik**, **Si Kapsul** | Letnan dan bos pilar Cageur (oplosan, pil koplo) | Baru |
| III | **Raja Runtah**, **Juragan Galian**, **Agen Janji Manis** | Letnan, bos, dan titik opsional pilar Bageur | Baru |
| III | **Kang Palak**, **Pejabat Korup "Pak Markup"** | Letnan dan bos pilar Bener | Baru |
| III | **Bandar Judol** | Bos puncak sebelum final | Baru |
| Final | **Sang Kala** | Bos akhir dengan tiga wujud, satu per zaman | Baru |

Anak buah di Babak III adalah **Jurig Kala**: siluet gelap hasil recolor otomatis dari sprite yang sudah ada. Dengan begitu biaya gambar tetap kecil, dan ceritanya tetap konsisten: yang dipukul bayangannya, bukan warganya.

---

## 4. Peta tempat (fiktif)

| Tempat | Zaman | Isi |
| --- | --- | --- |
| **Karaton Pakuan Pasir** | Karajaan | Pusat kerajaan dan tempat Lima Pilar ditanam |
| **Leuweung Sagara** | Karajaan | Hutan larangan, rumah maung |
| **Kota Kembang** (1946) | Kolonial | Kota yang dibakar oleh warganya sendiri sebelum direbut |
| **Gudang Mesiu Dayeuh Wetan** | Kolonial | Sasaran sabotase Jang Seuneu |
| **Kota Kembang Anyar** | Kiwari | Kota yang sama di masa kini. Ada **Jalan Jang Seuneu** sebagai penghormatan. |
| **Gedong Jangkung** | Kiwari | Menara kaca markas Bandar Judol |
| **Gang Simpang Peuting** | Kiwari | Sarang Si Kapsul dan Si Racik |
| **Pasar Kaler** | Kiwari | Wilayah Kang Palak dan Mang Tagih |
| **Lembur Sisi Walungan** | Kiwari | Kampung di tepi Walungan Hideung, sungai yang tercemar |
| **Gunung Batu Rengat** | Kiwari | Tambang ilegal Juragan Galian |
| **Kampung Pangharepan** | Kiwari | Kampung asal calon pekerja migran |
| **Balai Agung** | Kiwari | Kantor pemerintahan rekaan |
| **Retakan Langit** | Final | Tempat ketiga zaman bertabrakan. Memakai arena Olympus. |

---

## 5. Alur per bab

Jenis titik di peta: **Lembur** (jelajah dan dialog), **Tarung** (duel biasa), **Ujian** (duel dengan syarat), **Rentetan** (beberapa lawan berturut-turut, HP tidak pulih), **Bos**, dan **Padepokan** (ganti petarung atau kostum).

Bintang: ★ menang, ★★ menang tanpa mengulang, ★★★ lulus ujian titik itu.

### PROLOG · "Layar yang Menyala" (Kiwari, KDM)

| # | Titik | Lawan | Inti |
| --- | --- | --- | --- |
| P1 | Lembur · Kota Kembang Anyar | — | KDM berjalan di pasar malam. Warga menatap ponsel, dan di layarnya ada notifikasi "BONUS NEW MEMBER". |
| P2 | Tarung (tutorial) | **Admin Judol** | Mengajarkan gerak, serangan, tangkis, dan jurus. |

**Adegan:**
> **Admin Judol:** "Kang, Kang! Daftar sekarang, deposit sepuluh ribu dapat seratus! Gacor, Kang, gacor!"
> **KDM:** "Sepuluh ribu dapat seratus? Nu kitu mah lain rejeki, éta jebakan."
> *(setelah menang)* **Admin Judol:** "Ini belum selesai! Bos besar di Gedong Jangkung sudah siap!" *(kabur)*

Penutup: langit retak dan **Sang Kala** menampakkan diri. Pilar Pinter di alun-alun retak. KDM tersungkur, lalu terdengar suara dari masa lalu: *"Ulah poho ka asal..."* Wangsit membawa pemain ke Babak I.

### BABAK I · "Pilar Ditanam" (Karajaan, Prabu Siliwangi)

| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| I-1 | Lembur · Karaton Pakuan Pasir | — | Para punggawa resah karena pasukan perbatasan tiba-tiba menyerang. |
| I-2 | Tarung | Prajurit Kala ×1 | — |
| I-3 | Ujian · Leuweung Sagara | Pemanah Kala | **Menang tanpa kena 3 panah** (mengajarkan menghindari proyektil) |
| I-4 | Rentetan | Prajurit Kala ×3 | HP tidak pulih |
| I-5 | Bos | **Senapati Kalamerta** | Ronde terakhir: Senapati dirasuki penuh oleh Sang Kala |

**Adegan kunci:**
> **Senapati Kalamerta:** "Tanah subur ini terlalu luas untuk satu raja. Bagilah, atau kurebut!"
> **Prabu Siliwangi:** "Tanah ieu lain milik raja. Raja ngan saukur ngajaga."
> *(setelah menang, Senapati sadar)* **Senapati:** "Ada bisikan di kepalaku... seperti lapar yang tidak pernah kenyang."

Penutup: Prabu menanam **Lima Pilar** dan menitipkan wangsit:
> *"Jaga lima pilar: cageur, bageur, bener, pinter, singer. Lamun hiji runtuh, nu séjén ngajaga. Di jaman naon waé, bakal aya nu nuluykeun."*

Pemain membuka kostum, galeri, dan pusaka **Kujang Pilar**.

### BABAK II · "Kota yang Dibakar Sendiri" (Kolonial 1946, Nyi Sekar)

| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| II-1 | Lembur · Kota Kembang (1946) | — | Para pejuang lelaki meragukan laskar perempuan: "Pulang saja, Nyi, ini urusan lelaki." |
| II-2 | Ujian | Serdadu Kompeni ×1 | **Dekati dan menangi dalam 40 detik.** Menembus tembakan dengan jangkauan bambu runcing. |
| II-3 | Rentetan | Serdadu Kompeni ×3 | Membuktikan diri di depan pasukan |
| II-4 | Lembur · Gudang Mesiu Dayeuh Wetan | — | Bertemu Jang Seuneu yang menyusun rencana sabotase |
| II-5 | Ujian (pengawalan) | Serdadu Kompeni ×2 | **Bertahan 45 detik** selama Jang Seuneu memasang sumbu |
| II-6 | Bos | **Kapten Vos** | Kota mulai dibakar warganya sendiri. Setelah bos kalah, muncul cutscene ledakan gudang dari kejauhan. |

**Yang dimainkan (13 Desember 2026):** Nyi Sekar menjadi petarung khusus cerita (`sekar`, kostum `sekar:default` "Laskar 1946"; tidak muncul di layar pilih, toko atau simpanan). Jurusnya: Tusuk Gancang, Sodok Awi, Sabet Awi, Sapuan Awi, Tumbak Luhur, Bantingan Laskar, Tumbak Kilat (236+L), Pager Awi (236+M), Hujan Tusukan (236+H), Semangat Laskar (214+L), Tangkis Awi (214+M) dan super Api Parahyangan. Arena: `kota-kembang-1946` (II-1 sampai II-3), `gudang-mesiu` (II-4, II-5) dan `kota-kembang-hurung` (II-6, kota yang terbakar). Penyesuaian dari tabel di atas, dicatat agar bisa ditinjau:

- **II-2:** syaratnya *menang dalam 90 detik* (bonus: 50 detik), bukan 40 detik, karena duelnya tetap dua ronde menang dan waktu dihitung dari semua ronde.
- **II-5:** satu Serdadu Kompeni pada tingkat bawaannya (*easy*), bukan dua, karena titik bertahan memakai satu ronde 45 detik. Bertahan sampai waktu habis dihitung menang berapa pun sisa HP; menang KO juga boleh. Banner akhirnya **BERTAHAN!**.
- **II-1 dan II-4** menambah warga opsional: pengungsi (kostum juru tani) dan seorang pejuang penjaga gudang. Pembuka bab menampilkan Nyi Sekar sendiri. Keraguan para pejuang lelaki disampaikan saat berbicara dengan pejuang di II-1, dan di II-3 pejuang itu berbalik mendukung Nyi Sekar.
- **Kapten Vos** dirasuki bayangan Sang Kala pada ronde terakhir, seperti Senapati, agar benang merah Sang Kala tetap terasa.
- **Kartu fakta** setelah Kapten Vos: Bandung Lautan Api, Maret 1946 (`bandung-lautan-api`, `verified: false`, tanpa angka). Sumbernya wajib dirujuk ke sumber resmi sebelum rilis.
- **Pusaka bab:** Kujang Sekar.

**Adegan kunci:**
> **Jang Seuneu:** "Lamun kota ieu kudu jadi lautan seuneu, mending urang nu ngaduruk, tibatan dipaké musuh."
> **Nyi Sekar:** "Jang, ulah nekat sorangan."
> **Jang Seuneu** *(nyengir)*: "Nekat mah ciri pamuda, Nyi. Nu penting arahna bener."
> **Kapten Vos:** "Kalian membakar rumah sendiri? Bodoh!"
> **Nyi Sekar:** "Rumah bisa dibangun deui. Kamerdékaan moal bisa dibeuli."

Penutup: nasib Jang Seuneu dibiarkan terbuka (ia hilang dalam ledakan) agar tetap hormat dan tidak sadis. Nyi Sekar memegang kujang yang bercahaya, tanda Pilar **Singer** dijaga lewat pengorbanan. Wangsit mengembalikan cerita ke Kiwari.

### BABAK III · "Lima Pilar Kiwari" (KDM)

KDM bangun membawa pelajaran dua zaman. Setiap bab memulihkan satu pilar. Urutan bab 1–5 boleh dipilih bebas di peta, lalu Gedong Jangkung terbuka setelah kelimanya selesai.

#### III-1 · Pilar Pinter — Pasar Kaler
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Lembur | — | Seorang ibu pedagang ditelepon puluhan kali oleh penagih. Kontak tetangganya ikut diteror. |
| 2 | Tarung | Jurig Kala | — |
| 3 | Bos | **Mang Tagih** | **Ujian: jangan biarkan *Bunga Berbunga* menumpuk 3 kali** (lepaskan diri atau tangkis) |

> **Mang Tagih:** "Utang dua juta, bunganya cuma... ya pokoknya banyak! Bayar hari ini atau saya telepon RT, RW, sampai mertua!"
> **KDM:** "Nu nginjeumkeun mah kuduna nulungan, lain ngajerat."

#### III-2 · Pilar Singer — Kota Kembang Anyar (malam)
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Lembur · Jalan Jang Seuneu | — | Ada prasasti kecil Jang Seuneu. **Nini Sekar** duduk di warung dekat situ. |
| 2 | Rentetan | Jurig Kala ×3 (anggota geng yang dirasuki) | — |
| 3 | Bos | **Raja Jalanan** | **Ujian: menang tanpa kena terjangan motor lebih dari 2 kali** |

> **Nini Sekar:** "Baheula, budak saumur manéhna ngorbankeun nyawa keur kota ieu. Ayeuna... wani ngan ka sasama."
> **Raja Jalanan:** "Jalan ini punya kami! Siapa yang lewat, bayar pakai nyali!"
> *(setelah menang)* Para anggota geng diajak berlatih silat di padepokan. Energi pemuda disalurkan, tidak dipadamkan.

#### III-3 · Pilar Cageur — Gang Simpang Peuting
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Lembur | — | Seorang pemuda lemas di pojok gang. Kakaknya meminta tolong. |
| 2 | Tarung | **Si Racik** (letnan) | Lemparan botol (proyektil) dan racun yang menguras HP perlahan |
| 3 | Bos | **Si Kapsul** | *Teler*: kontrol pemain terlambat beberapa frame selama efeknya aktif. **Ujian: menang tanpa terkena *Teler* lebih dari sekali.** |

> **Si Kapsul:** "Sekali coba nggak apa-apa, biar kuat begadang, biar berani..."
> **KDM:** "Nu kitu mah lain kuat. Éta ngajual awak ka nu ngajual pél."
> Penutup: pemuda itu diantar keluarganya ke tempat pemulihan. Fokus adegan pada harapan, bukan hukuman.

#### III-4 · Pilar Bageur — Lembur Sisi Walungan → Gunung Batu Rengat
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Lembur · Sisi Walungan | — | Sungai hitam, banjir di musim hujan, warga kerja bakti tetapi kewalahan |
| 2 | Tarung | **Raja Runtah** (letnan) | *Genangan Limbah* membuat lantai licin. Monster fantasi, adegan paling lucu. |
| 3 | Lembur · Kampung Pangharepan *(opsional)* | **Agen Janji Manis** | Menyelamatkan calon pekerja dari kontrak palsu. **Ujian: tangkis sempurna 3 kali.** |
| 4 | Bos · Gunung Batu Rengat | **Juragan Galian** | *Longsor*: batu jatuh tepat di posisi pemain. **Ujian: tidak kena longsor sama sekali.** |

> **Juragan Galian:** "Gunung ini diam saja. Kalau saya keruk, siapa yang protes? Gunungnya?"
> **KDM:** "Gunung mah teu bisa protés. Nu protés mah cai nu ngamuk jeung taneuh nu urug."

#### III-5 · Pilar Bener — Pasar Kaler → Balai Agung
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Tarung | **Kang Palak** (letnan) | *Uang Keamanan* mencuri tenaga pemain |
| 2 | Lembur · Balai Agung | — | Dokumen proyek jalan desa yang anggarannya "menguap" |
| 3 | Bos | **Pak Markup** | *Amplop*: menahan satu serangan; *Mark-up*: tiap pukulan yang kena makin kuat. **Ujian: hancurkan *Amplop* sebelum dipakai.** |

> **Pak Markup:** "Jalannya sudah dibangun... di atas kertas. Kertasnya bagus, kok."
> **KDM:** "Rakyat mah teu bisa leumpang dina kertas."

#### III-6 · Gedong Jangkung (setelah kelima pilar pulih)
| # | Titik | Lawan | Ujian / catatan |
| --- | --- | --- | --- |
| 1 | Tarung | **Zeus** | Salah paham: warga mengira Zeus dewa jackpot. |
| 2 | Rentetan | Admin Judol, lalu Jurig Kala ×2 | Admin Judol akhirnya tertangkap |
| 3 | Bos | **Bandar Judol** | *Kecanduan*: pemain tersedot ke mesin dan harus menekan tombol berulang untuk lepas. **Zeus membantu**: sekali per ronde ia menyambar Bandar dengan petir. |

> **Zeus** *(setelah duel)*: "Wajahku di setiap layar mereka, petirku untuk jackpot receh! Aku tidak berpihak padamu, manusia. Aku memburu pencuri petirku."
> **Bandar Judol:** "Semua orang suka menang! Saya cuma jual harapan..."
> **KDM:** "Anjeun lain ngajual harepan. Anjeun ngajual kaéléhan nu dibungkus lampu."
> *(setelah menang)* **Zeus:** "Jangan salah paham. Kemenangan ini jasaku. Dan urusan kita belum selesai." *(pergi)*

### FINAL · "Retakan Langit"

Ketiga zaman bertabrakan. **Sang Kala** punya tiga wujud, dan setiap wujud dilawan oleh pahlawan dari zamannya:

1. **Kala Perang** melawan **Prabu Siliwangi**
2. **Kala Penjajah** melawan **Nyi Sekar**
3. **Kala Layar** (wujud modern, wajahnya terdiri dari layar ponsel) melawan **KDM**

> **Sang Kala:** "Aku tidak bisa dikalahkan. Selama manusia ingin lebih, aku hidup."
> **KDM:** "Leres. Ku kituna pilar mah lain dijaga ku hiji jalma. Dijaga ku sarerea."

### EPILOG

- Lima Pilar menyala di alun-alun. Warga yang diselamatkan muncul satu per satu: pedagang pasar, mantan anggota geng yang kini berseragam padepokan, pemuda yang pulih, dan calon pekerja yang selamat.
- Nini Sekar menitipkan kujangnya. Prabu Siliwangi tampak samar di balik kabut Leuweung Sagara.
- Penutup layar: *"Pilar Sunda lain tugu batu. Pilar Sunda nyaéta urang."*

### Setelah tamat

- **Duel ulang Zeus:** "Urusan kita belum selesai."
- **Bos rahasia Nini Sekar:** *"Hayu, Jang, uji heula ka Nini."* Terbuka setelah semua titik mendapat ★★★.
- Kostum eksklusif **Bayangan** untuk tiap petarung, dan galeri pusaka.

---

## 6. Kartu fakta (draf)

Tampil setelah bos. Isinya fakta, sumber beserta tahun, satu tindakan sederhana, dan layanan bantuan. **Semua angka dan nomor layanan wajib diperiksa ulang ke sumber resmi sebelum rilis.** Angka di bawah berasal dari pemberitaan yang mengutip lembaga resmi (dicari Desember 2026).

| Setelah bos | Fakta | Sumber yang dikutip media | Pesan |
| --- | --- | --- | --- |
| Admin Judol (prolog) | Sekitar 41.000 anak di Jawa Barat terdeteksi bermain judi online. | PPATK, 2024 | Judi online bukan permainan. Laporkan situs dan iklannya. |
| Mang Tagih | Jawa Barat memiliki utang pinjol terbesar nasional: sekitar Rp23,94 triliun dari 5,02 juta akun (Desember 2025). | OJK, 2025 | Cek legalitas pemberi pinjaman sebelum meminjam. Jangan meminjam untuk berjudi. |
| Raja Jalanan | Tawuran dan geng motor berulang kali merenggut nyawa pelajar di Jawa Barat. | *Perlu data resmi dari kepolisian atau dinas pendidikan* | Salurkan energi ke olahraga dan seni bela diri. |
| Si Racik | Miras oplosan pernah menewaskan sedikitnya 61 orang di Jawa Barat dalam satu gelombang kasus dan ditetapkan sebagai KLB. | Laporan 2018 | Oplosan bisa membutakan dan membunuh. |
| Si Kapsul | Polda Jawa Barat mengungkap 1.138 kasus penyalahgunaan narkoba dalam 1 Januari–11 April 2026. Penyalahgunaan obat farmasi tanpa resep meningkat, terutama di kalangan remaja. | Polda Jabar dan BNN, 2026 | Pecandu perlu dipulihkan. Rehabilitasi tersedia. |
| Raja Runtah | Sekitar 1.500 ton sampah per hari pernah tercatat masuk ke sungai terbesar di Jawa Barat. | Data lama, **perlu diperbarui** | Pilah sampah dan jangan buang ke sungai. |
| Agen Janji Manis | Jawa Barat adalah daerah asal terbanyak pemohon perlindungan korban perdagangan orang. | LPSK; Pemprov Jabar menangani 60 kasus pada semester I 2026 | Bekerja ke luar negeri hanya lewat jalur resmi. |
| Juragan Galian | Ada 176 titik tambang ilegal di Jawa Barat. Sebuah longsor tambang galian C pada 2025 menewaskan 17 orang. | Dinas ESDM Jabar, 2025 | Tambang ilegal merusak gunung dan mengancam nyawa. |
| Kang Palak | Dalam sepekan operasi, kepolisian menangkap 145 pelaku premanisme di Jawa Barat. | Polda Jabar, 2025 | Pungli bisa dilaporkan. |
| Pak Markup | *Perlu data resmi tentang korupsi anggaran daerah (misalnya dari KPK)* | — | Anggaran publik adalah uang rakyat. |
| Bandar Judol | Lebih dari setengah juta warga Jawa Barat terlibat judi online, dengan transaksi sekitar Rp3,8 triliun. | PPATK, 2024 | Kecanduan judi bisa dipulihkan. Cari bantuan. |

Layanan bantuan (nomor resmi BNN, OJK, Kominfo atau Komdigi untuk aduan judi, LPSK) baru dicantumkan setelah diverifikasi dari situs resmi masing-masing.

---

## 7. Kebutuhan aset dan prioritas produksi

| Prioritas | Aset | Dipakai di |
| --- | --- | --- |
| 1 | Recolor bayangan (Jurig Kala, Prajurit dan Pemanah Kala) dibuat lewat packer | Semua babak |
| 1 | Potret dialog (memakai potret pemilihan yang sudah ada) | Semua adegan |
| 1 | Admin Judol (sprite lengkap) | Prolog, Gedong Jangkung |
| 2 | Nyi Sekar (sprite lengkap, 1 kostum), Kapten Vos, Serdadu Kompeni | Babak II |
| 2 | Senapati Kalamerta | Babak I |
| 3 | Bos Babak III: Mang Tagih, Raja Jalanan, Si Kapsul, Juragan Galian, Pak Markup, Bandar Judol | Babak III |
| 3 | Letnan: Si Racik, Raja Runtah, Kang Palak, Agen Janji Manis | Babak III |
| 4 | Sang Kala (tiga wujud), Nini Sekar | Final, setelah tamat |
| — | Latar lembur dan arena baru: Karaton, Leuweung Sagara, Kota Kembang 1946, Gang, Sisi Walungan, Gunung Batu Rengat, Balai Agung, Gedong Jangkung | Per bab. Tatar Pasundan dan Olympus memakai yang sudah ada. |

Mekanik baru yang dibutuhkan:
- **Sistem efek status** di combat core: kontrol terlambat, racun, curi tenaga, tarikan yang harus dilepas dengan tekan berulang. Satu sistem untuk semua musuh.
- **Bantuan sekali per ronde** untuk petir Zeus.
- **Opsi `startHp` dan `startMeter`** untuk titik Rentetan.
- **Lapisan pop-up** untuk Admin Judol.

## 8. Catatan bahasa

Dialog Sunda di atas sudah **disetujui pengguna (12 Desember 2026)**. Periksa ulang jika dialognya diubah. Semua dialog tampil sebagai subtitle. Tidak ada suara tiruan orang nyata.

---

## 9. Arahan animasi adegan

**Prinsip: utamakan sprite yang sudah ada, lalu buat baru hanya untuk momen yang tidak bisa diwakili.**

Adegan dijalankan oleh **sistem adegan** berbasis data. Setiap adegan adalah daftar langkah: aktor berjalan atau bergerak, memutar animasi, kamera geser, zoom, atau getar, layar pudar atau kilat, warna (tint), partikel, efek, dialog berpotret, suara, musik, dan jeda. Pemain bisa melewati adegan.

### Bahan yang sudah ada

- **24 animasi per petarung:** idle, walk, backwalk, dash, jump, crouch, block, hit, knockdown, getup, defeat, victory, throw, light, medium, heavy, low, air, special1–5, dan super.
- **Potret 208×154** per kostum, dan sistem *cut-in* super.
- **Efek:** petir, maung, debu, hit, guard, super, proyektil.
- **Latar parallax** berlapis: Tatar Pasundan (5 lapis) dan Olympus.

### Teknik "hidup" tanpa gambar baru

| Teknik | Contoh pemakaian |
| --- | --- |
| **Tint sepia atau hangat** pada semua lapisan | Seluruh kilas balik Babak I dan II, sebagai tanda masa lalu |
| **Siluet hitam** (tint gelap) | Jurig Kala, Sang Kala sebelum wujudnya terlihat, sosok di kejauhan |
| **Bilah sinema** atas dan bawah | Setiap pembuka dan penutup bab |
| **Kamera geser, zoom, dan getar** | Kemunculan bos, ledakan, retakan langit |
| **Partikel** (bara, abu, hujan, daun, kertas) | Kota Kembang terbakar, Leuweung Sagara, Balai Agung |
| **Gerak lambat dan kilat putih** | Pukulan terakhir bos, petir Zeus |
| **Teks mesin ketik dengan bunyi ketik** | Wangsit dan narasi |
| **Animasi yang ada dengan konteks baru** | KDM tersungkur = `knockdown`; Admin kabur = `backwalk` lalu `dash`; Prabu menanam pilar = `special4` (pose kuasa); Zeus marah = `special5` |

### Yang perlu dibuat baru

1. **Pose akting tambahan** untuk tokoh baru, dibuat sekaligus saat sprite tarungnya dibuat: bicara/menunjuk, berlutut, dan terkejut. Untuk KDM, Prabu, dan Zeus, pose baru hanya dibuat jika benar-benar perlu, karena pose KDM wajib mengikuti desain kanonik dan persetujuan kemiripan.
2. **6–8 ilustrasi kunci** (pixel art 640×360 berlapis, dengan elemen bergerak):
   - Lima Pilar ditanam
   - Kota Kembang terbakar
   - Ledakan gudang mesiu dari kejauhan
   - Langit retak dan Sang Kala muncul
   - Gedong Jangkung penuh layar
   - Lima Pilar menyala di alun-alun (epilog)
3. **Efek baru:** api dan bara, retakan langit, layar atau pop-up judol, longsoran batu, genangan limbah.

### Papan cerita per adegan

| Adegan | Arahan animasi | Bahan |
| --- | --- | --- |
| **Prolog · pembuka** | Kamera turun dari langit malam ke pasar. Ponsel warga berkedip "BONUS NEW MEMBER" (pop-up). KDM `walk` masuk dari kiri. | Latar Tatar Pasundan dengan tint malam, pop-up baru |
| **Prolog · Admin kabur** | Admin `backwalk`, lalu `dash` keluar layar sambil kertas promo beterbangan (partikel). | Sprite Admin Judol |
| **Prolog · penutup** | Langit retak (ilustrasi), kamera getar, siluet Sang Kala. KDM `knockdown`, layar pudar putih, teks wangsit diketik. | Ilustrasi retakan, tint siluet |
| **Babak I · pembuka** | Transisi ke sepia. Kamera geser pelan melewati Karaton, daun berjatuhan. | Tint sepia, partikel |
| **Babak I · Senapati dirasuki** | Kilat ungu, Senapati berubah siluet, kamera getar, musik berganti. | Tint, kilat |
| **Babak I · penutup** | Prabu `special4`. Ilustrasi Lima Pilar ditanam, lima cahaya naik satu per satu, teks wangsit. | Ilustrasi kunci |
| **Babak II · pembuka** | Sepia kemerahan dan asap di kejauhan. Pejuang lelaki (siluet) menghadang. Nyi Sekar memutar bambu runcing (pose akting). | Sprite Nyi Sekar |
| **Babak II · sabotase** | Jang Seuneu `dash` masuk ke gudang. Sumbu menyala (partikel). Layar terpotong ke Nyi Sekar yang bertahan. | Efek api |
| **Babak II · penutup** | Ilustrasi ledakan gudang dari kejauhan, lalu kota terbakar dengan bara beterbangan. Kujang Nyi Sekar bercahaya. Sunyi, hanya angin. | 2 ilustrasi kunci |
| **Kembali ke Kiwari** | Sepia memudar ke warna penuh. KDM `getup` perlahan. | Sprite yang ada |
| **Setiap bos Babak III · masuk** | Bilah sinema, kamera zoom ke bos, nama dan julukan bos tampil, satu kalimat ejekan. | Sistem yang sama untuk semua bos |
| **Setiap bos Babak III · kalah** | Gerak lambat pada pukulan terakhir, bos `defeat`, siluet Jurig Kala lepas dan pudar. Warga yang diselamatkan muncul. Lalu kartu fakta. | Tint siluet, partikel |
| **Raja Runtah** (adegan lucu) | Ia terpeleset genangannya sendiri saat masuk, kamera sedikit goyang. | Efek limbah |
| **Gedong Jangkung · Zeus datang** | Petir menyambar layar-layar sampai padam satu per satu. Zeus mendarat (`jump`). | Efek petir |
| **Bandar · Kecanduan** | Mesin menarik pemain, layar dipenuhi lampu kedip. Tombol berkedip "TEKAN!". | Efek baru, tanpa angka koin atau hadiah |
| **Final · tiga wujud** | Layar terbelah tiga zaman (karaton sepia, kota 1946 kemerahan, kota kiwari penuh warna), lalu menyatu di Retakan Langit. | Ilustrasi kunci |
| **Epilog** | Ilustrasi alun-alun. Lima Pilar menyala satu per satu bersama warga yang diselamatkan (`walk`). Nini Sekar `idle`. Prabu tampak samar di kabut. Teks penutup. | Ilustrasi kunci, tint transparan |

Aturan tambahan:
- Pengaturan *reduced motion* menonaktifkan getar, kilat, dan gerak lambat.
- Setiap adegan bisa dilewati dengan satu tombol.
- Adegan tidak memengaruhi hasil pertarungan.
