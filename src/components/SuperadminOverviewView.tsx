import { ArrowRight, Link2, ShieldAlert, Unlink } from 'lucide-react';
import type {
  Checkpoint,
  OpsLogEntry,
  PatrolScanRecord,
  SetupRequest,
  SiteProject,
} from '../types/guardTour';
import { computeSiteMetrics } from '../lib/trustScore';
import { MultiSiteMockMap } from './MultiSiteMockMap';

interface SuperadminOverviewViewProps {
  sites: SiteProject[];
  checkpoints: Checkpoint[];
  scans: PatrolScanRecord[];
  opsLogs: OpsLogEntry[];
  setupRequests: SetupRequest[];
  hrisConnected: boolean;
  onToggleHrisConnector: () => void;
  onEnterSite: (siteId: string) => void;
  onOpenSetupApproval: (siteId: string) => void;
}

export function SuperadminOverviewView({
  sites,
  checkpoints,
  scans,
  opsLogs,
  setupRequests,
  hrisConnected,
  onToggleHrisConnector,
  onEnterSite,
  onOpenSetupApproval,
}: SuperadminOverviewViewProps) {
  const summaries = sites.map((site) =>
    computeSiteMetrics(site, checkpoints, scans, opsLogs),
  );

  const avgSla =
    summaries.length > 0
      ? Math.round(
          summaries.reduce((acc, s) => acc + s.slaCompletionPct, 0) / summaries.length,
        )
      : 0;
  const avgTrust =
    scans.length > 0
      ? Math.round(scans.reduce((acc, s) => acc + s.trustScore, 0) / scans.length)
      : 0;
  const penaltyRiskCount = summaries.filter((s) => s.contractRisk === 'penalty_risk').length;
  const pendingRequests = setupRequests.filter((r) => r.status === 'pending');
  const openCritical = opsLogs.filter(
    (l) => l.severity === 'critical' && l.status !== 'resolved',
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Executive BUJP KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Site &amp; Kontrak Aktif</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#13202A]">
              {sites.length}
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">
              {checkpoints.length} titik terpasang
            </span>
          </div>
          <p className="mt-2 text-xs text-[#64717B]">
            Lintas seluruh klien outsourcing
          </p>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Rata-rata Kepatuhan SLA</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#13202A]">
              {avgSla}%
            </span>
            <span className="text-xs text-[#15936B] font-medium">berjalan</span>
          </div>
          <div className="mt-2.5 h-1.5 bg-[#E3EAE7] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#15936B] rounded-full"
              style={{ width: `${avgSla}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Integritas Nasional (Trust Score)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#13202A]">
              {avgTrust}
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">/ 100 poin</span>
          </div>
          <p className="mt-2 text-xs text-[#64717B] tabular-nums">
            {scans.filter((s) => s.reviewStatus === 'pending_review').length} scan menunggu tinjauan Admin Ronde
          </p>
        </div>

        <div className="bg-white border border-[#D5DEDB] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64717B]">Site Berisiko Penalti</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                penaltyRiskCount > 0 ? 'text-[#D93F3C]' : 'text-[#15936B]'
              }`}
            >
              {penaltyRiskCount}
            </span>
            <span className="text-xs text-[#64717B] tabular-nums">
              {openCritical.length} eskalasi kritis
            </span>
          </div>
          <p className="mt-2 text-xs text-[#64717B]">
            Prioritas supervisi Direksi / GM Ops
          </p>
        </div>
      </div>

      {/* Multi-Site Interactive Mock GIS Map */}
      <MultiSiteMockMap
        sites={sites}
        summaries={summaries}
        onEnterSite={onEnterSite}
      />

      {/* Cross-Site & Client Performance Ranking */}
      <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3EAE7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#13202A]">
              Performa Lintas Client &amp; Project Site
            </h2>
            <p className="text-xs text-[#64717B]">
              Tampilan pemilik perusahaan outsourcing (BUJP) — pantau SLA, integritas Admin Ronde, dan risiko kontrak
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E3EAE7] text-[11px] font-semibold text-[#64717B] bg-[#F7FAF9]">
                <th className="py-2.5 px-5">Client / Project Site</th>
                <th className="py-2.5 px-3">Paket Tier</th>
                <th className="py-2.5 px-3 text-right">Progres Ronde</th>
                <th className="py-2.5 px-3 text-right">Trust Score</th>
                <th className="py-2.5 px-3 text-right">Audit Terbuka</th>
                <th className="py-2.5 px-3">Risiko Kontrak</th>
                <th className="py-2.5 px-5 text-right">Kontrol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F1] text-xs">
              {summaries.map((sum) => (
                <tr key={sum.siteId} className="hover:bg-[#F7FAF9] transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-[#13202A]">{sum.projectName}</div>
                    <div className="text-[11px] text-[#64717B]">Client: {sum.clientName}</div>
                  </td>
                  <td className="py-3.5 px-3 capitalize font-medium text-[#13202A]">
                    {sum.plan}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#13202A]">
                    {sum.scannedCheckpoints}/{sum.totalCheckpoints} ({sum.slaCompletionPct}%)
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono font-bold tabular-nums">
                    <span
                      className={
                        sum.avgTrustScore >= 85
                          ? 'text-[#15936B]'
                          : sum.avgTrustScore >= 65
                            ? 'text-[#B96F1B]'
                            : 'text-[#D93F3C]'
                      }
                    >
                      {sum.avgTrustScore}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#13202A]">
                    {sum.pendingReviews}
                    {sum.flaggedCount > 0 && (
                      <span className="text-[#D93F3C] ml-1">({sum.flaggedCount} flag)</span>
                    )}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        sum.contractRisk === 'penalty_risk'
                          ? 'text-[#D93F3C]'
                          : sum.contractRisk === 'attention'
                            ? 'text-[#B96F1B]'
                            : 'text-[#15936B]'
                      }`}
                    >
                      {sum.contractRisk === 'penalty_risk'
                        ? 'Risiko Penalti'
                        : sum.contractRisk === 'attention'
                          ? 'Perlu Perhatian'
                          : 'Nominal'}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEnterSite(sum.siteId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112437] text-white font-medium hover:bg-[#1B3650] transition-colors"
                    >
                      Masuk Site
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-column split: Pending Cross-Site Escalations + Optional HRIS Connector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between border-b border-[#E3EAE7] pb-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[#13202A]">
                Antrean Pengajuan &amp; Eskalasi Lintas Site
              </h3>
              <p className="text-xs text-[#64717B]">
                Usulan perubahan titik dari Client maupun Petugas lapangan
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64717B]">
              {pendingRequests.length} terbuka
            </span>
          </div>

          {openCritical.length > 0 && (
            <div className="rounded-lg bg-[#FDEEEC] border border-[#F0B8B6] px-3.5 py-2.5 text-xs text-[#7A1718] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Terdapat <strong>{openCritical.length}</strong> eskalasi kritis aktif (SOS/insiden berat) yang belum ditutup Admin Ronde.
              </span>
            </div>
          )}

          {pendingRequests.length === 0 ? (
            <p className="text-xs text-[#64717B] py-4">
              Seluruh pengajuan perubahan rute telah diputuskan.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF3F1]">
              {pendingRequests.map((req) => {
                const siteObj = sites.find((s) => s.id === req.siteId);
                return (
                  <div
                    key={req.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#13202A]">
                        {req.routeName}
                      </div>
                      <div className="text-[11px] text-[#64717B]">
                        {siteObj?.projectName ?? req.siteId} · Sumber:{' '}
                        {req.source === 'client' ? 'Dashboard Client' : 'Petugas Lapangan'} ·{' '}
                        {req.requestedBy}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenSetupApproval(req.siteId)}
                      className="px-3 py-1.5 rounded-lg border border-[#D5DEDB] font-medium text-[#13202A] hover:bg-[#EEF3F1] whitespace-nowrap"
                    >
                      Tinjau di Site
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Optional HRIS Connector Card */}
        <div className="lg:col-span-5 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3 border-b border-[#E3EAE7] pb-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#13202A]">
                  HRIS Connector (Opsional)
                </h3>
                <p className="text-xs text-[#64717B]">
                  Integrasi ringan ke <span className="font-mono">hris-saas</span> tanpa ketergantungan wajib
                </p>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  hrisConnected ? 'text-[#15936B]' : 'text-[#64717B]'
                }`}
              >
                {hrisConnected ? 'Terhubung' : 'Standalone'}
              </span>
            </div>

            <p className="text-xs text-[#13202A] leading-relaxed">
              {hrisConnected
                ? 'Sinkronisasi API aktif: daftar karyawan aktif, roster shift, dan mapping project/site ditarik otomatis dari hris-saas. Ringkasan kepatuhan patroli siap dikirim balik via webhook.'
                : 'Berjalan mandiri penuh tanpa HRIS. Master data petugas, shift, client, dan checkpoint dikelola langsung di Guard Tour Command Center.'}
            </p>

            <dl className="divide-y divide-[#EEF3F1] text-xs">
              <div className="py-1.5 flex justify-between">
                <dt className="text-[#64717B]">Mode database</dt>
                <dd className="font-medium text-[#13202A]">Terpisah (Standalone DB)</dd>
              </div>
              <div className="py-1.5 flex justify-between">
                <dt className="text-[#64717B]">Sync karyawan &amp; shift</dt>
                <dd className="font-mono text-[#13202A]">
                  {hrisConnected ? 'Otomatis (Webhook)' : 'Input lokal'}
                </dd>
              </div>
              <div className="py-1.5 flex justify-between">
                <dt className="text-[#64717B]">Lock-in HRIS</dt>
                <dd className="font-medium text-[#15936B]">Tidak ada</dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={onToggleHrisConnector}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              hrisConnected
                ? 'border border-[#D5DEDB] text-[#13202A] hover:bg-[#EEF3F1]'
                : 'bg-[#112437] text-white hover:bg-[#1B3650]'
            }`}
          >
            {hrisConnected ? (
              <>
                <Unlink className="w-3.5 h-3.5" />
                Putuskan &amp; Pakai Mode Standalone
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5" />
                Aktifkan Konektor hris-saas
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
