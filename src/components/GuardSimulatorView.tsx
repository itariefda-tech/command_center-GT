import { useMemo, useState } from 'react';
import {
  CloudOff,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  Checkpoint,
  GuardOfficer,
  OutboxQueueItem,
  ScanEvaluationInput,
  ScanMethod,
  SiteProject,
} from '../types/guardTour';
import {
  evaluateCheckpointScan,
  flagLabel,
  formatElapsed,
  methodLabel,
  verdictLabel,
} from '../lib/trustScore';
import { ASSETS } from '../data/seedData';
import { AvatarImg } from './AvatarImg';
import { EvidenceExplainer } from './EvidenceExplainer';

interface GuardSimulatorViewProps {
  site: SiteProject;
  checkpoints: Checkpoint[];
  guards: GuardOfficer[];
  initialCheckpointId: string | null;
  outbox: OutboxQueueItem[];
  onSubmitScanOnline: (
    input: ScanEvaluationInput,
    guard: GuardOfficer,
    checklistPassed: string[],
    note: string,
    photoUrl: string,
    isFraudDemoPhoto: boolean,
  ) => void;
  onEnqueueOffline: (
    input: ScanEvaluationInput,
    checklistPassed: string[],
    note: string,
    photoUrl: string,
    isFraudDemoPhoto: boolean,
  ) => void;
  onSyncOutbox: () => void;
  onTriggerSos: (guardId: string) => void;
  liveElapsedSeconds: number;
}

const METHODS: ScanMethod[] = [
  'nfc_crypto',
  'signed_qr',
  'dynamic_qr',
  'ble_eid',
  'fallback_no_nfc',
  'manual_damaged',
];

export function GuardSimulatorView({
  site,
  checkpoints,
  guards,
  initialCheckpointId,
  outbox,
  onSubmitScanOnline,
  onEnqueueOffline,
  onSyncOutbox,
  onTriggerSos,
  liveElapsedSeconds,
}: GuardSimulatorViewProps) {
  const activeGuard = guards[0];
  const [cpId, setCpId] = useState<string>(
    initialCheckpointId ?? checkpoints[0]?.id ?? '',
  );
  const selectedCp =
    checkpoints.find((c) => c.id === cpId) ?? checkpoints[0];

  const [method, setMethod] = useState<ScanMethod>(
    selectedCp?.indoor ? 'signed_qr' : 'signed_qr',
  );
  const [note, setNote] = useState('Area aman, penerangan berfungsi baik.');
  const [checkedItems, setCheckedItems] = useState<string[]>(
    selectedCp?.areaChecklist ?? [],
  );

  // Interactive attack & field condition toggles
  const [screenRecapture, setScreenRecapture] = useState(false);
  const [fakeGps, setFakeGps] = useState(false);
  const [coarseGps, setCoarseGps] = useState(false);
  const [bssidDrift, setBssidDrift] = useState(false);
  const [clockRollback, setClockRollback] = useState(false);
  const [coMovement, setCoMovement] = useState(false);
  const [impossibleJump, setImpossibleJump] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [selfieProvided, setSelfieProvided] = useState(true);
  const [lastFeedback, setLastFeedback] = useState<{
    title: string;
    detail: string;
    tone: 'green' | 'amber' | 'red';
  } | null>(null);

  const handleCheckpointChange = (newId: string) => {
    setCpId(newId);
    const nextCp = checkpoints.find((c) => c.id === newId);
    if (nextCp) {
      setCheckedItems(nextCp.areaChecklist);
    }
    setLastFeedback(null);
  };

  const applyPreset = (preset: 'clean' | 'qr_screen' | 'fake_gps' | 'no_nfc' | 'offline_cheat') => {
    setScreenRecapture(false);
    setFakeGps(false);
    setCoarseGps(false);
    setBssidDrift(false);
    setClockRollback(false);
    setCoMovement(false);
    setImpossibleJump(false);
    setOfflineMode(false);
    setSelfieProvided(true);

    if (preset === 'clean') {
      setMethod(selectedCp?.indoor ? 'nfc_crypto' : 'signed_qr');
      setNote('Pemeriksaan rutin normal, tidak ada anomali.');
    } else if (preset === 'qr_screen') {
      setMethod('signed_qr');
      setScreenRecapture(true);
      setCoarseGps(true);
      setNote('Simulasi scan foto QR dari layar HP lain di pos jaga.');
    } else if (preset === 'fake_gps') {
      setMethod('signed_qr');
      setFakeGps(true);
      setImpossibleJump(true);
      setNote('Simulasi aplikasi mock location aktif saat patroli.');
    } else if (preset === 'no_nfc') {
      setMethod('fallback_no_nfc');
      setBssidDrift(true);
      setNote('HP karyawan belum ada NFC, dialihkan ke fallback QR.');
    } else if (preset === 'offline_cheat') {
      setMethod('signed_qr');
      setOfflineMode(true);
      setClockRollback(true);
      setNote('Mode offline basement dengan jam sistem dimundurkan 2 jam.');
    }
    setLastFeedback(null);
  };

  const evalInput: ScanEvaluationInput | null = useMemo(() => {
    if (!selectedCp) return null;
    const distanceOffset = fakeGps ? 0.0025 : impossibleJump ? 0.0018 : 0.00004;
    return {
      checkpoint: selectedCp,
      site,
      method,
      userCoords: {
        lat: selectedCp.coords.lat + distanceOffset,
        lng: selectedCp.coords.lng + distanceOffset * 0.6,
      },
      gpsAccuracyMeters: coarseGps ? 46 : selectedCp.indoor ? 18 : 8,
      gpsSamplesCount: coarseGps ? 1 : 4,
      wifiMatchedCount: selectedCp.indoor ? (bssidDrift ? 1 : screenRecapture ? 0 : 2) : 0,
      bleRssiDbm: selectedCp.tier === 'tier_2_ble_dynqr' ? -62 : null,
      isMockLocation: fakeGps,
      playIntegrityPassed: !fakeGps,
      deviceBound: true,
      stepDeltaSinceLastScan: impossibleJump ? 5 : 92,
      intervalSecondsFromLastScan: impossibleJump ? 14 : 185,
      distanceFromLastScanMeters: impossibleJump ? 260 : 88,
      wideFramePhotoValid: !screenRecapture,
      screenRecaptureDetected: screenRecapture,
      selfieProvided,
      clockDriftSeconds: clockRollback ? -7200 : 0,
      coMovementDetected: coMovement,
      isOfflineReplay: offlineMode,
    };
  }, [
    selectedCp,
    site,
    method,
    fakeGps,
    coarseGps,
    bssidDrift,
    screenRecapture,
    selfieProvided,
    clockRollback,
    coMovement,
    impossibleJump,
    offlineMode,
  ]);

  const previewResult = useMemo(() => {
    if (!evalInput) return null;
    return evaluateCheckpointScan(evalInput);
  }, [evalInput]);

  const handleSubmit = () => {
    if (!evalInput || !selectedCp || !activeGuard || !previewResult) return;
    const isFraudPhoto = screenRecapture;
    const photoUrl = isFraudPhoto ? ASSETS.fraudScreenPhoto : ASSETS.realWallPhoto;

    if (offlineMode) {
      onEnqueueOffline(evalInput, checkedItems, note, photoUrl, isFraudPhoto);
      setLastFeedback({
        title: `Disimpan ke Outbox Terenkripsi (${selectedCp.code})`,
        detail: `Monotonic clock direkam (${formatElapsed(liveElapsedSeconds)}). Tekan Sinkronisasi Outbox saat sinyal kembali.`,
        tone: 'amber',
      });
    } else {
      onSubmitScanOnline(evalInput, activeGuard, checkedItems, note, photoUrl, isFraudPhoto);
      setLastFeedback({
        title: `${verdictLabel(previewResult.verdict)} · Skor ${previewResult.trustScore}/100`,
        detail:
          previewResult.verdict === 'VERIFIED'
            ? `Scan ${selectedCp.code} otomatis tercatat ke laporan SLA.`
            : previewResult.verdict === 'NEEDS_REVIEW'
              ? `Scan ${selectedCp.code} disimpan dan masuk antrean review Danru.`
              : `Scan ${selectedCp.code} ditandai indikasi curang dan masuk antrean investigasi.`,
        tone:
          previewResult.verdict === 'VERIFIED'
            ? 'green'
            : previewResult.verdict === 'NEEDS_REVIEW'
              ? 'amber'
              : 'red',
      });
    }
  };

  if (!selectedCp || !activeGuard || !previewResult) {
    return (
      <div className="bg-white border border-[#D5DEDB] rounded-xl p-10 text-center text-sm text-[#64717B]">
        Tidak ada checkpoint tersedia untuk site ini. Tambahkan checkpoint di menu Setup Rute.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Authentic Android BYOD Guard Tour Companion Mockup */}
      <div className="xl:col-span-5 flex justify-center">
        <div
          className="w-full max-w-[390px] rounded-[28px] bg-[#112437] p-2.5 shadow-lg border border-[#1E364E]"
          data-testid="android-simulator-frame"
        >
          <div className="rounded-[22px] overflow-hidden bg-[#EEF3F1] flex flex-col">
            {/* Android Top Header matching EmployeeV2Palette & README contract */}
            <div className="bg-[#112437] text-white px-4 pt-4 pb-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#C7922E] truncate">
                    GUARD TOUR: {site.projectName}
                  </div>
                  <div className="mt-0.5 text-[20px] font-bold tracking-tight leading-tight truncate">
                    {activeGuard.name}
                  </div>
                  <div className="mt-1 text-[11px] text-white/75 tabular-nums">
                    {activeGuard.deviceModel} · API {activeGuard.androidApi}
                  </div>
                </div>
                <AvatarImg
                  src={activeGuard.avatarUrl}
                  alt={activeGuard.name}
                  className="w-11 h-11 rounded-full object-cover object-top border border-white/25 shrink-0"
                />
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] text-white/80 font-mono tabular-nums">
                <span>Ronde {site.currentRound}/{site.roundsPerShift}</span>
                <span>{offlineMode ? 'OFFLINE QUEUE' : 'GPS ±' + (coarseGps ? '46m' : selectedCp.indoor ? '18m' : '8m')}</span>
                <span>{formatElapsed(liveElapsedSeconds)}</span>
              </div>
            </div>

            {/* Simulator Body */}
            <div className="p-4 flex flex-col gap-3.5">
              {/* Target checkpoint selector */}
              <div>
                <label
                  htmlFor="sim-checkpoint-select"
                  className="block text-[11px] font-semibold text-[#64717B] mb-1"
                >
                  Titik Checkpoint Target
                </label>
                <select
                  id="sim-checkpoint-select"
                  value={selectedCp.id}
                  onChange={(e) => handleCheckpointChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-white border border-[#D5DEDB] text-sm font-medium text-[#13202A]"
                >
                  {checkpoints.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.code} — {cp.name} ({cp.floorLabel})
                    </option>
                  ))}
                </select>
              </div>

              {/* Camera Live Preview (no gallery allowed) with animated scan & callouts */}
              <EvidenceExplainer
                compact
                photoUrl={screenRecapture ? ASSETS.fraudScreenPhoto : ASSETS.realWallPhoto}
                alt={
                  screenRecapture
                    ? 'Simulasi foto QR dari layar smartphone lain'
                    : 'Simulasi wide-frame foto checkpoint di dinding lobby'
                }
                isFraudDemoPhoto={screenRecapture}
                gpsAccuracyMeters={coarseGps ? 46 : selectedCp.indoor ? 18 : 8}
                distanceMeters={previewResult.distanceMeters}
                radiusMeters={selectedCp.radiusMeters}
              />

              {/* Equipment / Area Checklist */}
              <div className="bg-white border border-[#D5DEDB] rounded-xl p-3">
                <div className="text-[11px] font-semibold text-[#64717B] mb-2">
                  Checklist Area ({selectedCp.zone})
                </div>
                <div className="space-y-1.5">
                  {selectedCp.areaChecklist.map((item) => {
                    const checked = checkedItems.includes(item);
                    return (
                      <label
                        key={item}
                        className="flex items-center gap-2 text-xs text-[#13202A] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCheckedItems((prev) => [...prev, item]);
                            } else {
                              setCheckedItems((prev) => prev.filter((x) => x !== item));
                            }
                          }}
                          className="accent-[#112437] w-4 h-4 rounded"
                        />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Quick note */}
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                aria-label="Catatan kondisi checkpoint"
                placeholder="Catatan singkat kondisi titik..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#D5DEDB] text-xs text-[#13202A]"
              />

              {/* Action buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#112437] text-white text-sm font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap"
                >
                  {offlineMode ? (
                    <>
                      <CloudOff className="w-4 h-4" />
                      Simpan ke Outbox
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Kirim Scan
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerSos(activeGuard.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl bg-[#D93F3C] text-white text-sm font-semibold hover:bg-[#B8322F] transition-colors whitespace-nowrap"
                >
                  <ShieldAlert className="w-4 h-4" />
                  SOS
                </button>
              </div>

              {lastFeedback && (
                <div
                  className={`rounded-xl px-3 py-2.5 text-xs border ${
                    lastFeedback.tone === 'green'
                      ? 'bg-[#EEF8F4] border-[#B6DFCF] text-[#0B4F3A]'
                      : lastFeedback.tone === 'amber'
                        ? 'bg-[#FCF5EA] border-[#E8CDA3] text-[#7A4608]'
                        : 'bg-[#FDEEEC] border-[#F0B8B6] text-[#7A1718]'
                  }`}
                >
                  <div className="font-semibold">{lastFeedback.title}</div>
                  <div className="mt-0.5 opacity-90">{lastFeedback.detail}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Anti-Cheat Scenario Lab, Live Trust Score Evaluation & Encrypted Outbox */}
      <div className="xl:col-span-7 flex flex-col gap-5">
        {/* Preset & Method Config Panel */}
        <div className="bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-5">
          <div>
            <h2 className="text-[16px] font-semibold text-[#13202A]">
              Laboratorium Uji Anti-Curang &amp; Akurasi
            </h2>
            <p className="mt-0.5 text-xs text-[#64717B]">
              Pilih skenario lapangan atau kecurangan untuk melihat reaksi mesin Trust Score server secara langsung.
            </p>
          </div>

          {/* Preset buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset('clean')}
              className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs font-medium text-[#13202A] hover:bg-[#EEF3F1] transition-colors whitespace-nowrap"
            >
              Patroli Jujur (Clean)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('qr_screen')}
              className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs font-medium text-[#D93F3C] hover:bg-[#FDEEEC] transition-colors whitespace-nowrap"
            >
              Curang: Foto QR di Layar HP
            </button>
            <button
              type="button"
              onClick={() => applyPreset('fake_gps')}
              className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs font-medium text-[#D93F3C] hover:bg-[#FDEEEC] transition-colors whitespace-nowrap"
            >
              Curang: Fake GPS
            </button>
            <button
              type="button"
              onClick={() => applyPreset('no_nfc')}
              className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs font-medium text-[#B96F1B] hover:bg-[#FCF5EA] transition-colors whitespace-nowrap"
            >
              HP Non-NFC Fallback
            </button>
            <button
              type="button"
              onClick={() => applyPreset('offline_cheat')}
              className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs font-medium text-[#B96F1B] hover:bg-[#FCF5EA] transition-colors whitespace-nowrap"
            >
              Offline + Mundurkan Jam
            </button>
          </div>

          {/* Verification Method Selector */}
          <div>
            <div className="text-xs font-medium text-[#64717B] mb-2">
              Metode Verifikasi Checkpoint
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition-colors whitespace-nowrap truncate ${
                    method === m
                      ? 'bg-[#112437] text-white border-[#112437]'
                      : 'bg-white text-[#13202A] border-[#D5DEDB] hover:bg-[#F7FAF9]'
                  }`}
                >
                  {methodLabel(m)}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-2 border-t border-[#E3EAE7]">
            {[
              {
                label: 'Mode Offline (simpan ke Room Outbox)',
                checked: offlineMode,
                onChange: setOfflineMode,
              },
              {
                label: 'Foto QR dari layar HP lain (moiré)',
                checked: screenRecapture,
                onChange: setScreenRecapture,
              },
              {
                label: 'Fake GPS / Mock Location aktif',
                checked: fakeGps,
                onChange: setFakeGps,
              },
              {
                label: 'Akurasi GPS buram (> 35 meter)',
                checked: coarseGps,
                onChange: setCoarseGps,
              },
              {
                label: 'Perubahan BSSID router (drift)',
                checked: bssidDrift,
                onChange: setBssidDrift,
              },
              {
                label: 'Mundurkan jam HP 2 jam (offline)',
                checked: clockRollback,
                onChange: setClockRollback,
              },
              {
                label: 'Joki patroli (2 HP bergerak identik)',
                checked: coMovement,
                onChange: setCoMovement,
              },
              {
                label: 'Lompatan lokasi tak wajar (teleport)',
                checked: impossibleJump,
                onChange: setImpossibleJump,
              },
              {
                label: 'Lampirkan selfie wajib petugas',
                checked: selfieProvided,
                onChange: setSelfieProvided,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-3 py-1 text-xs text-[#13202A] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="accent-[#112437] w-4 h-4 shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Live Trust Score Breakdown (Server-Owned Preview) */}
        <div className="bg-white border border-[#D5DEDB] rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E3EAE7]">
            <div className="flex items-center gap-2.5">
              {previewResult.verdict === 'VERIFIED' ? (
                <ShieldCheck className="w-5 h-5 text-[#15936B]" />
              ) : (
                <ShieldAlert
                  className={`w-5 h-5 ${
                    previewResult.verdict === 'NEEDS_REVIEW'
                      ? 'text-[#B96F1B]'
                      : 'text-[#D93F3C]'
                  }`}
                />
              )}
              <div>
                <h3 className="text-[15px] font-semibold text-[#13202A]">
                  Evaluasi Trust Score Server
                </h3>
                <p className="text-xs text-[#64717B]">
                  {verdictLabel(previewResult.verdict)} · Jarak{' '}
                  <span className="font-mono tabular-nums">{previewResult.distanceMeters}m</span>{' '}
                  (radius {selectedCp.radiusMeters}m)
                </p>
              </div>
            </div>
            <div className="text-right">
              <div
                className={`text-3xl font-bold font-mono tabular-nums ${
                  previewResult.verdict === 'VERIFIED'
                    ? 'text-[#15936B]'
                    : previewResult.verdict === 'NEEDS_REVIEW'
                      ? 'text-[#B96F1B]'
                      : 'text-[#D93F3C]'
                }`}
                data-testid="live-trust-score"
              >
                {previewResult.trustScore}
                <span className="text-sm font-normal text-[#64717B]">/100</span>
              </div>
            </div>
          </div>

          <div className="mt-3 divide-y divide-[#EEF3F1]">
            {previewResult.breakdown.map((row) => (
              <div
                key={row.category}
                className="py-2 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <span className="font-medium text-[#13202A]">{row.category}</span>
                  <span className="text-[#64717B]"> · {row.detail}</span>
                </div>
                <span
                  className={`font-mono font-semibold tabular-nums whitespace-nowrap ${
                    row.points < 0
                      ? 'text-[#D93F3C]'
                      : row.points < row.maxPoints * 0.65
                        ? 'text-[#B96F1B]'
                        : 'text-[#15936B]'
                  }`}
                >
                  {row.points > 0 ? `+${row.points}` : row.points} / {row.maxPoints}
                </span>
              </div>
            ))}
          </div>

          {previewResult.flags.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[#E3EAE7] text-xs text-[#64717B]">
              <span className="font-semibold text-[#13202A]">Flag terdeteksi: </span>
              {previewResult.flags.map((f) => flagLabel(f)).join(' · ')}
            </div>
          )}
        </div>

        {/* Encrypted Outbox Queue (mirrors Room + WorkManager A4) */}
        <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E3EAE7]">
            <div>
              <h3 className="text-[15px] font-semibold text-[#13202A]">
                Antrean Outbox Terenkripsi ({outbox.length})
              </h3>
              <p className="text-xs text-[#64717B]">
                Room AES-GCM + Monotonic Clock · Sinkronisasi idempotent berurutan berdasarkan waktu perangkat
              </p>
            </div>
            <button
              type="button"
              onClick={onSyncOutbox}
              disabled={outbox.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2870BD] text-white text-xs font-semibold hover:bg-[#1F5C9E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sinkronisasi Outbox
            </button>
          </div>

          {outbox.length === 0 ? (
            <div className="px-5 py-6 text-xs text-[#64717B] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#15936B]" />
              Antrean kosong. Aktifkan <strong>Mode Offline</strong> lalu klik Simpan ke Outbox untuk menguji sinkronisasi tertunda.
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF3F1]">
              {outbox.map((item) => (
                <li
                  key={item.eventUuid}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#13202A]">
                      {item.checkpointCode} — {item.checkpointName}
                    </div>
                    <div className="text-[11px] text-[#64717B] font-mono tabular-nums">
                      UUID {item.eventUuid.slice(0, 13)} · {item.capturedAt} ·{' '}
                      {methodLabel(item.method)}
                    </div>
                  </div>
                  <span className="font-medium text-[#B96F1B] whitespace-nowrap">
                    Menunggu sinkronisasi
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
