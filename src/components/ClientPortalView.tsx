import { useState } from 'react';
import { CheckCircle2, Download, MessageSquare, Plus } from 'lucide-react';
import type {
  Checkpoint,
  OpsLogEntry,
  PatrolScanRecord,
  SetupRequest,
  SiteProject,
} from '../types/guardTour';
import { projectClientSafeScan } from '../lib/trustScore';

interface ClientPortalViewProps {
  site: SiteProject;
  checkpoints: Checkpoint[];
  scans: PatrolScanRecord[];
  opsLogs: OpsLogEntry[];
  onSubmitClientFeedback: (logId: string, feedback: string) => void;
  onAcknowledgeLog: (logId: string) => void;
  onSubmitClientPointRequest: (req: SetupRequest) => void;
}

export function ClientPortalView({
  site,
  checkpoints,
  scans,
  opsLogs,
  onSubmitClientFeedback,
  onAcknowledgeLog,
  onSubmitClientPointRequest,
}: ClientPortalViewProps) {
  const safeScans = scans.map(projectClientSafeScan);
  const verifiedCount = safeScans.filter((s) => s.statusLabel === 'Terverifikasi').length;
  const verifyingCount = safeScans.filter((s) => s.statusLabel === 'Sedang Diverifikasi').length;
  const scannedCps = checkpoints.filter((c) => c.status === 'scanned').length;
  const slaPct =
    checkpoints.length > 0 ? Math.round((scannedCps / checkpoints.length) * 100) : 0;

  // Client ONLY sees entries explicitly marked clientVisible === true
  const clientLogs = opsLogs.filter((l) => l.clientVisible !== false && l.type !== 'handover');

  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [reqTitle, setReqTitle] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSent, setReqSent] = useState(false);

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim() || !reqReason.trim()) {
      setReqError('Nama area dan alasan pengajuan wajib diisi.');
      return;
    }
    setReqError(null);
    onSubmitClientPointRequest({
      id: `req-client-${Date.now()}`,
      siteId: site.id,
      source: 'client',
      requestedBy: `PIC ${site.clientName}`,
      requestedAt: 'Baru saja',
      routeName: reqTitle.trim(),
      roundsPerShift: site.roundsPerShift,
      roundIntervalMinutes: site.roundIntervalMinutes,
      slaWindowMinutes: site.slaWindowMinutes,
      radiusMeters: site.defaultRadiusMeters,
      scanMethod: 'qr',
      requireSelfie: true,
      checkpointCount: 1,
      reason: reqReason.trim(),
      status: 'pending',
    });
    setReqTitle('');
    setReqReason('');
    setReqSent(true);
  };

  const handleDownloadClientCsv = () => {
    const header = 'Kode CP,Checkpoint,Waktu,Ronde,Status,Ringkasan';
    const rows = safeScans.map((s) =>
      [s.checkpointCode, s.checkpointName, s.capturedAt, s.roundNo, s.statusLabel, s.summaryText]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sla-report-${site.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Executive Client Header Banner */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#64717B]">
            Portal Transparansi Layanan · {site.clientName}
          </div>
          <h2 className="text-lg font-semibold text-[#13202A] mt-0.5">
            {site.projectName} ({site.city})
          </h2>
          <p className="text-xs text-[#64717B] mt-0.5">
            Shift {site.shiftLabel} · Dikelola oleh {site.tenantName}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadClientCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh Laporan SLA
        </button>
      </div>

      {/* Clean Client-Safe KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Kepatuhan Patroli Ronde {site.currentRound}</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#13202A]">
              {slaPct}%
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">
              ({scannedCps}/{checkpoints.length} titik selesai)
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Kunjungan Terverifikasi</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#15936B]">
              {verifiedCount}
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">
              {verifyingCount} sedang diverifikasi pengawas
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Laporan Fasilitas &amp; Gate</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#13202A]">
              {clientLogs.length}
            </span>
            <span className="text-xs text-[#64717B]">dipublikasikan ke pemilik tempat</span>
          </div>
        </div>
      </div>

      {/* Main Split: Verified Patrol Summary + Client Request Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E3EAE7]">
            <h3 className="text-[15px] font-semibold text-[#13202A]">
              Ringkasan Kunjungan Area Patroli
            </h3>
            <p className="text-xs text-[#64717B]">
              Catatan internal dan investigasi teknis tidak ditampilkan di portal sebelum verifikasi pengawas selesai.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#E3EAE7] text-[11px] font-semibold text-[#64717B] bg-[#F7FAF9]">
                  <th className="py-2.5 px-5">Waktu</th>
                  <th className="py-2.5 px-3">Area Checkpoint</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-5">Keterangan Resmi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F1] text-xs">
                {safeScans.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-5 font-mono tabular-nums text-[#13202A] whitespace-nowrap">
                      {s.capturedAt}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#13202A] whitespace-nowrap">
                      {s.checkpointCode} · {s.checkpointName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          s.statusLabel === 'Terverifikasi'
                            ? 'text-[#15936B]'
                            : s.statusLabel === 'Sedang Diverifikasi'
                              ? 'text-[#B96F1B]'
                              : 'text-[#D93F3C]'
                        }`}
                      >
                        {s.statusLabel}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-[#64717B]">{s.summaryText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Request New Patrol Point (flows straight into Admin Ronde & Superadmin Setup Approval) */}
        <form
          onSubmit={handleRequestSubmit}
          className="lg:col-span-4 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-3"
        >
          <h3 className="text-[15px] font-semibold text-[#13202A]">
            Ajukan Titik Patroli Baru
          </h3>
          <p className="text-xs text-[#64717B]">
            Permintaan langsung masuk ke antrean Admin Ronde &amp; manajemen BUJP untuk survei lapangan.
          </p>

          <div>
            <label htmlFor="client-req-area" className="block text-[11px] font-medium text-[#64717B] mb-1">
              Nama Area / Ruangan
            </label>
            <input
              id="client-req-area"
              type="text"
              value={reqTitle}
              onChange={(e) => {
                setReqTitle(e.target.value);
                setReqSent(false);
              }}
              placeholder="Mis. Gudang Arsip Lantai 3"
              className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
            />
          </div>

          <div>
            <label htmlFor="client-req-reason" className="block text-[11px] font-medium text-[#64717B] mb-1">
              Alasan / Prioritas Keamanan
            </label>
            <textarea
              id="client-req-reason"
              rows={3}
              value={reqReason}
              onChange={(e) => {
                setReqReason(e.target.value);
                setReqSent(false);
              }}
              placeholder="Jelaskan alasan penambahan titik patroli..."
              className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A] resize-none"
            />
          </div>

          {reqError && <p className="text-xs text-[#D93F3C] font-medium">{reqError}</p>}
          {reqSent && (
            <p className="text-xs text-[#15936B] font-medium">
              Pengajuan terkirim ke Admin Ronde &amp; Superadmin.
            </p>
          )}

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Kirim Pengajuan
          </button>
        </form>
      </div>

      {/* Published Facility Incidents & Client Feedback */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E3EAE7]">
          <h3 className="text-[15px] font-semibold text-[#13202A]">
            Laporan Insiden &amp; Aktivitas Gate Gedung
          </h3>
        </div>

        <div className="divide-y divide-[#EEF3F1]">
          {clientLogs.map((entry) => (
            <div key={entry.id} className="px-5 py-4 flex flex-col gap-2.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#64717B] tabular-nums">
                    {entry.timestamp} · {entry.location}
                  </div>
                  <h4 className="text-sm font-semibold text-[#13202A] mt-0.5">
                    {entry.title}
                  </h4>
                  <p className="mt-1 text-[#13202A]">
                    {entry.clientVisibleNote || entry.detail}
                  </p>
                </div>

                {entry.clientAcknowledged ? (
                  <span className="inline-flex items-center gap-1 text-[#15936B] font-semibold whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Dikonfirmasi Client
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeLog(entry.id)}
                    className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-[#13202A] font-medium hover:bg-[#EEF3F1] whitespace-nowrap"
                  >
                    Konfirmasi Diterima
                  </button>
                )}
              </div>

              {entry.clientFeedback ? (
                <div className="bg-[#EEF8F4] border border-[#B6DFCF] text-[#0B4F3A] rounded-lg px-3 py-2 flex items-start gap-2">
                  <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    <strong>Feedback Client:</strong> {entry.clientFeedback}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    value={feedbackDrafts[entry.id] ?? ''}
                    onChange={(e) =>
                      setFeedbackDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))
                    }
                    placeholder="Tulis balasan / status tindak lanjut tim GA gedung..."
                    aria-label={`Feedback untuk ${entry.title}`}
                    className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const text = (feedbackDrafts[entry.id] ?? '').trim();
                      if (!text) return;
                      onSubmitClientFeedback(entry.id, text);
                      setFeedbackDrafts((prev) => ({ ...prev, [entry.id]: '' }));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#2870BD] text-white font-semibold hover:bg-[#1F5C9E] whitespace-nowrap"
                  >
                    Kirim Feedback
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
