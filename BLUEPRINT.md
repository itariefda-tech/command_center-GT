# Blueprint Teknis — Guard Tour Command Center (Standalone Platform)

Dokumen ini menjadi acuan arsitektur, *threat modeling*, model kolaborasi **4 dashboard**, pemisahan domain dari [`hris-saas`](https://github.com/itariefda-tech/hris-saas), serta strategi konektor opsional (*HRIS Connect*) dan aplikasi Android standalone berbasis komponen teruji dari [`hris-android`](https://github.com/itariefda-tech/hris-android).

---

## 1. Keputusan Produk & Arsitektur Utama

| Dimensi | Keputusan | Rasional Bisnis & Teknis |
|---|---|---|
| Model produk | **Standalone** (`Guard Tour Command Center`) | Menjaga nilai harga tinggi per site/checkpoint/tier dan memperluas pasar ke BUJP yang sudah memakai HRIS lain |
| Hubungan ke `hris-saas` | **Loosely Coupled — Optional HRIS Connector** | Tanpa *lock-in*; klien pengguna `hris-saas` cukup menyalakan sinkronisasi karyawan/site/shift via API/webhook |
| Struktur *Superadmin* | **Pemilik / Direksi Perusahaan Outsourcing (BUJP)** | Mengawasi seluruh Client, Site, Admin Ronde, kontrak SLA, & integritas internal (pemilik SaaS tidak ikut campur di operasional harian) |
| Target perangkat BYOD | Android menengah ke bawah (API 26–36) | NFC wajib opsional (`required="false"`), foto terkompresi ringan, tahan *kill* proses OEM |
| Strategi hardware titik | **Tiered** (hemat–enterprise, bukan wajib *zero hardware*) | Tier 0 QR Signed · Tier 1 NFC On-Metal + Wi-Fi BSSID · Tier 2 BLE EID / Dynamic QR |
| Mekanisme anti-curang | **Trust Score Engine (0–100, Server-Owned)** | Tidak memblokir petugas jujur di basement/area remote; anomali masuk antrean review ber-SLA |

---

## 2. Arsitektur Integrasi: Standalone vs HRIS Connect

```text
┌─────────────────────────────────────┐         ┌──────────────────────────────────────┐
│      hris-saas (Repositori HR)      │         │   Guard Tour Command Center (Baru)   │
│  Source of Truth:                   │         │   Source of Truth:                   │
│  • Karyawan & kontrak kerja         │  Ops.   │   • Client & Project/Site patroli    │
│  • Absensi masuk/pulang & cuti      │◄───────►│   • Zone, Floor, Checkpoint (QR/NFC) │
│  • Roster shift & Payroll           │ Connector│   • Route, Multi-Ronde & SLA Window  │
└─────────────────────────────────────┘ (API/   │   • Scan Telemetry & Trust Score     │
                                       Webhook) │   • Buku Mutasi, Insiden, SOS        │
                                                │   • 4 Dashboard & Audit Trail        │
                                                └──────────────────────────────────────┘
```

### Kontrak *HRIS Connector* (Opsional, Add-On)
1. **Pull Master Data (Read-Only):** Sinkronisasi `employees` (aktif/nonaktif), `clients`, `projects/sites`, dan `shift_schedules` ke tabel lokal Guard Tour (*mapping* via `external_hris_id`).
2. **SSO / Token Exchange (Opsional):** Jika pengguna datang dari `hris-saas`, pertukaran token bertanda tangan memungkinkan masuk tanpa akun ganda.
3. **Push Compliance Events (Webhook):** Mengirim ringkasan ringan (`tour_completed_rate`, `missed_patrol_alert`, `critical_incident_ref`) ke `hris-saas` bila klien ingin mengaitkannya dengan KPI/tunjangan kedisiplinan.
4. **Standalone Fallback:** Jika connector dimatikan, **seluruh** master data dikelola penuh di dalam Guard Tour Command Center.

---

## 3. Strategi Mobile Android (*Shared Core, Separate App ID*)

Agar positioning produk terasa eksklusif dan tidak membebani pengguna HRIS biasa:
- **Terbitkan aplikasi Android terpisah** (nama brand & *package ID* sendiri, misalnya `...guardtour`) dengan antarmuka khusus lapangan & kontras *night-shift*.
- **Gunakan ulang *core module* teruji dari `hris-android`:**
  - `EmployeeV2Palette` (`#EEF3F1`, `#FFFFFF`, `#112437`, `#C7922E`, `#15936B`, `#2870BD`, `#B96F1B`, `#D93F3C`).
  - **Android Keystore AES-GCM** untuk refresh token & cache bootstrap.
  - Shared serialized **`RefreshGate`**.
  - **Room + WorkManager encrypted transactional outbox** (atomic CAS claim, lease fencing, retry/backoff + jitter, UUID idempotency, pruning terminal receipt).
  - **Foreground location acquisition** (fused high-accuracy + fallback fused/GPS/network setelah 3 dtk, timeout 30 dtk, tolak sampel > 15 dtk, kedaluwarsa 60 dtk).
- **Perbedaan kebijakan yang wajib dipisah dari Attendance:**
  - `offline_max_age_minutes` **per Site** (basement/tambang butuh puluhan–ratusan menit offline), dipadukan dengan **Monotonic Clock** (`SystemClock.elapsedRealtime()` + `boot_count`).
  - V1 tetap **foreground-only** (hindari hambatan *background location* Play Store); V2 *active patrol tracking* memakai *Foreground Service* bertipe `location` yang terlihat pengguna.

---

## 4. Model Kolaborasi 4 Dashboard

```text
Superadmin BUJP (Direksi / GM Operasional Pusat — seluruh Client & seluruh Site)
  ├── Dashboard Client (Pemilik Tempat — hanya site/gedung miliknya)
  └── Admin Ronde (Danru / Chief Security / Korlap — site binaan yang ditugaskan)
        └── Petugas Ronde (Android BYOD — shift & site tugas harian)
```

### 4.1 Batas Visibilitas & Pemisahan Catatan
- **Dual-Note Architecture (Wajib):**
  - `internal_note` → hanya terlihat oleh **Admin Ronde** & **Superadmin BUJP** (koordinasi internal, pembinaan personel, temuan fraud mentah).
  - `client_visible_note` → pesan resmi yang tampil di **Dashboard Client**.
- **Client-Safe Projection:**
  - Scan dengan status `pending_review` (`NEEDS_REVIEW` atau `FLAGGED`) **tidak** langsung menuduh petugas curang di Dashboard Client—ditampilkan netral sebagai **`Sedang Diverifikasi`** hingga Admin Ronde menutup tinjauan dalam batas SLA (mis. 2 jam).
  - Flag mentah seperti `MOCK_LOCATION_DETECTED` atau `CO_MOVEMENT_ALERT` hanya terlihat oleh **Admin Ronde** dan **Superadmin BUJP**.
  - Insiden di Buku Mutasi memiliki sakelar eksplisit `client_visible` agar catatan internal SDM tidak bocor ke pemilik tempat.

### 4.2 Lima Alur Kolaborasi End-to-End
1. **Onboarding Site & Setup Titik:** Client mengusulkan titik baru / Petugas mengusulkan dari lapangan (`guard_tour_setup_requests`) → Admin Ronde survei, atur radius (`5–50m`), `tier`, & `bind-nfc` → Superadmin menetapkan standar SLA, anggaran hardware, & kuota titik (`30 / 60 / 120`) → manifest turun ke HP Petugas.
2. **Eksekusi → Verifikasi → Publikasi SLA:** Petugas scan (online/offline) → server hitung Trust Score → Hijau langsung terhitung; Kuning/Merah masuk antrean Admin Ronde → jika lewat SLA review atau berulang, naik otomatis ke **Superadmin BUJP**.
3. **Insiden & Feedback Fasilitas:** Petugas lapor → Admin Ronde tangani (`open → acknowledged → resolved`) + tulis `client_visible_note` → Client melihat di portal & memberi konfirmasi/komentar (*"Sudah diperbaiki tim GA"*).
4. **Eskalasi Berwaktu (SOS & Missed Patrol):** `T+0` Admin Ronde → `T+5 mnt` Superadmin BUJP / GM Ops → `T+10 mnt` PIC Client (khusus risiko gedung/bahaya kritis).
5. **Pengawasan Integritas Admin Ronde (Anti-Kolusi):** Superadmin BUJP memantau rasio *approve/reject* tiap Admin Ronde dan *repeat offender* lintas site agar tidak terjadi *Approve All* pada scan *Red Flag*.

---

## 5. Strategi Akurasi Peta Minimum & Anti-Fraud

- **Outdoor:** High-accuracy GPS (`accuracy <= 35m`, target `<= 15m`), *multi-sample weighted average* (3–5 sampel), radius adaptif `5–50m` (default `15m`).
- **Indoor / Basement:** **Tier 1** NFC *on-metal tamper-evident* (`< 5 cm`) atau **Signed QR HMAC + wide-frame live photo** (`~0.5–1 m`) + **Wi-Fi BSSID multi-AP fingerprint**. HP tanpa NFC otomatis memakai jalur *fallback* (`FALLBACK_NO_NFC` → *Needs Review*).
- **High-Risk / VIP (Tier 2):** Tambah **BLE Beacon (Eddystone-EID rotating ID)** atau **Dynamic Rotating QR (TOTP)** + *AI Scene Similarity* & *Random Selfie Liveness*.

### Ringkasan Trust Score Engine (0–100, Server-Owned)
- Bukti fisik checkpoint: maks **+40**
- Lokasi & radius / lantai: maks **+20**
- Integritas perangkat (Play Integrity / non-mock / device binding): maks **+15** (penalti berat `-25` jika *Mock Location*)
- Fisika, *monotonic clock*, & pola *co-movement*: maks **+15** (penalti `-22` s/d `-28` jika *clock rollback / impossible jump / joki patroli*)
- Bukti visual & selfie: maks **+10** (penalti `-32` jika *screen recapture / moiré*)

Klasifikasi:
- **85–100 (`VERIFIED`):** Sah otomatis ke SLA.
- **60–84 (`NEEDS_REVIEW`):** Patroli tetap jalan, masuk antrean audit Admin Ronde.
- **< 60 atau fraud keras (`FLAGGED`):** Alert ke Admin Ronde & eskalasi ke Superadmin jika berulang.

---

## 6. Paket Harga & Monetisasi Standalone

| Paket | Target Klien | Kuota Titik / Site | Fitur Utama |
|---|---|---|---|
| **Starter (Tier 0)** | Perumahan, gudang terbuka, pos luar | `30` titik | Signed QR, GPS radius `5–50m`, Buku Mutasi, laporan CSV |
| **Pro (Tier 1)** | Perkantoran, pabrik, mall, RS | `60` titik | Trust Score Engine, `bind-nfc`, Wi-Fi BSSID, *fallback* non-NFC, 4 Dashboard lengkap |
| **Enterprise (Tier 2)** | Bank, data center, tambang, kawasan industri | `120+` titik | BLE EID / Dynamic QR, *Co-Movement*, Executive SLA Report, Eskalasi SOS, **API & HRIS Connector** |

---

## 7. Ekstraksi Teknis & Phase Gates

1. **G1 — Pemisahan Kontrak & DB:** Ekstrak domain `patrol_routes`, `checkpoints`, `patrol_tours`, `patrol_scans`, `guard_tour_setup_requests`, `patrol_ops`, `dual-note` & `audit_logs` ke `openapi-guard-tour-v1.yaml` mandiri.
2. **G2 — Core Android Standalone:** Package ID baru, reuse `RefreshGate` / Keystore / Room outbox dari `hris-android`, tambah *Monotonic Clock*, `nfc optional`, kamera *wide-frame*.
3. **G3 — Anti-Fraud & 4 Dashboard Web:** Implementasi Trust Score backend, *Client-Safe Projection*, Command Center Superadmin BUJP, Command Center Admin Ronde, & Dashboard Client.
4. **G4 — HRIS Connector (Opsional):** Webhook & API sync dua arah ke `hris-saas` tanpa menciptakan *hard dependency*.
5. **G5 — Controlled Pilot:** Uji 1 site indoor + 1 site outdoor dengan HP BYOD nyata (API 26–36, non-NFC & NFC), skenario kecurangan lapangan, serta baterai 1 shift penuh.
6. **G6 — Scale & Release:** Load test ≥ 500–1.000 petugas bersamaan + lonjakan sinkronisasi pergantian shift.
