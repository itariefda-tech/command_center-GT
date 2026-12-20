import { ArrowUpRight, BatteryCharging, MapPin, ShieldAlert, Smartphone, Wifi } from 'lucide-react';
import type { Checkpoint, GuardOfficer, PatrolScanRecord, SiteProject } from '../types/guardTour';
import { formatElapsed, tierLabel } from '../lib/trustScore';
import { PatrolMap } from './PatrolMap';
import { AvatarImg } from './AvatarImg';

interface MonitoringViewProps {
  site: SiteProject;
  checkpoints: Checkpoint[];
  guards: GuardOfficer[];
  scans: PatrolScanRecord[];
  outboxCount: number;
  selectedCheckpointId: string | null;
  onSelectCheckpoint: (id: string) => void;
  onSimulateCheckpoint: (id: string) => void;
  onOpenReports: () => void;
  onTriggerSos: (guardId: string) => void;
  onWelfareCheck: (guardId: string) => void;
  liveElapsedSeconds: number;
  sosActive: boolean;
}

export function MonitoringView({
  site,
  checkpoints,
  guards,
  scans,
  outboxCount,
  selectedCheckpointId,
  onSelectCheckpoint,
  onSimulateCheckpoint,
  onOpenReports,
  onTriggerSos,
  onWelfareCheck,
  liveElapsedSeconds,
  sosActive,
}: MonitoringViewProps) {
  const scannedCount = checkpoints.filter((c) => c.status === 'scanned').length;
  const flaggedCount = scans.filter((s) => s.verdict === 'FLAGGED' && s.reviewStatus === 'pending_review').length;
  const reviewCount = scans.filter((s) => s.verdict === 'NEEDS_REVIEW' && s.reviewStatus === 'pending_review').length;
  const avgTrust =
    scans.length > 0
      ? Math.round(scans.reduce((acc, s) => acc + s.trustScore, 0) / scans.length)
      : 0;
  const lowBatteryGuards = guards.filter((g) => g.batteryPct < 30).length;

  const selectedCp =
    checkpoints.find((c) => c.id === selectedCheckpointId) ?? checkpoints[0] ?? null;

  const slaRemainingSec = Math.max(0, site.slaWindowMinutes * 60 - liveElapsedSeconds);
  const slaPercent = Math.min(100, Math.round((scannedCount / Math.max(1, checkpoints.length)) * 100));

  return (
    <div className="flex flex-col gap-5">
      {/* 4-column flat metric strip (single level elevation, no nested cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Penyelesaian Ronde {site.currentRound}/{site.roundsPerShift}</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#13202A] font-mono tabular-nums">
              {scannedCount}/{checkpoints.length}
            </span>
            <span className="text-xs text-[#15936B] font-medium tabular-nums">
              {slaPercent}% titik
            </span>
          </div>
          <div className="mt-2.5 h-1.5 bg-[#E3EAE7] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#15936B] rounded-full transition-transform origin-left"
              style={{ width: `${slaPercent}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Rata-rata Trust Score</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#13202A] font-mono tabular-nums">
              {avgTrust}
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">/ 100 poin</span>
          </div>
          <p className="mt-2 text-xs text-[#64717B]">
            {avgTrust >= 85
              ? 'Integritas patroli tinggi'
              : avgTrust >= 60
                ? 'Perlu tinjauan anomali minor'
                : 'Risiko kecurangan tinggi'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReports}
          className="text-left bg-white border border-[#D5DEDB] hover:border-[#2870BD] rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64717B]">Antrean Audit Danru</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#64717B]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#13202A] font-mono tabular-nums">
              {flaggedCount + reviewCount}
            </span>
            <span className="text-xs text-[#D93F3C] font-medium tabular-nums">
              {flaggedCount} flagged
            </span>
          </div>
          <p className="mt-2 text-xs text-[#64717B] tabular-nums">
            {reviewCount} perlu review · klik untuk tinjau
          </p>
        </button>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Batas SLA &amp; Antrean Offline</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#13202A] font-mono tabular-nums">
              {formatElapsed(slaRemainingSec)}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#64717B] tabular-nums">
            {outboxCount} outbox tertunda · {lowBatteryGuards} HP baterai rendah
          </p>
        </div>
      </div>

      {/* Main 2-column balanced split: Interactive Map + Selected Checkpoint Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 min-h-[380px]">
          <PatrolMap
            site={site}
            checkpoints={checkpoints}
            selectedCheckpointId={selectedCp?.id ?? null}
            onSelectCheckpoint={onSelectCheckpoint}
            sosActive={sosActive}
          />
        </div>

        <div className="lg:col-span-4 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col justify-between gap-5">
          {selectedCp ? (
            <>
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3 border-b border-[#E3EAE7] pb-3.5">
                  <div>
                    <div className="text-xs font-mono text-[#64717B] tabular-nums">
                      {selectedCp.code} · {selectedCp.floorLabel}
                    </div>
                    <h3 className="mt-0.5 text-lg font-semibold text-[#13202A]">
                      {selectedCp.name}
                    </h3>
                    <div className="mt-1 text-xs text-[#64717B]">
                      {selectedCp.zone} · {tierLabel(selectedCp.tier)}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      selectedCp.status === 'scanned'
                        ? 'text-[#15936B]'
                        : selectedCp.status === 'flagged'
                          ? 'text-[#D93F3C]'
                          : selectedCp.status === 'next'
                            ? 'text-[#2870BD]'
                            : 'text-[#64717B]'
                    }`}
                  >
                    {selectedCp.status === 'scanned'
                      ? 'Selesai'
                      : selectedCp.status === 'flagged'
                        ? 'Flagged'
                        : selectedCp.status === 'next'
                          ? 'Berikutnya'
                          : 'Menunggu'}
                  </span>
                </div>

                {/* Spec rows separated cleanly by hairlines (no nested bordered boxes) */}
                <dl className="divide-y divide-[#EEF3F1] text-xs">
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">Radius geofence aktif</dt>
                    <dd className="font-mono font-semibold text-[#13202A] tabular-nums">
                      {selectedCp.radiusMeters} m ({selectedCp.indoor ? 'Indoor' : 'Outdoor'})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">Versi kunci QR (HMAC)</dt>
                    <dd className="font-mono font-medium text-[#13202A] tabular-nums">
                      key_v{selectedCp.qrKeyVersion}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">Tag NFC on-metal</dt>
                    <dd className="font-mono font-medium text-[#13202A] tabular-nums truncate max-w-[165px]">
                      {selectedCp.nfcUid ?? 'Belum di-bind'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">BSSID Wi-Fi referensi</dt>
                    <dd className="font-mono font-medium text-[#13202A] tabular-nums">
                      {selectedCp.wifiExpectedBssid ?? 'Tidak digunakan'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">Baterai BLE Beacon</dt>
                    <dd className="font-mono font-medium tabular-nums text-[#13202A]">
                      {selectedCp.bleBatteryPct !== null ? (
                        <span className={selectedCp.bleBatteryPct < 35 ? 'text-[#B96F1B]' : 'text-[#15936B]'}>
                          {selectedCp.bleBatteryPct}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#64717B]">Selfie wajib (require_selfie)</dt>
                    <dd className="font-medium text-[#13202A]">
                      {selectedCp.requireSelfie || site.requireSelfie ? 'Ya, wajib' : 'Opsional'}
                    </dd>
                  </div>
                </dl>

                <div>
                  <div className="text-xs font-medium text-[#64717B] mb-1.5">
                    Checklist area saat scan
                  </div>
                  <ul className="space-y-1 text-xs text-[#13202A]">
                    {selectedCp.areaChecklist.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#64717B] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSimulateCheckpoint(selectedCp.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#112437] text-white text-sm font-medium hover:bg-[#1B3650] transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-4 h-4" />
                Uji Scan di Simulator Petugas
              </button>
            </>
          ) : (
            <div className="text-sm text-[#64717B] py-12 text-center">
              Belum ada checkpoint pada site ini. Tambahkan melalui menu Setup Rute.
            </div>
          )}
        </div>
      </div>

      {/* Guard Officer BYOD Health & Welfare Roster */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E3EAE7]">
          <div>
            <h2 className="text-[15px] font-semibold text-[#13202A]">
              Petugas Aktif &amp; Kesehatan Perangkat BYOD
            </h2>
            <p className="text-xs text-[#64717B]">
              Shift {site.shiftLabel} · Jendela offline site maks{' '}
              <span className="font-mono tabular-nums">{site.offlineMaxAgeMinutes}</span> menit
            </p>
          </div>
          <div className="text-xs text-[#64717B] tabular-nums">
            {guards.length} personel ditugaskan
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E3EAE7] text-[11px] font-semibold text-[#64717B] bg-[#F7FAF9]">
                <th className="py-2.5 px-5">Petugas</th>
                <th className="py-2.5 px-3">Perangkat BYOD</th>
                <th className="py-2.5 px-3">Sensor NFC</th>
                <th className="py-2.5 px-3 text-right">Baterai</th>
                <th className="py-2.5 px-3">Titik Terakhir</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-5 text-right">Aksi Keselamatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F1] text-xs">
              {guards.map((g) => (
                <tr key={g.id} className="hover:bg-[#F7FAF9] transition-colors">
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <AvatarImg
                        src={g.avatarUrl}
                        alt={g.name}
                        className="w-8 h-8 rounded-full object-cover object-top shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-[#13202A]">{g.name}</div>
                        <div className="text-[11px] text-[#64717B] font-mono tabular-nums">
                          {g.badgeNo} · {g.role}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-[#13202A]">{g.deviceModel}</div>
                    <div className="text-[11px] text-[#64717B] font-mono tabular-nums">
                      Android API {g.androidApi}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        g.hasNfc ? 'text-[#15936B]' : 'text-[#B96F1B]'
                      }`}
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      {g.hasNfc ? 'Tersedia' : 'Tidak ada (fallback QR)'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center justify-end gap-1 font-semibold ${
                        g.batteryPct < 30 ? 'text-[#D93F3C]' : 'text-[#13202A]'
                      }`}
                    >
                      <BatteryCharging className="w-3.5 h-3.5 text-[#64717B]" />
                      {g.batteryPct}%
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-mono font-medium text-[#13202A] tabular-nums">
                      {g.currentCheckpointCode}
                    </div>
                    <div className="text-[11px] text-[#64717B] tabular-nums">{g.lastSyncAt}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-semibold ${
                        g.status === 'sos'
                          ? 'text-[#D93F3C]'
                          : g.status === 'on_patrol'
                            ? 'text-[#15936B]'
                            : g.status === 'offline'
                              ? 'text-[#B96F1B]'
                              : 'text-[#64717B]'
                      }`}
                    >
                      {g.status === 'sos'
                        ? 'SOS Darurat'
                        : g.status === 'on_patrol'
                          ? 'Patroli Aktif'
                          : g.status === 'offline'
                            ? 'Mode Offline'
                            : 'Siaga'}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onWelfareCheck(g.id)}
                        className="px-2.5 py-1.5 rounded-md border border-[#D5DEDB] text-[#13202A] hover:bg-[#EEF3F1] font-medium transition-colors"
                      >
                        Welfare Check
                      </button>
                      <button
                        type="button"
                        onClick={() => onTriggerSos(g.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#D93F3C] text-white hover:bg-[#B8322F] font-medium transition-colors"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        SOS
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
