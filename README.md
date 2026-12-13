# PILAR SUNDA — The Legend of Pasundan

Gim tarung arcade lokal untuk browser. Pilih Kang Dedi Mulyadi, Zeus, atau Prabu Siliwangi, lalu bertarung di Tatar Pasundan atau Olympus — Kuil Halilintar. **Quick Fight** melawan CPU dengan tiga tingkat kesulitan. **Local Versus** untuk dua pemain di satu perangkat. **Training** menyediakan lawan latihan, riwayat input, daftar jurus, pengaturan HP dan tenaga, serta tampilan hitbox. **Adventure** memainkan kisah fiksi "Lima Pilar": Prolog bersama KDM, Babak I bersama Prabu Siliwangi, dan Babak II bersama Nyi Sekar (Kota Kembang, 1946) sudah dapat dimainkan, sedangkan bab berikutnya ditandai *Segera hadir*.

## Mainkan

Gunakan Node.js 22.12 atau lebih baru pada seri 22, atau Node.js 24 ke atas. Versi yang diuji adalah Node.js 24.13.0 dan npm 11.6.2. Jalankan dari direktori yang berisi `package.json`.

```sh
npm ci
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya [127.0.0.1 port 5173](http://127.0.0.1:5173). Untuk membuat dan melihat versi distribusi, jalankan `npm run build`, lalu `npm run preview`. Distribusikan isi **dist/** melalui server HTTP statis. Konfigurasi jalur relatif mendukung hosting di subdirektori. Pertandingan yang asetnya sudah dimuat bisa dilanjutkan secara offline. Muatan pertama dan aset yang baru dipilih memerlukan akses ke server statis.

## Kontrol bawaan

Di layar **Pilih petarung**, potret kedua petarung saling menghadap. Wajah terlihat besar, kedua bahu tampak utuh, dan bingkai berakhir di dada. Gunakan panah kiri dan kanan di samping nama untuk mengganti petarung di salah satu sisi. Klik kartu kostum untuk melihatnya pada potret. Kostum bergembok dapat dipratinjau dan tersedia di Toko. Setelah memilih kostum yang dimiliki, tekan **Lanjut**, geser slide untuk memilih arena, lalu atur kesulitan CPU untuk Quick Fight. Gunakan panah di layar, tombol arah pada panel arena, atau usap ke samping di ponsel. Layar VS, HUD, dan hasil memakai potret pixel dan kostum yang sama dengan pilihan pemain. Musik seluruh menu, dari beranda hingga hasil pertandingan, memakai `public/assets/audio/bgm/menu.mp3`. Panah Pemain 1 dan panah lawan bekerja secara terpisah sejak pilihan pertama. Kedua sisi boleh memakai petarung yang sama, termasuk saat melawan CPU.

| Aksi | Pemain 1 | Pemain 2 |
| --- | --- | --- |
| Gerak, lompat, jongkok | A/D, W, S | Panah kiri/kanan, atas, bawah |
| Serangan ringan, sedang, berat | J, K, L | Num 1/2/3 atau F/G/H |
| Tangkis | I | Num 0 atau R |
| Lempar | J + K | Num 1 + Num 2 atau F + G |
| Super pada 100 tenaga | U | Num 5 atau T |
| Jeda | Esc | Esc |

**Contoh kombo.** Dekati lawan hingga pukulan ringan bisa mengenai. Saat menghadap kanan, tekan J, K, lalu bawah → serong kanan bawah → kanan + J untuk *Maung Rush*. Sambungkan setiap bagian setelah pukulan sebelumnya mengenai lawan. Dengan Zeus, ganti tombol terakhir menjadi K untuk *Thunder Rush*. Arah jurus terbalik ketika menghadap kiri. Daftar **Jurus** di arena menampilkan semua perintah dan jumlah hit yang teruji. [Pengukuran sebelas kombo](docs/BALANCE.md)

Riwayat **Tombol** di Training mencatat tombol fisik sesuai urutan penekanan. Dengan pengaturan awal, **D** menggerakkan petarung ke kanan, **L** menyerang berat, dan **J** menyerang ringan. Daftar **Jurus** dapat menampilkan tombol keyboard yang sedang terpasang atau simbol pad sentuh. Petunjuk arah mengikuti posisi hadap petarung saat daftar dibuka. Setiap jurus juga menampilkan *frame data*: awal/aktif/pemulihan dalam tick serta keuntungan frame saat kena dan saat ditangkis. Di Training, angka jurus terakhir dan hasilnya (misalnya `Tangkis -1`) muncul di atas arena.

**Lawan latihan** di panel Training dapat diatur menjadi Diam, Tangkis, Lompat, CPU, **Rekam gerakan lawan** atau **Putar rekaman**. Saat merekam, kontrol Pemain 1 menggerakkan lawan hingga 10 detik. Rekaman lalu diputar berulang dan tetap benar setelah posisi bertukar sisi.

Pada layar sentuh, mainkan dalam orientasi lanskap. Gunakan pad arah bersama tombol L/M/H/G/S atau pilih dan lepaskan jurus cepat. Local Versus di layar sentuh membagi kontrol: Pemain 1 di kiri dan Pemain 2 di kanan, masing-masing dengan pad arah dan tombol ringkas. Kontroler eksternal tetap didukung. Gamepad berprofil *standard* memakai stik kiri atau D-pad, A/X/B untuk ringan/sedang/berat, LB untuk tangkis, Y untuk super dan Start untuk jeda. Tombol keyboard dapat diubah di Pengaturan.

## Profil dan kostum

Prabu Siliwangi tersedia sejak awal bersama KDM dan Zeus. Gunakan panah pemilihan hingga muncul **Prabu Siliwangi**. Kostum awalnya **Mahkota Pakuan**. Di toko, ikon baju membuka kostum, termasuk **Senapati Pakuan** seharga 300 koin. Ikon pedang membuka jurus dan kombo.

Di Koleksi, klik kostum milikmu untuk memakainya. Toko menampilkan pratinjau animasi, harga dan kekurangan koin untuk setiap kostum. Profil baru membawa 150 Koin Pasundan. Quick Fight memberi 100 koin untuk menang, 25 untuk kalah, dan 40 untuk seri. Hadiah diberikan sekali per pertandingan selesai. Di Toko, kategori **Kostum** berisi lima kostum seharga 300 atau 500 koin. Kategori **Jurus & kombo** menyediakan dua pembelian per petarung. Jurus dasar gratis menghasilkan 85 DMG, jurus 150 koin menghasilkan 155 DMG, dan kombo 400 koin menghasilkan 216 DMG jika ketiga pukulan mengenai lawan tanpa tangkisan. Kombo memerlukan 30 tenaga, tertulis di kartunya. Pada layar **Pilih petarung**, tekan **Pilih jurus** di bawah kostum, lalu klik kartu teknik milikmu di modal. Tekan **Tutup** atau **Esc** untuk kembali dengan pilihan semula. Saat menghadap kanan, tekan bawah, serong kiri bawah, kiri + serangan berat. Untuk P1 dengan tombol bawaan, urutannya **S → S+A → A+L**. Di layar sentuh, pilih nama teknik pada daftar jurus cepat lalu ketuk **Jurus**. Koleksi, pengaturan dan riwayat disimpan di browser pada alamat tempat bermain. Jika penyimpanan gagal, pesan di layar menjelaskan progres sesi dan menyediakan tombol coba lagi. [Skema dan pemulihan simpanan](docs/DATABASE_SCHEMA.md)

## Adventure

Pilih **Adventure** di beranda. Setelah membaca catatan fiksi, peta Tatar Pasundan **Lima Pilar** menampilkan papan tiap bab dan titik-titiknya di lokasi masing-masing. Satu bab dimainkan berurutan tanpa kembali ke peta: setelah satu titik selesai, tekan **Lanjut** untuk langsung ke titik berikutnya, dan peta muncul lagi setelah babnya tamat. Titik terbuka berurutan: *Lembur* (berjalan dan berbicara dengan warga), *Tarung*, *Ujian* (menang dengan syarat tertentu), *Rentetan* (beberapa lawan, HP terbawa) dan *Bos*. Setiap titik tarung memberi hingga tiga bintang: menang, menang tanpa mengulang, dan syarat bonus. Koin dibayar sekali saat titik pertama kali selesai, ditambah 50 koin saat syarat bonus pertama kali tercapai.

Di adegan dan lembur, berjalanlah dengan ← → atau A/D. Tekan J, Enter, Spasi, atau E untuk melanjutkan dialog dan berbicara dengan orang yang diberi tanda "!". Esc atau **Lewati** melompati adegan. Di layar sentuh, pakai tombol ◀ ▶ dan **Bicara**. Semua musuh dan warga Adventure punya gambar sendiri yang digambar lewat kode (`python tools/draw_story_cast.py`, lalu dipaket dengan `tools/pack_fighters.py`); anak panah Pemanah Kala dan notifikasi Admin Judol dibuat oleh `python tools/draw_story_fx.py`. Kostum ini khusus cerita: tidak dijual dan tidak muncul di layar pilih karakter. Nyi Sekar, pemeran Babak II, juga petarung khusus cerita dengan jurus bambu runcingnya sendiri. Babak II punya titik *Ujian* bertahan: bertahan sampai waktu habis sudah dihitung menang. Tujuh arena baru (Pasar Malam, Karaton Pakuan Pasir, Leuweung Sagara, Gerbang Perbatasan, Kota Kembang 1946, Gudang Mesiu, dan Kota Kembang yang terbakar) dilukis oleh `python tools/paint_stages.py`, dipakai di Adventure dan bisa dipilih di Quick Fight. Aturan gambarnya ada di [spesifikasi gambar musuh](docs/ENEMY_ART_SPEC.md).

### Mode uji

Untuk mencoba satu titik tanpa memainkan semua titik sebelumnya, salin `.env.example` menjadi `.env.local`, isi nilainya, lalu jalankan ulang `npm run dev`:

```sh
VITE_TEST_TOOLS=true
VITE_TEST_NODE=babak1-5
VITE_TEST_UNLOCK_ALL=true
VITE_TEST_ENEMY_HP=1
VITE_TEST_SKIP_SCENES=false
```

`VITE_TEST_NODE` langsung membuka titik itu setelah memuat. `VITE_TEST_UNLOCK_ALL` membuka semua titik di peta. `VITE_TEST_ENEMY_HP` membuat musuh cerita mulai dengan HP tersebut dan pertarungannya satu ronde. `VITE_TEST_SKIP_SCENES` melewati adegan. Selama mode uji aktif, lencana merah **MODE UJI** tampil di kiri bawah. Titik yang dimainkan lewat jalan pintas, padahal belum terbuka di simpanan, tidak menyimpan kemajuan maupun hadiah. Daftar lengkapnya ada di `.env.example`. File `.env.local` tidak masuk git. Jangan membuat build untuk publik dengan `VITE_TEST_TOOLS=true`.

## Build dan verifikasi

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run validate:assets
npx playwright install chromium
npm run test:e2e
```

Validator aset memakai Python 3 dan pustaka standar. Musik arena Olympus dibuat secara deterministik dengan `python tools/generate_olympus_bgm.py` (pustaka standar saja), lalu perbarui manifest. Build produksi menyertakan service worker (`dist/sw.js`) agar permainan yang sudah pernah dibuka tetap berjalan tanpa jaringan. Playwright menjalankan build produksi di port 4175. Hasil pemeriksaan, perangkat yang disimulasikan, dan tangkapan layar pertandingan tersedia di [laporan QA](docs/QA.md). Status implementasi dan keterbatasan dicatat di [handoff](HANDOFF.md).

## Konten dan arah pengembangan

| Bagian | Lokasi dan cara mengubahnya |
| --- | --- |
| Petarung, arena, jurus dan kostum | Sumber tunggalnya `tools/generate_content.py`; ubah di sana lalu jalankan `python tools/generate_content.py` untuk menulis ulang JSON di `content/`. Registrasi di `src/content/registry.ts` memvalidasi ID, jurus, pembatalan serangan dan rujukan aset. Tambahkan file lokal, perbarui inventaris lewat `python tools/build_manifest.py` dan jalankan validator. |
| Pertarungan | `src/core/` menangani masukan dan simulasi deterministik 60 tick per detik. Kotak serangan dan durasi berasal dari data. `src/game/` menerjemahkan peristiwa menjadi gambar dan suara melalui Phaser 3.90.0. |
| Mode, antarmuka dan penyimpanan | `src/modes.ts` mendefinisikan mode aktif. Cerita Adventure ada di `content/adventure.json`, aturannya di `src/adventure/`, panggung adegan di `src/game/story/`, dan layarnya di `src/app/adventure/`. React dan Zustand ada di `src/app/`. `src/repositories/profile.ts` menangani transaksi dan migrasi profil. |
| Gambar dan audio | Sumber karakter, lembar pose dan bukti tinjauan ada di `references/`. Dengan Pillow 11.3.0, `python tools/pack_fighters.py --pack --check` menyusun ulang strip dari sumber gambar, kemudian `python tools/build_manifest.py` memperbarui hash. `tools/generate_assets.py` membuat **aset starter** dan hanya semestinya dijalankan dalam salinan proyek tersendiri. File `ASSET_PREVIEW.png` adalah pratinjau starter. |

Pengguna menyetujui wajah dan iket pada desain KDM serta mengenali potret dan sprite kecil tanpa label pada 9 Desember 2026. Desain Zeus merujuk ikonografi Yunani kuno. Prabu Siliwangi tampil sebagai interpretasi fantasi dari legenda Pajajaran. Jurus dan dialog ketiga tokoh merupakan fiksi. Distribusi publik atau komersial masih memerlukan peninjauan izin penggunaan nama dan kemiripan tokoh. [Sumber dan lingkup persetujuan visual](references/ART_LOG.md)

<details>
<summary>Petunjuk asli paket starter v1.1 sebelum implementasi</summary>

## PILAR SUNDA — AI coding starter kit

**Status: prompt + specs + ready-to-load starter assets; not a runnable game yet.**

## Start in Codex (Windows / macOS / Linux)
1. Extract the entire ZIP into a new folder; open that folder (the one containing `MASTER_PROMPT.md`) as the workspace in Codex, Claude Code, Cursor or another coding agent. Keep the folder structure intact.
2. Optional: install and connect Codebase Memory MCP from the official repository, following `docs/MCP_SETUP.md`. Restart your coding agent after setup. If unavailable the prompt instructs the agent to continue with local search and log this.
3. Paste the text from `START_PROMPT.txt` into your coding agent and allow appropriate local file/terminal operations. Agent must implement in this folder, not create an extra nested project. No API keys or backend required for MVP.
4. After implementation succeeds, follow the agent's actual run instructions. Expected commands are `npm install` (or `npm ci` with lockfile), `npm run dev`, `npm run build`. These commands do **not** work before the agent scaffolds the project. Use supported Node LTS and check version requirements.
5. On model switch: open same repo and paste “Read AGENTS.md and HANDOFF.md, inspect actual state and MCP index if available, then continue the first incomplete milestone and update handoff.”

## Included
- `MASTER_PROMPT.md` primary build instructions; `AGENTS.md` persistent agent rules; `HANDOFF.md` current true status; `START_PROMPT.txt` paste-ready launcher.
- `docs/` design, PRD, architecture, combat rules, character bible, art/audio, persistence, MCP, tests, roadmap.
- `content/` fighter and frame data, combo targets, stage and skin metadata; values are initial balance, not validated gameplay.
- `public/assets/` original procedural pixel-art animation strips for 2 fighters × 3 skins, stage layers, FX, portraits, icons and original synthesized WAV tracks. No recorded voice lines; text dialogue. Not professional final art; polish encouraged. `ASSET_PREVIEW.png` static composite, not a running game screenshot.
- `ASSET_MANIFEST.json` inventory and SHA-256; `tools/` reproducible generator and validator. The generator is optional: existing assets already bundled. Regeneration requires Python 3 with Pillow/numpy and may overwrite art. Validator uses stdlib only: `python tools/validate_assets.py`.

## References
Phaser 3.90 config: https://docs.phaser.io/api-documentation/3.90.0/constant/core ; scale: https://docs.phaser.io/api-documentation/3.90.0/constant/scale ; MCP upstream: https://github.com/DeusData/codebase-memory-mcp . User screenshots used as style inspiration only, not bundled.

## Rights and limitations
All provided graphical/audio files generated from original procedural code in this kit; no copied commercial assets. No representation of actual KDM statements/actions, no endorsement, no voice clone. Review name/likeness permissions and applicable law before public/commercial release. Assets are starter quality, sound is synthetic Sundanese-inspired, and balance/behavior must be validated in actual code. No app code, installed dependencies, browser tests, live deployment or MCP installation supplied. LocalStorage progress can be edited by users; only offline virtual currency. No server or real-money payment.

## Revision 1.1: required character likeness
The prompt now requires recognizable reference-informed KDM pixel art and a consistent original Zeus design. Read docs/CHARACTER_LIKENESS.md. Existing sprite sheets and ASSET_PREVIEW.png are unchanged provisional artwork; no new reference photographs, finished likeness sprites or user approval are included. Add permitted references to references/kdm/ if available. The coding agent must use actual image/pixel-art tooling or report the art gate as blocked, while continuing the playable build. See START_PROMPT.txt and HANDOFF.md.

</details>
