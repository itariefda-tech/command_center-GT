import { useMemo, useState } from 'react';
import { Check, Download, Search, X } from 'lucide-react';
import type { PatrolScanRecord, TrustVerdict } from '../types/guardTour';
import {
  flagLabel,
  generateCsvReport,
  methodLabel,
  verdictLabel,
} from '../lib/trustScore';
import { EvidenceExplainer } from './EvidenceExplainer';

interface ReportsAuditViewProps {
  scans: PatrolScanRecord[];
  onReviewScan: (
    scanId: string,
    decision: 'approved' | 'rejected',
    internalNote: string,
    clientVisibleNote: string,
  ) => void;
}

export function ReportsAuditView({ scans, onReviewScan }: ReportsAuditViewProps) {
  const [filter, setFilter] = useState<'ALL' | TrustVerdict>('ALL');
  const [query, setQuery] = useState('');
  const defaultScan =
    scans.find((s) => s.verdict === 'FLAGGED' && s.reviewStatus === 'pending_review') ??
    scans.find((s) => s.reviewStatus === 'pending_review') ??
    scans[0];
  const [selectedId, setSelectedId] = useState<string>(defaultScan?.id ?? '');
  const [internalNote, setInternalNote] = useState(
    defaultScan?.internalNote ?? defaultScan?.reviewNote ?? '',
  );
  const [clientNote, setClientNote] = useState(defaultScan?.clientVisibleNote ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scans.filter((s) => {
      if (filter !== 'ALL' && s.verdict !== filter) return false;
      if (!q) return true;
      return (
        s.checkpointCode.toLowerCase().includes(q) ||
        s.checkpointName.toLowerCase().includes(q) ||
        s.guardName.toLowerCase().includes(q) ||
        s.eventUuid.toLowerCase().includes(q)
      );
    });
  }, [scans, filter, query]);

  const selected =
    filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;

  const handleExportCsv = () => {
    const csv = generateCsvReport(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guard-tour-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-[300px]">
            <Search className="w-4 h-4 text-[#64717B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari checkpoint, petugas, UUID..."
              aria-label="Cari laporan scan"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A] bg-[#F9FBFA]"
            />
          </div>

          <div
            className="flex items-center gap-1 bg-[#EEF3F1] p-1 rounded-lg"
            role="group"
            aria-label="Filter status Trust Score"
          >
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'FLAGGED', label: 'Flagged' },
                { id: 'NEEDS_REVIEW', label: 'Perlu Review' },
                { id: 'VERIFIED', label: 'Terverifikasi' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-[#112437] shadow-xs'
                    : 'text-[#64717B] hover:text-[#13202A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Main Split: High-density table + Forensic detail drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E3EAE7] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#13202A]">
              Laporan Scan &amp; Antrean Audit
            </h2>
            <span className="text-xs text-[#64717B] tabular-nums">
              {filtered.length} rekaman
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#64717B]">
              Tidak ada rekaman scan yang sesuai filter saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E3EAE7] text-[11px] font-semibold text-[#64717B] bg-[#F7FAF9]">
                    <th className="py-2.5 px-4">Waktu</th>
                    <th className="py-2.5 px-3">Checkpoint</th>
                    <th className="py-2.5 px-3">Petugas</th>
                    <th className="py-2.5 px-3 text-right">Skor</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F1] text-xs">
                  {filtered.map((s) => {
                    const active = selected?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        onClick={() => {
                          setSelectedId(s.id);
                          setInternalNote(s.internalNote ?? s.reviewNote ?? '');
                          setClientNote(s.clientVisibleNote ?? '');
                        }}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[#EDF3F8]' : 'hover:bg-[#F7FAF9]'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#13202A] whitespace-nowrap">
                          {s.capturedAt}
                          {s.offlineQueued && (
                            <span className="block text-[10px] text-[#B96F1B]">offline</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#13202A]">
                            {s.checkpointCode} · {s.checkpointName}
                          </div>
                          <div className="text-[11px] text-[#64717B]">
                            {methodLabel(s.method)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#13202A] whitespace-nowrap">
                          {s.guardName}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                          <span
                            className={
                              s.verdict === 'VERIFIED'
                                ? 'text-[#15936B]'
                                : s.verdict === 'NEEDS_REVIEW'
                                  ? 'text-[#B96F1B]'
                                  : 'text-[#D93F3C]'
                            }
                          >
                            {s.trustScore}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              s.reviewStatus === 'approved' || s.reviewStatus === 'auto_verified'
                                ? 'text-[#15936B]'
                                : s.reviewStatus === 'rejected'
                                  ? 'text-[#D93F3C]'
                                  : s.verdict === 'FLAGGED'
                                    ? 'text-[#D93F3C]'
                                    : 'text-[#B96F1B]'
                            }`}
                          >
                            {s.reviewStatus === 'approved'
                              ? 'Disetujui'
                              : s.reviewStatus === 'rejected'
                                ? 'Ditolak'
                                : verdictLabel(s.verdict)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Forensic Evidence Detail */}
        <div className="lg:col-span-5 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-4">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[#E3EAE7] pb-3">
                <div>
                  <div className="text-[11px] font-mono text-[#64717B] tabular-nums">
                    UUID {selected.eventUuid}
                  </div>
                  <h3 className="text-base font-semibold text-[#13202A] mt-0.5">
                    {selected.checkpointCode} — {selected.checkpointName}
                  </h3>
                  <div className="text-xs text-[#64717B]">
                    {selected.guardName} · Ronde {selected.roundNo} · {selected.capturedAt}
                  </div>
                </div>
                <div
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    selected.verdict === 'VERIFIED'
                      ? 'text-[#15936B]'
                      : selected.verdict === 'NEEDS_REVIEW'
                        ? 'text-[#B96F1B]'
                        : 'text-[#D93F3C]'
                  }`}
                >
                  {selected.trustScore}
                </div>
              </div>

              <EvidenceExplainer
                photoUrl={selected.photoUrl}
                alt={`Bukti foto ${selected.checkpointName}`}
                isFraudDemoPhoto={selected.isFraudDemoPhoto}
                gpsAccuracyMeters={selected.gpsAccuracyMeters}
                distanceMeters={selected.distanceMeters}
                radiusMeters={selected.radiusMeters}
              />

              <div className="divide-y divide-[#EEF3F1] text-xs">
                {selected.breakdown.map((b) => (
                  <div key={b.category} className="py-1.5 flex items-center justify-between gap-3">
                    <span className="text-[#64717B]">
                      <strong className="text-[#13202A] font-medium">{b.category}</strong> ·{' '}
                      {b.detail}
                    </span>
                    <span className="font-mono font-semibold tabular-nums whitespace-nowrap text-[#13202A]">
                      {b.points > 0 ? `+${b.points}` : b.points}
                    </span>
                  </div>
                ))}
              </div>

              {selected.flags.length > 0 && (
                <div className="text-xs text-[#D93F3C] bg-[#FDEEEC] border border-[#F0B8B6] rounded-lg px-3 py-2">
                  <strong>Flag Audit: </strong>
                  {selected.flags.map(flagLabel).join(' · ')}
                </div>
              )}

              {selected.note && (
                <p className="text-xs text-[#13202A] bg-[#F7FAF9] border border-[#E3EAE7] rounded-lg px-3 py-2">
                  {selected.note}
                </p>
              )}

              {/* Supervisor Dual-Note Review Controls */}
              <div className="pt-3 border-t border-[#E3EAE7] flex flex-col gap-2.5">
                <div>
                  <label
                    htmlFor="audit-internal-note"
                    className="block text-[11px] font-medium text-[#64717B] mb-1"
                  >
                    Catatan Internal (Hanya Admin Ronde &amp; Superadmin BUJP)
                  </label>
                  <input
                    id="audit-internal-note"
                    type="text"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Contoh: Koordinasi pembinaan petugas / cek CCTV..."
                    className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="audit-client-note"
                    className="block text-[11px] font-medium text-[#64717B] mb-1"
                  >
                    Pesan Resmi untuk Dashboard Client
                  </label>
                  <input
                    id="audit-client-note"
                    type="text"
                    value={clientNote}
                    onChange={(e) => setClientNote(e.target.value)}
                    placeholder="Contoh: Kunjungan ulang selesai pukul 23:40 WIB."
                    className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onReviewScan(
                        selected.id,
                        'approved',
                        internalNote || 'Disetujui setelah pemeriksaan bukti.',
                        clientNote || 'Pemeriksaan area terverifikasi oleh pengawas.',
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#15936B] text-white text-xs font-semibold hover:bg-[#117A58] transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Setujui Scan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReviewScan(
                        selected.id,
                        'rejected',
                        internalNote || 'Ditolak karena tidak memenuhi bukti fisik.',
                        clientNote || 'Kunjungan tidak memenuhi standar bukti dan dijadwalkan ulang.',
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D93F3C] text-white text-xs font-semibold hover:bg-[#B8322F] transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    Tolak Scan
                  </button>
                </div>
                {selected.reviewedBy && (
                  <div className="text-[11px] text-[#64717B]">
                    Ditinjau oleh <strong>{selected.reviewedBy}</strong>: {selected.reviewNote}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[#64717B]">
              Pilih salah satu baris laporan untuk melihat foto bukti dan rincian Trust Score.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
