import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, DoorOpen, Plus, ShieldAlert } from 'lucide-react';
import type { OpsLogEntry, SiteProject } from '../types/guardTour';

interface OpsLogViewProps {
  site: SiteProject;
  logs: OpsLogEntry[];
  onAddLog: (entry: OpsLogEntry) => void;
  onResolveLog: (id: string) => void;
}

export function OpsLogView({ site, logs, onAddLog, onResolveLog }: OpsLogViewProps) {
  const [filterType, setFilterType] = useState<'all' | OpsLogEntry['type']>('all');
  const [type, setType] = useState<'incident' | 'gate' | 'handover'>('incident');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [detail, setDetail] = useState('');
  const [severity, setSeverity] = useState<OpsLogEntry['severity']>('warning');
  const [clientVisible, setClientVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const visibleLogs = logs.filter((l) => filterType === 'all' || l.type === filterType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !detail.trim()) {
      setError('Judul dan rincian laporan wajib diisi.');
      return;
    }
    setError(null);
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes(),
    ).padStart(2, '0')} WIB`;
    onAddLog({
      id: `ops-${Date.now()}`,
      siteId: site.id,
      type,
      title: title.trim(),
      actor: 'Budi Santoso (Danru)',
      timestamp: hhmm,
      location: location.trim() || site.projectName,
      severity: type === 'incident' ? severity : 'normal',
      status: type === 'incident' ? 'open' : 'resolved',
      detail: detail.trim(),
      clientVisible: type === 'handover' ? false : clientVisible,
      clientVisibleNote: type !== 'handover' && clientVisible ? detail.trim() : undefined,
      meta:
        type === 'incident'
          ? 'SLA respons aktif · 15 mnt'
          : type === 'gate'
            ? 'Gate Log · Verified'
            : 'Serah terima tercatat',
      equipmentChecks:
        type === 'handover'
          ? [
              { label: 'HT Motorola (4 unit)', ok: true },
              { label: 'Kunci Master Panel', ok: true },
              { label: 'Senter Patroli', ok: true },
            ]
          : undefined,
    });
    setTitle('');
    setLocation('');
    setDetail('');
  };

  const typeLabel = (t: OpsLogEntry['type']) => {
    switch (t) {
      case 'handover':
        return 'Serah Terima Shift';
      case 'gate':
        return 'Gate / Tamu';
      case 'incident':
        return 'Insiden';
      case 'sos':
        return 'SOS Darurat';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Create Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-[#D5DEDB] rounded-xl p-5 flex flex-col gap-3.5"
      >
        <div>
          <h2 className="text-[15px] font-semibold text-[#13202A]">
            Catat Buku Mutasi Digital
          </h2>
          <p className="text-xs text-[#64717B]">
            Menggantikan buku mutasi fisik — tercatat ke timeline <span className="font-mono">patrol_ops</span>
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#EEF3F1] p-1 rounded-lg">
          {(
            [
              { id: 'incident', label: 'Insiden' },
              { id: 'gate', label: 'Gate' },
              { id: 'handover', label: 'Handover' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id)}
              className={`flex-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                type === t.id
                  ? 'bg-white text-[#112437] shadow-xs'
                  : 'text-[#64717B] hover:text-[#13202A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="ops-title" className="block text-[11px] font-medium text-[#64717B] mb-1">
            Judul Kejadian / Aktivitas
          </label>
          <input
            id="ops-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'gate'
                ? 'Mis. Truk Vendor Masuk'
                : type === 'handover'
                  ? 'Mis. Serah Terima Shift Pagi'
                  : 'Mis. Lampu Parkir B1 Padam'
            }
            className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="ops-loc" className="block text-[11px] font-medium text-[#64717B] mb-1">
              Lokasi
            </label>
            <input
              id="ops-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Area / Lantai"
              className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A]"
            />
          </div>
          {type === 'incident' && (
            <div>
              <label htmlFor="ops-sev" className="block text-[11px] font-medium text-[#64717B] mb-1">
                Severitas
              </label>
              <select
                id="ops-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as OpsLogEntry['severity'])}
                className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A] bg-white"
              >
                <option value="normal">Rendah</option>
                <option value="warning">Sedang (Warning)</option>
                <option value="critical">Kritis (Eskalasi)</option>
              </select>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="ops-detail" className="block text-[11px] font-medium text-[#64717B] mb-1">
            Kronologi / Rincian
          </label>
          <textarea
            id="ops-detail"
            rows={3}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Tulis rincian tindakan awal atau daftar inventaris..."
            className="w-full px-3 py-2 rounded-lg border border-[#D5DEDB] text-xs text-[#13202A] resize-none"
          />
        </div>

        {type !== 'handover' && (
          <label className="flex items-center gap-2 text-xs text-[#13202A] cursor-pointer">
            <input
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="accent-[#112437] w-4 h-4"
            />
            <span>Tampilkan laporan di Dashboard Client</span>
          </label>
        )}

        {error && <p className="text-xs text-[#D93F3C] font-medium">{error}</p>}

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Simpan ke Buku Mutasi
        </button>
      </form>

      {/* Timeline Feed */}
      <div className="lg:col-span-8 bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E3EAE7] flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#13202A]">
            Timeline Operasional ({visibleLogs.length})
          </h3>

          <div className="flex items-center gap-1 bg-[#EEF3F1] p-1 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'sos', label: 'SOS' },
                { id: 'incident', label: 'Insiden' },
                { id: 'handover', label: 'Handover' },
                { id: 'gate', label: 'Gate' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  filterType === f.id
                    ? 'bg-white text-[#112437] shadow-xs'
                    : 'text-[#64717B] hover:text-[#13202A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleLogs.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#64717B]">
            Belum ada entri buku mutasi pada kategori ini.
          </div>
        ) : (
          <div className="divide-y divide-[#EEF3F1]">
            {visibleLogs.map((entry) => (
              <article key={entry.id} className="px-5 py-4 flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 text-[#64717B] shrink-0">
                      {entry.type === 'sos' ? (
                        <ShieldAlert className="w-4 h-4 text-[#D93F3C]" />
                      ) : entry.type === 'handover' ? (
                        <ClipboardCheck className="w-4 h-4 text-[#15936B]" />
                      ) : entry.type === 'gate' ? (
                        <DoorOpen className="w-4 h-4 text-[#2870BD]" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-[#B96F1B]" />
                      )}
                    </div>
                    <div>
                      <div className="text-[11px] text-[#64717B] tabular-nums">
                        {typeLabel(entry.type)} · {entry.timestamp} · {entry.location}
                      </div>
                      <h4 className="text-sm font-semibold text-[#13202A] mt-0.5">
                        {entry.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        entry.status === 'resolved'
                          ? 'text-[#15936B]'
                          : entry.severity === 'critical'
                            ? 'text-[#D93F3C]'
                            : 'text-[#B96F1B]'
                      }`}
                    >
                      {entry.status === 'resolved'
                        ? 'Selesai'
                        : entry.status === 'acknowledged'
                          ? 'Ditangani'
                          : 'Terbuka'}
                    </span>
                    {entry.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => onResolveLog(entry.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D5DEDB] text-xs font-medium text-[#13202A] hover:bg-[#EEF3F1] whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#15936B]" />
                        Selesaikan
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#13202A] pl-6 leading-relaxed">{entry.detail}</p>

                {entry.equipmentChecks && (
                  <div className="pl-6 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#64717B]">
                    {entry.equipmentChecks.map((eq) => (
                      <span
                        key={eq.label}
                        className={eq.ok ? 'text-[#15936B]' : 'text-[#D93F3C] font-medium'}
                      >
                        {eq.ok ? 'OK' : 'Kurang'} · {eq.label}
                      </span>
                    ))}
                  </div>
                )}

                {entry.internalNote && (
                  <div className="pl-6 text-[11px] text-[#64717B]">
                    <strong className="text-[#13202A]">Internal:</strong> {entry.internalNote}
                  </div>
                )}

                {entry.clientFeedback && (
                  <div className="pl-6 text-[11px] text-[#15936B] font-medium">
                    Balasan Client: {entry.clientFeedback}
                  </div>
                )}

                <div className="pl-6 text-[11px] text-[#64717B]">
                  {entry.actor} · {entry.meta} ·{' '}
                  {entry.clientVisible !== false && entry.type !== 'handover'
                    ? 'Terlihat di Dashboard Client'
                    : 'Internal saja'}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
