# Guard Tour Command Center — Standalone Platform

Platform operasional keamanan & patroli mandiri (*standalone*) pengganti *guard tour device* menggunakan smartphone pribadi karyawan (**BYOD**), dirancang khusus untuk **perusahaan outsourcing keamanan (BUJP)** dengan model **4 Dashboard terintegrasi** dan opsi konektor ringan ke **`hris-saas`**.

> **Status:** Prototipe interaktif Command Center & Simulator Petugas aktif berjalan di workspace ini. Integrasi backend produksi & rilis aplikasi Android terpisah mengikuti tahapan blueprint di [`BLUEPRINT.md`](./BLUEPRINT.md).

---

## 1. Mengapa Dipisah dari HRIS?

Memisahkan **Guard Tour Command Center** dari [`hris-saas`](https://github.com/itariefda-tech/hris-saas) dilakukan secara sengaja agar produk memiliki nilai jual dan fleksibilitas pasar yang jauh lebih tinggi:

- **Harga & margin lebih sehat:** Dijual berbasis **per site / jumlah checkpoint / tier keamanan** (`Starter / Pro / Enterprise`), bukan tenggelam sebagai fitur tambahan dalam harga flat HRIS per karyawan.
- **Pasar lebih luas:** Dapat dipakai oleh BUJP atau pengelola gedung yang **sudah memakai HRIS/payroll lain** tanpa memaksa migrasi.
- **Positioning *Enterprise*:** Dipasarkan langsung ke **Direksi Operasional, Pemilik BUJP, dan Manajemen Gedung** dengan narasi *Command Center, SLA Compliance, Anti-Fraud, & Proof of Service*.
- **Tetap terhubung opsional (*HRIS Connect*):** Klien yang juga memakai `hris-saas` dapat mengaktifkan konektor API/Webhook untuk sinkronisasi otomatis karyawan, client/site, dan jadwal shift—tanpa *lock-in*.

---

## 2. Arsitektur 4 Dashboard (Satu Sumber Data)

Seluruh dashboard membaca sumber data operasional yang sama, dibatasi oleh **scope data** dan **hak aksi**:

| Dashboard | Pengguna | Scope Data | Fungsi Utama |
|---|---|---|---|
| **Command Center (Superadmin BUJP)** | Pemilik / Direksi / GM Operasional perusahaan outsourcing | **Seluruh** client, site, Admin Ronde & petugas | Ranking SLA lintas kontrak, risiko penalti, deteksi *repeat offender* & audit Admin Ronde, kebijakan *tier* hardware, pengaturan *HRIS Connector* |
| **Command Center (Admin Ronde)** | Danru / Chief Security / Korlap | Site binaan yang ditugaskan | Peta geofence live, *route playback*, review *Trust Score* (`internal_note` vs `client_visible_note`), `bind-nfc`, manajemen insiden & SOS |
| **Dashboard Client** | Pemilik Tempat / Pengguna Jasa | Hanya `client_id` / site miliknya | Transparansi kepatuhan SLA, insiden fasilitas yang dipublikasikan, feedback penanganan, ajukan titik patroli baru, unduh laporan |
| **Petugas Ronde (Android BYOD)** | Satpam / Anggota Patroli | Diri sendiri + shift/site tugas | Scan QR/NFC/BLE, foto *wide-frame live*, checklist area, *offline outbox* terenkripsi, Buku Mutasi, SOS |

> **Catatan privasi bisnis:** Pemilik SaaS **tidak** terlibat dalam rantai keputusan operasional harian. Di **Dashboard Client**, anomali *Trust Score* yang belum selesai diverifikasi oleh **Admin Ronde** ditampilkan netral sebagai **`Sedang Diverifikasi`**—dan `internal_note` tidak pernah bocor ke pemilik tempat.

---

## 3. Jembatan Opsional ke `hris-saas` & Reuse `hris-android`

- **Repositori referensi existing:**
  - Backend / HRIS: [`https://github.com/itariefda-tech/hris-saas`](https://github.com/itariefda-tech/hris-saas) (logika `patrol_tours`, `patrol_scans`, `guard_tour_setup_requests`, `patrol_ops`, radius `5–50m`, default `15m`, batas akurasi GPS `35m`).
  - Mobile Android: [`https://github.com/itariefda-tech/hris-android`](https://github.com/itariefda-tech/hris-android) (komponen inti yang dapat digunakan ulang: `EmployeeV2Palette`, **Android Keystore AES-GCM**, `RefreshGate`, **Room/WorkManager encrypted outbox**, dan *foreground GPS helper*).
- **Mode *Standalone*:** Semua master data (client, site, petugas, shift, checkpoint) dapat dikelola langsung di Guard Tour Command Center.
- **Mode *HRIS Connect* (Add-On):** Pull/webhook master karyawan aktif & jadwal shift dari `hris-saas` + push balik ringkasan kepatuhan patroli untuk bahan KPI/kedisiplinan.

---

## 4. Fitur Prototipe Interaktif di Workspace Ini

- **Switcher 4 Peran** langsung di sidebar untuk mendemokan alur kolaborasi nyata antar `Superadmin BUJP`, `Admin Ronde`, `Dashboard Client`, dan `Petugas Ronde`.
- **Command Center Pusat (Superadmin):** Perbandingan SLA & *Trust Score* lintas site, risiko kontrak, pemantauan HRIS Connector (*Standalone* vs *Connected*), serta *drill-down* ke tiap site.
- **Monitoring Geofence & Playback:** Peta interaktif dengan lingkaran radius `5–50m`, toggle denah/radius, *route playback*, inspektor titik, dan daftar kesehatan HP BYOD (baterai, API Android, sensor NFC).
- **Simulator Petugas & Lab Anti-Curang:** Uji langsung foto QR layar HP (*moiré*), Fake GPS, GPS > 35m, perubahan BSSID, HP non-NFC *fallback*, manipulasi jam *offline*, *joki patroli*, antrean *outbox* terenkripsi, dan SOS.
- **Laporan, Dual-Note Audit & CSV:** Review scan dengan pemisahan **Catatan Internal** vs **Catatan Publik Client**, tombol Setujui/Tolak, dan unduhan CSV.
- **Setup Rute & Approval:** CRUD checkpoint, kuota paket (`30 / 60 / 120`), slider radius, `bind-nfc`, dan antrean `guard_tour_setup_requests` (yang juga menerima usulan langsung dari **Dashboard Client**).
- **Buku Mutasi Digital (`patrol_ops`):** Serah terima shift, log tamu/gate, insiden dengan kontrol visibilitas ke Client, feedback dari Client, dan eskalasi SOS.

---

## 5. Menjalankan Prototipe & Unit Test

```bash
npm install
npm run dev
```

Pengujian logika murni (*Trust Score Engine*, *radius clamp*, *client-safe projection*, agregat lintas site, dan ekspor CSV):

```bash
npx --yes tsx --test src/lib/trustScore.test.ts
```

Detail arsitektur lengkap, *threat modeling*, skema data, kontrak API standalone, *HRIS Connector*, dan *phase gates* tersedia di [`BLUEPRINT.md`](./BLUEPRINT.md).
