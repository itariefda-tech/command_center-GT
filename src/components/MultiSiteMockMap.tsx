import { useState } from 'react';
import { ArrowRight, Compass, Radio } from 'lucide-react';
import type { SiteProject } from '../types/guardTour';
import type { SiteExecutiveSummary } from '../lib/trustScore';
import { ASSETS } from '../data/seedData';
import { AvatarImg } from './AvatarImg';

interface MultiSiteMockMapProps {
  sites: SiteProject[];
  summaries: SiteExecutiveSummary[];
  onEnterSite: (siteId: string) => void;
}

// Projected coordinates matching mock_map_indonesia_sites_1797726875624.jpg
const SITE_MAP_POS: Record<string, { x: number; y: number; labelSide: 'left' | 'right' | 'top' }> = {
  'site-sudirman': { x: 22.8, y: 72.5, labelSide: 'left' },
  'site-cikarang': { x: 26.8, y: 74.2, labelSide: 'right' },
  'site-kaltim': { x: 58.6, y: 40.5, labelSide: 'right' },
};

export function MultiSiteMockMap({
  sites,
  summaries,
  onEnterSite,
}: MultiSiteMockMapProps) {
  const [activeSiteId, setActiveSiteId] = useState<string>(sites[0]?.id ?? '');
  const activeSite = sites.find((s) => s.id === activeSiteId) ?? sites[0];
  const activeSummary = summaries.find((s) => s.siteId === activeSite?.id);

  const riskColor = (risk?: SiteExecutiveSummary['contractRisk']) => {
    if (risk === 'penalty_risk') return '#D93F3C';
    if (risk === 'attention') return '#B96F1B';
    return '#15936B';
  };

  const riskLabel = (risk?: SiteExecutiveSummary['contractRisk']) => {
    if (risk === 'penalty_risk') return 'Risiko Penalti';
    if (risk === 'attention') return 'Perlu Perhatian';
    return 'Nominal';
  };

  const sudirmanPos = SITE_MAP_POS['site-sudirman'];

  return (
    <div className="bg-white border border-[#D5DEDB] rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#E3EAE7] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#13202A]">
            Peta Sebaran Operasional Multi-Site (Mock GIS)
          </h2>
          <p className="text-xs text-[#64717B]">
            Klik pin kota untuk meninjau kepatuhan SLA, Trust Score, dan risiko kontrak per lokasi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64717B]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15936B]" />
            Nominal
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B96F1B]" />
            Perlu Perhatian
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D93F3C]" />
            Risiko Penalti
          </span>
        </div>
      </div>

      <div className="relative h-[300px] sm:h-[340px] w-full bg-[#C8D6D6] overflow-hidden">
        <AvatarImg
          src={ASSETS.mapIndonesia}
          alt="Peta sebaran site patroli di Indonesia"
          className="w-full h-full object-cover object-center"
          kind="photo"
        />

        {/* Subtle GIS Coordinate Grid + Animated Inter-Site Links */}
        <svg
          viewBox="0 0 1000 562"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Animated control-center arcs from Jakarta HQ */}
          {sites.map((site) => {
            if (site.id === 'site-sudirman') return null;
            const target = SITE_MAP_POS[site.id];
            if (!target) return null;
            const x1 = sudirmanPos.x * 10;
            const y1 = sudirmanPos.y * 5.62;
            const x2 = target.x * 10;
            const y2 = target.y * 5.62;
            const cx = (x1 + x2) / 2;
            const cy = Math.min(y1, y2) - (site.id === 'site-kaltim' ? 95 : 28);
            const sum = summaries.find((s) => s.siteId === site.id);
            return (
              <path
                key={`arc-${site.id}`}
                d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                fill="none"
                stroke={riskColor(sum?.contractRisk)}
                strokeWidth="2.2"
                strokeDasharray="7 6"
                strokeOpacity="0.85"
                className="animate-route-flow"
              />
            );
          })}

          {/* Expanding radar rings on pins */}
          {sites.map((site) => {
            const pos = SITE_MAP_POS[site.id];
            if (!pos) return null;
            const sum = summaries.find((s) => s.siteId === site.id);
            const color = riskColor(sum?.contractRisk);
            const isSelected = site.id === activeSite?.id;
            return (
              <circle
                key={`pulse-${site.id}`}
                cx={pos.x * 10}
                cy={pos.y * 5.62}
                r={isSelected ? 18 : 13}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 2.5 : 1.8}
                className="animate-radar-ring"
              />
            );
          })}
        </svg>

        {/* Interactive HTML Site Pin Buttons */}
        {sites.map((site) => {
          const pos = SITE_MAP_POS[site.id];
          if (!pos) return null;
          const sum = summaries.find((s) => s.siteId === site.id);
          const color = riskColor(sum?.contractRisk);
          const isSelected = site.id === activeSite?.id;

          return (
            <button
              key={site.id}
              type="button"
              onClick={() => setActiveSiteId(site.id)}
              onMouseEnter={() => setActiveSiteId(site.id)}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              aria-label={`Pilih site ${site.projectName} di ${site.city}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 group focus-visible:outline-[#112437]"
            >
              <span
                className={`block rounded-full border-2 border-white shadow-md transition-transform ${
                  isSelected ? 'w-5 h-5 scale-115' : 'w-4 h-4 group-hover:scale-110'
                }`}
                style={{ backgroundColor: color }}
              />
              <span
                className={`hidden sm:block absolute top-1/2 -translate-y-1/2 whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-semibold shadow-sm border transition-colors ${
                  isSelected
                    ? 'bg-[#112437] text-white border-[#112437]'
                    : 'bg-white/95 text-[#13202A] border-[#D5DEDB]'
                } ${pos.labelSide === 'left' ? 'right-6' : 'left-6'}`}
              >
                {site.city}
              </span>
            </button>
          );
        })}

        {/* Quiet Top-Left GIS Compass & Layer Label */}
        <div className="absolute top-3 left-3 z-20 bg-white/92 backdrop-blur-xs border border-[#D5DEDB] rounded-lg px-2.5 py-1.5 text-[11px] text-[#13202A] flex items-center gap-2 font-medium">
          <Compass className="w-3.5 h-3.5 text-[#112437]" />
          <span>Indonesia Ops · {sites.length} Site Aktif</span>
        </div>

        {/* Interactive Selected Site Floating Callout Card */}
        {activeSite && activeSummary && (
          <div
            key={activeSite.id}
            className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[300px] z-20 bg-white/96 backdrop-blur-sm border border-[#D5DEDB] rounded-xl p-3.5 shadow-sm animate-callout-in"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#64717B] truncate">
                  {activeSite.city} · {activeSite.clientName}
                </div>
                <div className="text-sm font-semibold text-[#13202A] truncate">
                  {activeSite.projectName}
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                style={{ color: riskColor(activeSummary.contractRisk) }}
              >
                <Radio className="w-3 h-3" />
                {riskLabel(activeSummary.contractRisk)}
              </span>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-[#E3EAE7] grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-[#64717B]">SLA Ronde</div>
                <div className="font-mono font-bold tabular-nums text-[#13202A]">
                  {activeSummary.slaCompletionPct}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#64717B]">Trust Score</div>
                <div className="font-mono font-bold tabular-nums text-[#13202A]">
                  {activeSummary.avgTrustScore}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#64717B]">Audit</div>
                <div className="font-mono font-bold tabular-nums text-[#13202A]">
                  {activeSummary.pendingReviews}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEnterSite(activeSite.id)}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#112437] text-white text-xs font-semibold hover:bg-[#1B3650] transition-colors"
            >
              Buka Monitoring Site
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
