import { useState } from 'react';
import { Check, Nfc, Plus, Trash2, X } from 'lucide-react';
import type {
  Checkpoint,
  SetupRequest,
  SiteProject,
  VerificationTier,
} from '../types/guardTour';
import {
  clampRadiusMeters,
  getCheckpointLimitForPlan,
  tierLabel,
} from '../lib/trustScore';

interface SetupApprovalViewProps {
  site: SiteProject;
  checkpoints: Checkpoint[];
  setupRequests: SetupRequest[];
  onAddCheckpoint: (cp: Checkpoint) => void;
  onUpdateRadius: (id: string, radius: number) => void;
  onBindNfc: (id: string) => void;
  onDeleteCheckpoint: (id: string) => void;
  onDecideSetupRequest: (id: string, status: 'approved' | 'rejected') => void;
}

export function SetupApprovalView({
  site,
  checkpoints,
  setupRequests,
  onAddCheckpoint,
  onUpdateRadius,
  onBindNfc,
  onDeleteCheckpoint,
  onDecideSetupRequest,
}: SetupApprovalViewProps) {
  const limit = getCheckpointLimitForPlan(site.plan);
  const [code, setCode] = useState(`CP-0${checkpoints.length + 1}`);
  const [name, setName] = useState('');
  const [zone, setZone] = useState('Perimeter');
  const [floorLabel, setFloorLabel] = useState('GF Outdoor');
  const [radiusMeters, setRadiusMeters] = useState(site.defaultRadiusMeters);
  const [tier, setTier] = useState<VerificationTier>('tier_1_nfc_wifi');
  const [indoor, setIndoor] = useState(false);
  const [requireSelfie, setRequireSelfie] = useState(site.requireSelfie);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setFormError('Kode dan nama checkpoint wajib diisi.');
      return;
    }
    if (checkpoints.length >= limit) {
      setFormError(`Batas maksimum ${limit} checkpoint untuk paket ${site.plan} telah tercapai.`);
      return;
    }
    setFormError(null);
    const nextOrder = checkpoints.length + 1;
    const newCp: Checkpoint = {
      id: `cp-custom-${Date.now()}`,
      siteId: site.id,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      zone: zone.trim() || 'Umum',
      floorLabel: floorLabel.trim() || (indoor ? 'Indoor' : 'Outdoor'),
      orderIndex: nextOrder,
      coords: {
        lat: Number((site.center.lat + (Math.random() - 0.5) * 0.0007).toFixed(6)),
        lng: Number((site.center.lng + (Math.random() - 0.5) * 0.0007).toFixed(6)),
      },
      mapX: Math.min(86, Math.max(16, 20 + ((nextOrder * 17) % 64))),
      mapY: Math.min(76, Math.max(24, 28 + ((nextOrder * 23) % 48))),
      radiusMeters: clampRadiusMeters(radiusMeters),
      tier,
      indoor,
      nfcUid: null,
      bleBatteryPct: tier === 'tier_2_ble_dynqr' ? 100 : null,
      wifiExpectedBssid: indoor ? site.wifiBaselineBssids[0] ?? 'a4:2b:8c:10:01:0a' : null,
      qrKeyVersion: 1,
      requireSelfie,
      status: 'pending',
      lastScanAt: null,
      areaChecklist: ['Area aman & bersih', 'Pencahayaan memadai'],
    };
    onAddCheckpoint(newCp);
    setCode(`CP-${String(nextOrder + 1).padStart(2, '0')}`);
    setName('');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Dynamic Plan Limit Header */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#13202A]">
            Setup Rute &amp; Kuota Checkpoint ({site.projectName})
          </h2>
          <p className="text-xs text-[#64717B]">
            Paket <strong className="capitalize text-[#13202A]">{site.plan}</strong> ·{' '}
            {site.roundsPerShift} ronde/shift · Interval {site.roundIntervalMinutes} mnt · SLA{' '}
            {site.slaWindowMinutes} mnt
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#64717B]">Penggunaan Titik</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#13202A]">
            {checkpoints.length} / {limit}
          </div>
        </div>
      </div>

      {/* Add Checkpoint Form + Checkpoint CRUD Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-3.5"
        >
          <h3 className="text-[15px] font-semibold text-[#13202A]">
            Tambah Checkpoint Baru
          </h3>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="cp-code" className="block text-[11px] font-medium text-[#64717B] mb-1">
                Kode
              </label>
              <input
                id="cp-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#D5DEDB] text-xs font-mono text-[#13202A]"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="cp-name" className="block text-[11px] font-medium text-[#64717B] mb-1">
                Nama Titik
              </label>
              <input
                id="cp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Ruang Genset B2"
                className="w-full px-2.5 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cp-zone" className="block text-[11px] font-medium text-[#64717B] mb-1">
                Zona
              </label>
              <input
                id="cp-zone"
                type="text"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
              />
            </div>
            <div>
              <label htmlFor="cp-floor" className="block text-[11px] font-medium text-[#64717B] mb-1">
                Lantai / Label
              </label>
              <input
                id="cp-floor"
                type="text"
                value={floorLabel}
                onChange={(e) => setFloorLabel(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cp-tier" className="block text-[11px] font-medium text-[#64717B] mb-1">
              Tier Verifikasi Hardware
            </label>
            <select
              id="cp-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as VerificationTier)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A] bg-white"
            >
              <option value="tier_0_qr">Tier 0 — Signed QR + Foto + GPS</option>
              <option value="tier_1_nfc_wifi">Tier 1 — NFC On-Metal + Wi-Fi BSSID</option>
              <option value="tier_2_ble_dynqr">Tier 2 — BLE Beacon / Dynamic QR</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-medium text-[#64717B] mb-1">
              <label htmlFor="cp-radius">Radius Geofence (clamp 5–50m)</label>
              <span className="font-mono font-semibold text-[#13202A] tabular-nums">
                {radiusMeters} m
              </span>
            </div>
            <input
              id="cp-radius"
              type="range"
              min={5}
              max={50}
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              className="w-full accent-[#112437]"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#13202A]">
              <input
                type="checkbox"
                checked={indoor}
                onChange={(e) => setIndoor(e.target.checked)}
                className="accent-[#112437]"
              />
              Titik Indoor
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#13202A]">
              <input
                type="checkbox"
                checked={requireSelfie}
                onChange={(e) => setRequireSelfie(e.target.checked)}
                className="accent-[#112437]"
              />
              Wajib Selfie
            </label>
          </div>

          {formError && (
            <p className="text-xs text-[#D93F3C] font-medium">{formError}</p>
          )}

          <button
            type="submit"
            className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambahkan ke Rute
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E3EAE7]">
            <h3 className="text-[15px] font-semibold text-[#13202A]">
              Daftar Checkpoint Aktif
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E3EAE7] text-[11px] font-semibold text-[#64717B] bg-[#F7FAF9]">
                  <th className="py-2.5 px-4">Titik</th>
                  <th className="py-2.5 px-3">Tier</th>
                  <th className="py-2.5 px-3">Radius (5–50m)</th>
                  <th className="py-2.5 px-3">NFC UID</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F1] text-xs">
                {checkpoints.map((cp) => (
                  <tr key={cp.id} className="hover:bg-[#F7FAF9]">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#13202A]">
                        {cp.code} — {cp.name}
                      </div>
                      <div className="text-[11px] text-[#64717B]">
                        {cp.zone} · {cp.floorLabel}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#13202A] whitespace-nowrap">
                      {tierLabel(cp.tier)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={5}
                          max={50}
                          value={cp.radiusMeters}
                          aria-label={`Ubah radius geofence ${cp.code}`}
                          onChange={(e) => onUpdateRadius(cp.id, Number(e.target.value))}
                          className="w-20 accent-[#112437]"
                        />
                        <span className="font-mono font-semibold tabular-nums text-[#13202A] w-9">
                          {cp.radiusMeters}m
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] tabular-nums text-[#64717B] whitespace-nowrap">
                      {cp.nfcUid ?? 'Belum di-bind'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onBindNfc(cp.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D5DEDB] text-[#13202A] hover:bg-[#EEF3F1] font-medium transition-colors"
                        >
                          <Nfc className="w-3.5 h-3.5" />
                          {cp.nfcUid ? 'Re-bind' : 'Bind NFC'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCheckpoint(cp.id)}
                          aria-label={`Hapus checkpoint ${cp.code}`}
                          className="p-1.5 rounded-md border border-[#D5DEDB] text-[#64717B] hover:text-[#D93F3C] hover:border-[#F0B8B6] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Setup Approval Queue (guard_tour_setup_requests) */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E3EAE7] flex items-center justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-[#13202A]">
              Pengajuan Perubahan Rute (Setup Approval)
            </h3>
            <p className="text-xs text-[#64717B]">
              Terpisah dari tabel cuti — disimpan di domain <span className="font-mono">guard_tour_setup_requests</span>
            </p>
          </div>
          <span className="text-xs text-[#64717B] tabular-nums">
            {setupRequests.filter((r) => r.status === 'pending').length} menunggu
          </span>
        </div>

        <div className="divide-y divide-[#EEF3F1]">
          {setupRequests.map((req) => (
            <div
              key={req.id}
              className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs"
            >
              <div className="max-w-2xl">
                <div className="font-semibold text-[#13202A] text-sm">
                  {req.routeName}
                </div>
                <div className="mt-0.5 text-[#64717B] tabular-nums">
                  {req.requestedBy} · {req.requestedAt} · {req.roundsPerShift} ronde · radius{' '}
                  {req.radiusMeters}m · {req.checkpointCount} titik · mode {req.scanMethod.toUpperCase()}
                </div>
                <p className="mt-1.5 text-[#13202A]">{req.reason}</p>
              </div>

              {req.status === 'pending' ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDecideSetupRequest(req.id, 'approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15936B] text-white font-semibold hover:bg-[#117A58] transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Setujui
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecideSetupRequest(req.id, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D5DEDB] text-[#D93F3C] font-semibold hover:bg-[#FDEEEC] transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    Tolak
                  </button>
                </div>
              ) : (
                <span
                  className={`font-semibold whitespace-nowrap ${
                    req.status === 'approved' ? 'text-[#15936B]' : 'text-[#D93F3C]'
                  }`}
                >
                  {req.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
