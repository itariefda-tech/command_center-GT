import { Play, X } from 'lucide-react';
import type { DashboardRole, NavSection } from '../types/guardTour';

export interface DemoStep {
  id: number;
  title: string;
  subtitle: string;
  role: DashboardRole;
  section: NavSection;
  siteId?: string;
}

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 1,
    title: 'Peta Multi-Site BUJP',
    subtitle: 'Pantau semua client & risiko kontrak lintas kota',
    role: 'superadmin',
    section: 'command_overview',
  },
  {
    id: 2,
    title: 'Peta Geofence & Playback',
    subtitle: 'Denah udara, sinyal BLE/Wi-Fi & rute petugas',
    role: 'admin_ronde',
    section: 'monitoring',
    siteId: 'site-sudirman',
  },
  {
    id: 3,
    title: 'Simulator Anti-Curang',
    subtitle: 'Uji foto QR dari layar HP & Fake GPS live',
    role: 'guard',
    section: 'simulator',
    siteId: 'site-sudirman',
  },
  {
    id: 4,
    title: 'Animasi Audit Bukti Foto',
    subtitle: 'Zoom otomatis moiré, glare & dual-note review',
    role: 'admin_ronde',
    section: 'reports',
    siteId: 'site-sudirman',
  },
  {
    id: 5,
    title: 'Portal Client Terisolasi',
    subtitle: 'Transparansi aman tanpa membocorkan investigasi',
    role: 'client',
    section: 'client_portal',
    siteId: 'site-sudirman',
  },
];

interface DemoTourBarProps {
  open: boolean;
  onToggleOpen: () => void;
  activeStepId: number | null;
  onSelectStep: (step: DemoStep) => void;
}

export function DemoTourBar({
  open,
  onToggleOpen,
  activeStepId,
  onSelectStep,
}: DemoTourBarProps) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="Buka panduan demo presentasi"
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#112437] text-white text-xs font-semibold shadow-md border border-white/15 hover:bg-[#1B3650] transition-colors whitespace-nowrap"
      >
        <Play className="w-3.5 h-3.5 text-[#C7922E]" />
        Panduan Demo
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label="Panduan demo presentasi"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-[340px] z-40 bg-[#112437] text-white rounded-xl border border-white/15 shadow-xl overflow-hidden animate-callout-in"
    >
      <div className="px-3.5 py-2.5 border-b border-white/12 flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-white">Panduan Demo Interaktif</div>
          <div className="text-[10px] text-[#C7922E]">
            Klik langkah untuk berpindah skenario presentasi
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Tutup panduan demo"
          className="p-1 rounded-md text-white/70 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2 flex flex-col gap-1 max-h-[290px] overflow-y-auto">
        {DEMO_STEPS.map((step) => {
          const active = activeStepId === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep(step)}
              className={`text-left px-2.5 py-2 rounded-lg flex items-start gap-2.5 transition-colors ${
                active ? 'bg-[#1E3B59] text-white' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center font-mono text-[10px] font-bold ${
                  active ? 'bg-[#C7922E] text-[#112437]' : 'bg-white/15 text-white'
                }`}
              >
                {step.id}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold truncate">{step.title}</span>
                <span className="block text-[10px] text-white/65 leading-snug">
                  {step.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
