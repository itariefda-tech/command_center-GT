import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  Map,
  Menu,
  Settings2,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  Checkpoint,
  DashboardRole,
  GuardOfficer,
  NavSection,
  OpsLogEntry,
  OutboxQueueItem,
  PatrolScanRecord,
  ScanEvaluationInput,
  SetupRequest,
  SiteProject,
} from './types/guardTour';
import {
  INITIAL_CHECKPOINTS,
  INITIAL_GUARDS,
  INITIAL_OPS_LOGS,
  INITIAL_SCANS,
  INITIAL_SETUP_REQUESTS,
  INITIAL_SITES,
} from './data/seedData';
import { clampRadiusMeters, evaluateCheckpointScan } from './lib/trustScore';
import { MonitoringView } from './components/MonitoringView';
import { GuardSimulatorView } from './components/GuardSimulatorView';
import { ReportsAuditView } from './components/ReportsAuditView';
import { SetupApprovalView } from './components/SetupApprovalView';
import { OpsLogView } from './components/OpsLogView';
import { SuperadminOverviewView } from './components/SuperadminOverviewView';
import { ClientPortalView } from './components/ClientPortalView';
import { DemoTourBar, type DemoStep } from './components/DemoTourBar';

const ALL_NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof Map;
  roles: DashboardRole[];
}[] = [
  { id: 'command_overview', label: 'Command Center Pusat', icon: LayoutDashboard, roles: ['superadmin'] },
  { id: 'monitoring', label: 'Monitoring Site', icon: Map, roles: ['superadmin', 'admin_ronde'] },
  { id: 'reports', label: 'Laporan & Audit', icon: FileBarChart2, roles: ['superadmin', 'admin_ronde'] },
  { id: 'setup', label: 'Setup & Approval', icon: Settings2, roles: ['superadmin', 'admin_ronde'] },
  { id: 'ops', label: 'Buku Mutasi', icon: ClipboardList, roles: ['superadmin', 'admin_ronde', 'guard'] },
  { id: 'client_portal', label: 'Dashboard Client', icon: Building2, roles: ['client'] },
  { id: 'simulator', label: 'Simulator Petugas', icon: Smartphone, roles: ['guard', 'admin_ronde', 'superadmin'] },
];

const ROLE_META: Record<DashboardRole, { label: string; scopeHint: string; home: NavSection }> = {
  superadmin: {
    label: 'Superadmin BUJP',
    scopeHint: 'Seluruh client & site',
    home: 'command_overview',
  },
  admin_ronde: {
    label: 'Admin Ronde',
    scopeHint: 'Site operasional binaan',
    home: 'monitoring',
  },
  client: {
    label: 'Dashboard Client',
    scopeHint: 'Pemilik tempat (terisolasi)',
    home: 'client_portal',
  },
  guard: {
    label: 'Petugas Ronde',
    scopeHint: 'Perangkat Android BYOD',
    home: 'simulator',
  },
};

export default function App() {
  const [role, setRole] = useState<DashboardRole>('superadmin');
  const [section, setSection] = useState<NavSection>('command_overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hrisConnected, setHrisConnected] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [activeDemoStep, setActiveDemoStep] = useState<number | null>(1);

  const [sites] = useState<SiteProject[]>(INITIAL_SITES);
  const [selectedSiteId, setSelectedSiteId] = useState<string>(INITIAL_SITES[0].id);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(INITIAL_CHECKPOINTS);
  const [guards, setGuards] = useState<GuardOfficer[]>(INITIAL_GUARDS);
  const [scans, setScans] = useState<PatrolScanRecord[]>(INITIAL_SCANS);
  const [outbox, setOutbox] = useState<OutboxQueueItem[]>([]);
  const [setupRequests, setSetupRequests] = useState<SetupRequest[]>(INITIAL_SETUP_REQUESTS);
  const [opsLogs, setOpsLogs] = useState<OpsLogEntry[]>(INITIAL_OPS_LOGS);

  const [selectedCpId, setSelectedCpId] = useState<string | null>(
    INITIAL_CHECKPOINTS[3].id,
  );
  const [toast, setToast] = useState<string | null>(null);
  const [sosBanner, setSosBanner] = useState<{
    guardId: string;
    guardName: string;
    siteName: string;
  } | null>(null);
  const [liveSecondsOffset, setLiveSecondsOffset] = useState(0);

  const activeSite = useMemo(
    () => sites.find((s) => s.id === selectedSiteId) ?? sites[0],
    [sites, selectedSiteId],
  );

  const visibleNavItems = useMemo(
    () => ALL_NAV_ITEMS.filter((item) => item.roles.includes(role)),
    [role],
  );

  const siteCheckpoints = useMemo(
    () => checkpoints.filter((c) => c.siteId === activeSite.id),
    [checkpoints, activeSite.id],
  );

  const siteGuards = useMemo(
    () => guards.filter((g) => g.siteId === activeSite.id),
    [guards, activeSite.id],
  );

  const siteScans = useMemo(
    () => scans.filter((s) => s.siteId === activeSite.id),
    [scans, activeSite.id],
  );

  const siteOutbox = useMemo(
    () => outbox.filter((o) => o.siteId === activeSite.id),
    [outbox, activeSite.id],
  );

  const siteSetupRequests = useMemo(
    () => setupRequests.filter((r) => r.siteId === activeSite.id),
    [setupRequests, activeSite.id],
  );

  const siteOpsLogs = useMemo(
    () => opsLogs.filter((l) => l.siteId === activeSite.id),
    [opsLogs, activeSite.id],
  );

  const pendingAuditCount = useMemo(
    () => siteScans.filter((s) => s.reviewStatus === 'pending_review').length,
    [siteScans],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveSecondsOffset((v) => v + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleRoleChange = (nextRole: DashboardRole) => {
    setRole(nextRole);
    setSection(ROLE_META[nextRole].home);
    setMobileNavOpen(false);
    showToast(`Beralih ke tampilan ${ROLE_META[nextRole].label}`);
  };

  const handleSiteChange = (siteId: string) => {
    setSelectedSiteId(siteId);
    const firstCp = checkpoints.find((c) => c.siteId === siteId);
    setSelectedCpId(firstCp?.id ?? null);
  };

  const handleSelectDemoStep = (step: DemoStep) => {
    setActiveDemoStep(step.id);
    setRole(step.role);
    if (step.siteId) {
      setSelectedSiteId(step.siteId);
      const siteCps = checkpoints.filter((c) => c.siteId === step.siteId);
      const flagged = siteCps.find((c) => c.status === 'flagged') ?? siteCps[0];
      setSelectedCpId(flagged?.id ?? null);
    }
    setSection(step.section);
    setMobileNavOpen(false);
    setDemoOpen(false);
    showToast(`Demo Langkah ${step.id}: ${step.title}`);
  };

  const nowTimeStr = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };

  const makeUuid = () =>
    `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}-4a9b-8c10-${Math.random().toString(16).slice(2, 6)}`;

  const commitScanEvaluation = (
    input: ScanEvaluationInput,
    guard: GuardOfficer,
    checklistPassed: string[],
    note: string,
    photoUrl: string,
    isFraudDemoPhoto: boolean,
    offlineQueued: boolean,
    capturedAtOverride?: string,
    eventUuidOverride?: string,
  ) => {
    const res = evaluateCheckpointScan(input);
    const receivedAt = nowTimeStr();
    const record: PatrolScanRecord = {
      id: `sc-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
      eventUuid: eventUuidOverride ?? makeUuid(),
      siteId: input.site.id,
      checkpointId: input.checkpoint.id,
      checkpointCode: input.checkpoint.code,
      checkpointName: input.checkpoint.name,
      guardId: guard.id,
      guardName: guard.name,
      method: input.method,
      capturedAt: capturedAtOverride ?? receivedAt,
      receivedAt,
      roundNo: input.site.currentRound,
      distanceMeters: res.distanceMeters,
      gpsAccuracyMeters: Math.round(input.gpsAccuracyMeters),
      radiusMeters: input.checkpoint.radiusMeters,
      trustScore: res.trustScore,
      verdict: res.verdict,
      reviewStatus: res.verdict === 'VERIFIED' ? 'auto_verified' : 'pending_review',
      flags: res.flags,
      breakdown: res.breakdown,
      photoUrl,
      isFraudDemoPhoto,
      checklistPassed,
      note,
      offlineQueued,
      reviewedBy: null,
      reviewNote: null,
      internalNote: res.verdict === 'FLAGGED' ? 'Anomali otomatis — perlu verifikasi CCTV & Danru.' : null,
      clientVisibleNote: res.verdict === 'VERIFIED' ? 'Pemeriksaan area selesai sesuai prosedur.' : null,
    };

    setScans((prev) => [record, ...prev]);
    setCheckpoints((prev) =>
      prev.map((cp) => {
        if (cp.id !== input.checkpoint.id) return cp;
        return {
          ...cp,
          status: res.verdict === 'FLAGGED' ? 'flagged' : 'scanned',
          lastScanAt: receivedAt.slice(0, 5),
        };
      }),
    );
    setGuards((prev) =>
      prev.map((g) =>
        g.id === guard.id
          ? {
              ...g,
              currentCheckpointCode: input.checkpoint.code,
              lastSyncAt: `${receivedAt.slice(0, 5)} WIB`,
              status: 'on_patrol',
            }
          : g,
      ),
    );
    return record;
  };

  const handleSubmitScanOnline = (
    input: ScanEvaluationInput,
    guard: GuardOfficer,
    checklistPassed: string[],
    note: string,
    photoUrl: string,
    isFraudDemoPhoto: boolean,
  ) => {
    const rec = commitScanEvaluation(
      input,
      guard,
      checklistPassed,
      note,
      photoUrl,
      isFraudDemoPhoto,
      false,
    );
    showToast(`Scan ${rec.checkpointCode} diproses · Trust Score ${rec.trustScore}/100`);
  };

  const handleEnqueueOffline = (
    input: ScanEvaluationInput,
    checklistPassed: string[],
    note: string,
    photoUrl: string,
    isFraudDemoPhoto: boolean,
  ) => {
    const item: OutboxQueueItem = {
      eventUuid: makeUuid(),
      siteId: input.site.id,
      checkpointId: input.checkpoint.id,
      checkpointCode: input.checkpoint.code,
      checkpointName: input.checkpoint.name,
      method: input.method,
      capturedAt: nowTimeStr(),
      monotonicMs: Date.now(),
      state: 'pending',
      retryCount: 0,
      evaluationInput: input,
      note,
      checklistPassed,
      photoUrl,
      isFraudDemoPhoto,
    };
    setOutbox((prev) => [...prev, item]);
    showToast(`${item.checkpointCode} disimpan ke Outbox terenkripsi`);
  };

  const handleSyncOutbox = () => {
    const pending = outbox.filter((o) => o.siteId === activeSite.id);
    if (pending.length === 0) return;
    const defaultGuard = siteGuards[0] ?? guards[0];
    pending
      .sort((a, b) => a.monotonicMs - b.monotonicMs)
      .forEach((item) => {
        commitScanEvaluation(
          item.evaluationInput,
          defaultGuard,
          item.checklistPassed,
          item.note,
          item.photoUrl,
          item.isFraudDemoPhoto,
          true,
          item.capturedAt,
          item.eventUuid,
        );
      });
    setOutbox((prev) => prev.filter((o) => o.siteId !== activeSite.id));
    showToast(`${pending.length} scan offline berhasil disinkronkan secara idempotent`);
  };

  const handleReviewScan = (
    scanId: string,
    decision: 'approved' | 'rejected',
    internalNote: string,
    clientVisibleNote: string,
  ) => {
    setScans((prev) =>
      prev.map((s) =>
        s.id === scanId
          ? {
              ...s,
              reviewStatus: decision,
              reviewedBy: role === 'superadmin' ? 'Superadmin BUJP' : 'Admin Ronde',
              reviewNote: internalNote,
              internalNote,
              clientVisibleNote,
            }
          : s,
      ),
    );
    showToast(
      decision === 'approved'
        ? 'Scan disetujui & pesan resmi dikirim ke Dashboard Client'
        : 'Scan ditolak dan catatan internal tersimpan di audit log',
    );
  };

  const handleTriggerSos = (guardId: string) => {
    const guard = guards.find((g) => g.id === guardId);
    if (!guard) return;
    setGuards((prev) =>
      prev.map((g) => (g.id === guardId ? { ...g, status: 'sos' } : g)),
    );
    setSosBanner({
      guardId: guard.id,
      guardName: guard.name,
      siteName: activeSite.projectName,
    });
    const ts = nowTimeStr().slice(0, 5) + ' WIB';
    setOpsLogs((prev) => [
      {
        id: `ops-sos-${Date.now()}`,
        siteId: activeSite.id,
        type: 'sos',
        title: `Panggilan Darurat SOS — ${guard.name}`,
        actor: guard.name,
        timestamp: ts,
        location: `${guard.currentCheckpointCode} (${activeSite.projectName})`,
        severity: 'critical',
        status: 'open',
        detail: `Tombol SOS diaktifkan dari ${guard.deviceModel}. Eskalasi otomatis: T+0 Admin Ronde → T+5 Superadmin BUJP.`,
        meta: 'Prioritas darurat · fast-lane',
        clientVisible: false,
      },
      ...prev,
    ]);
    showToast(`Alert SOS darurat diterima dari ${guard.name}`);
  };

  const handleResolveSos = () => {
    if (!sosBanner) return;
    setGuards((prev) =>
      prev.map((g) =>
        g.id === sosBanner.guardId ? { ...g, status: 'on_patrol' } : g,
      ),
    );
    setSosBanner(null);
    showToast('Status darurat SOS ditutup & petugas kembali siaga');
  };

  const handleWelfareCheck = (guardId: string) => {
    const guard = guards.find((g) => g.id === guardId);
    if (!guard) return;
    showToast(`Permintaan Welfare Check dikirim ke ${guard.name}`);
  };

  const handleAddCheckpoint = (cp: Checkpoint) => {
    setCheckpoints((prev) => [...prev, cp]);
    setSelectedCpId(cp.id);
    showToast(`Checkpoint ${cp.code} ditambahkan ke rute`);
  };

  const handleUpdateRadius = (id: string, radius: number) => {
    const clamped = clampRadiusMeters(radius);
    setCheckpoints((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, radiusMeters: clamped } : cp)),
    );
  };

  const handleBindNfc = (id: string) => {
    const randomUid = Array.from({ length: 7 }, () =>
      Math.floor(Math.random() * 256)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0'),
    ).join(':');
    setCheckpoints((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, nfcUid: randomUid } : cp)),
    );
    showToast(`Tag NFC kriptografi terikat: ${randomUid}`);
  };

  const handleDeleteCheckpoint = (id: string) => {
    setCheckpoints((prev) => prev.filter((cp) => cp.id !== id));
    showToast('Checkpoint dihapus dari rute');
  };

  const handleDecideSetupRequest = (id: string, status: 'approved' | 'rejected') => {
    setSetupRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r)),
    );
    showToast(
      status === 'approved'
        ? 'Pengajuan perubahan rute disetujui'
        : 'Pengajuan perubahan rute ditolak',
    );
  };

  const handleAddSetupRequest = (req: SetupRequest) => {
    setSetupRequests((prev) => [req, ...prev]);
    showToast('Pengajuan titik patroli baru terkirim ke Admin Ronde & Superadmin');
  };

  const handleAddOpsLog = (entry: OpsLogEntry) => {
    setOpsLogs((prev) => [entry, ...prev]);
    showToast('Entri berhasil disimpan ke Buku Mutasi Digital');
  };

  const handleResolveOpsLog = (id: string) => {
    setOpsLogs((prev) =>
      prev.map((l) => (l.id === id ? { ...l, status: 'resolved' } : l)),
    );
    showToast('Status insiden ditandai selesai');
  };

  const handleClientFeedback = (logId: string, feedback: string) => {
    setOpsLogs((prev) =>
      prev.map((l) =>
        l.id === logId
          ? { ...l, clientFeedback: feedback, clientAcknowledged: true }
          : l,
      ),
    );
    showToast('Feedback Client tersimpan & terlihat oleh Admin Ronde');
  };

  const handleClientAcknowledge = (logId: string) => {
    setOpsLogs((prev) =>
      prev.map((l) => (l.id === logId ? { ...l, clientAcknowledged: true } : l)),
    );
    showToast('Laporan dikonfirmasi oleh pemilik tempat');
  };

  const activeNavLabel =
    ALL_NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Command Center';

  const renderSidebarContent = (onAfterSelect?: () => void) => (
    <>
      <div>
        <div className="px-5 py-5 border-b border-white/10">
          <div className="text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
            Command Center
          </div>
          <div className="mt-1 text-[11px] text-[#C7922E] truncate font-medium">
            Guard Tour · Standalone
          </div>
        </div>

        {/* 4-Role Perspective Switcher */}
        <div className="px-3 pt-3.5 pb-2 border-b border-white/10">
          <label
            htmlFor="role-perspective-select"
            className="block px-1 text-[10px] font-semibold text-white/55 mb-1.5"
          >
            Sudut Pandang Dashboard
          </label>
          <select
            id="role-perspective-select"
            value={role}
            onChange={(e) => {
              handleRoleChange(e.target.value as DashboardRole);
              onAfterSelect?.();
            }}
            className="w-full px-2.5 py-2 rounded-lg bg-[#1A344D] border border-white/15 text-xs font-medium text-white"
          >
            <option value="superadmin">Superadmin BUJP (Pemilik)</option>
            <option value="admin_ronde">Admin Ronde (Danru / Ops)</option>
            <option value="client">Dashboard Client (Gedung)</option>
            <option value="guard">Petugas Ronde (Android)</option>
          </select>
          <div className="mt-1.5 px-1 text-[10px] text-white/55 truncate">
            {ROLE_META[role].scopeHint}
          </div>
        </div>

        <nav className="p-3 flex flex-col gap-1" aria-label="Menu utama Command Center">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  onAfterSelect?.();
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1D3955] text-white'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'reports' && pendingAuditCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[#C7922E] font-semibold">
                    {pendingAuditCount}
                  </span>
                )}
                {item.id === 'simulator' && siteOutbox.length > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[#C7922E] font-semibold">
                    {siteOutbox.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="px-5 py-4 border-t border-white/10 text-[11px] text-white/60 space-y-1">
        <div className="font-medium text-white/85 truncate">{activeSite.tenantName}</div>
        <div className="truncate">
          {role === 'superadmin' && section === 'command_overview'
            ? `${sites.length} site aktif`
            : `Project: ${activeSite.projectName}`}
        </div>
        <div>
          {hrisConnected ? 'HRIS Connect: Aktif' : 'Mode: Standalone'}
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#EEF3F1] text-[#13202A] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-[252px] shrink-0 bg-[#112437] text-white flex-col justify-between">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[270px] max-w-[84vw] bg-[#112437] text-white flex flex-col justify-between">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-4 right-3 p-1.5 rounded-md text-white/75 hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Header Contract */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#D5DEDB] px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg border border-[#D5DEDB] text-[#13202A] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              {role === 'client' ? (
                <>
                  <span className="hidden sm:inline text-[#64717B] truncate">
                    {activeSite.clientName}
                  </span>
                  <span className="hidden sm:inline text-[#B2C0BC]" aria-hidden="true">
                    /
                  </span>
                  <h1 className="font-semibold text-[#13202A] truncate">
                    Portal Layanan
                  </h1>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline text-[#64717B] truncate">
                    {ROLE_META[role].label}
                  </span>
                  <span className="hidden sm:inline text-[#B2C0BC]" aria-hidden="true">
                    /
                  </span>
                  <h1 className="font-semibold text-[#13202A] truncate">
                    {activeNavLabel}
                  </h1>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {role !== 'client' && section !== 'command_overview' && (
              <select
                value={activeSite.id}
                onChange={(e) => handleSiteChange(e.target.value)}
                aria-label="Pilih lokasi project operasional"
                className="px-3 py-2 rounded-lg border border-[#D5DEDB] bg-[#F9FBFA] text-xs font-medium text-[#13202A] max-w-[180px] sm:max-w-[230px]"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.projectName}
                  </option>
                ))}
              </select>
            )}

            {role === 'client' ? (
              <span className="hidden sm:inline text-xs font-medium text-[#64717B] whitespace-nowrap">
                {activeSite.clientName}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setSection('simulator')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap shrink-0"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Uji Scan
              </button>
            )}
          </div>
        </header>

        {/* Active SOS Banner */}
        {sosBanner && role !== 'client' && (
          <div
            role="alert"
            className="bg-[#D93F3C] text-white px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Darurat SOS Aktif: {sosBanner.guardName} di {sosBanner.siteName}
              </span>
            </div>
            <button
              type="button"
              onClick={handleResolveSos}
              className="px-3 py-1.5 rounded-lg bg-white text-[#D93F3C] text-xs font-semibold hover:bg-[#FDEEEC] whitespace-nowrap"
            >
              Tutup Status SOS
            </button>
          </div>
        )}

        {/* Active Workspace Panel */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {section === 'command_overview' && (
            <SuperadminOverviewView
              sites={sites}
              checkpoints={checkpoints}
              scans={scans}
              opsLogs={opsLogs}
              setupRequests={setupRequests}
              hrisConnected={hrisConnected}
              onToggleHrisConnector={() => {
                setHrisConnected((prev) => {
                  const next = !prev;
                  showToast(
                    next
                      ? 'HRIS Connector diaktifkan (sinkronisasi opsional hris-saas)'
                      : 'Kembali ke mode Standalone penuh tanpa HRIS',
                  );
                  return next;
                });
              }}
              onEnterSite={(siteId) => {
                handleSiteChange(siteId);
                setSection('monitoring');
              }}
              onOpenSetupApproval={(siteId) => {
                handleSiteChange(siteId);
                setSection('setup');
              }}
            />
          )}

          {section === 'monitoring' && (
            <MonitoringView
              site={activeSite}
              checkpoints={siteCheckpoints}
              guards={siteGuards}
              scans={siteScans}
              outboxCount={siteOutbox.length}
              selectedCheckpointId={selectedCpId}
              onSelectCheckpoint={setSelectedCpId}
              onSimulateCheckpoint={(id) => {
                setSelectedCpId(id);
                setSection('simulator');
              }}
              onOpenReports={() => setSection('reports')}
              onTriggerSos={handleTriggerSos}
              onWelfareCheck={handleWelfareCheck}
              liveElapsedSeconds={activeSite.elapsedSeconds + liveSecondsOffset}
              sosActive={Boolean(sosBanner)}
            />
          )}

          {section === 'simulator' && (
            <GuardSimulatorView
              site={activeSite}
              checkpoints={siteCheckpoints}
              guards={siteGuards}
              initialCheckpointId={selectedCpId}
              outbox={siteOutbox}
              onSubmitScanOnline={handleSubmitScanOnline}
              onEnqueueOffline={handleEnqueueOffline}
              onSyncOutbox={handleSyncOutbox}
              onTriggerSos={handleTriggerSos}
              liveElapsedSeconds={activeSite.elapsedSeconds + liveSecondsOffset}
            />
          )}

          {section === 'reports' && (
            <ReportsAuditView
              scans={siteScans}
              onReviewScan={handleReviewScan}
            />
          )}

          {section === 'setup' && (
            <SetupApprovalView
              site={activeSite}
              checkpoints={siteCheckpoints}
              setupRequests={siteSetupRequests}
              onAddCheckpoint={handleAddCheckpoint}
              onUpdateRadius={handleUpdateRadius}
              onBindNfc={handleBindNfc}
              onDeleteCheckpoint={handleDeleteCheckpoint}
              onDecideSetupRequest={handleDecideSetupRequest}
            />
          )}

          {section === 'ops' && (
            <OpsLogView
              site={activeSite}
              logs={siteOpsLogs}
              onAddLog={handleAddOpsLog}
              onResolveLog={handleResolveOpsLog}
            />
          )}

          {section === 'client_portal' && (
            <ClientPortalView
              site={activeSite}
              checkpoints={siteCheckpoints}
              scans={siteScans}
              opsLogs={siteOpsLogs}
              onSubmitClientFeedback={handleClientFeedback}
              onAcknowledgeLog={handleClientAcknowledge}
              onSubmitClientPointRequest={handleAddSetupRequest}
            />
          )}
        </main>
      </div>

      {/* Guided Demo Presenter Launcher */}
      <DemoTourBar
        open={demoOpen}
        onToggleOpen={() => setDemoOpen((v) => !v)}
        activeStepId={activeDemoStep}
        onSelectStep={handleSelectDemoStep}
      />

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 bg-[#112437] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg border border-white/15 max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
