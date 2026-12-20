import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Wifi,
} from 'lucide-react';
import type { Checkpoint, SiteProject } from '../types/guardTour';
import { ASSETS } from '../data/seedData';
import { tierLabel } from '../lib/trustScore';
import { TopDownGuardSprite } from './TopDownGuardSprite';

interface PatrolMapProps {
  site: SiteProject;
  checkpoints: Checkpoint[];
  selectedCheckpointId: string | null;
  onSelectCheckpoint: (id: string) => void;
  sosActive?: boolean;
}

const VIEW_W = 800;
const VIEW_H = 502; // Matches attached 1239x778 satellite map aspect ratio

function sampleClosedLoop(
  points: { x: number; y: number }[],
  tNorm: number,
): { x: number; y: number; headingDeg: number } {
  if (points.length === 0) return { x: VIEW_W / 2, y: VIEW_H / 2, headingDeg: 0 };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, headingDeg: 0 };

  const loop = [...points, points[0]];
  // Weight segments by true Euclidean length so walking speed stays constant everywhere!
  const lengths: number[] = [];
  let total = 0;
  for (let i = 0; i < loop.length - 1; i++) {
    const dx = loop[i + 1].x - loop[i].x;
    const dy = loop[i + 1].y - loop[i].y;
    const len = Math.hypot(dx, dy);
    lengths.push(len);
    total += len;
  }
  if (total === 0) return { x: points[0].x, y: points[0].y, headingDeg: 0 };

  const wrapped = ((tNorm % 1) + 1) % 1;
  let dist = wrapped * total;

  for (let i = 0; i < lengths.length; i++) {
    const segLen = lengths[i];
    if (dist <= segLen || i === lengths.length - 1) {
      const localT = segLen > 0 ? dist / segLen : 0;
      const p1 = loop[i];
      const p2 = loop[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      return {
        x: p1.x + dx * localT,
        y: p1.y + dy * localT,
        headingDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
      };
    }
    dist -= segLen;
  }

  return { x: points[0].x, y: points[0].y, headingDeg: 0 };
}

export function PatrolMap({
  site,
  checkpoints,
  selectedCheckpointId,
  onSelectCheckpoint,
  sosActive = false,
}: PatrolMapProps) {
  const [showGeofence, setShowGeofence] = useState(true);
  const [showAerialMap, setShowAerialMap] = useState(true);
  const [showSignals, setShowSignals] = useState(false);
  const [followDrone, setFollowDrone] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0.22);
  const [walkPhase, setWalkPhase] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const ordered = [...checkpoints].sort((a, b) => a.orderIndex - b.orderIndex);
  const loopPts = ordered.map((cp) => ({
    x: (cp.mapX / 100) * VIEW_W,
    y: (cp.mapY / 100) * VIEW_H,
  }));

  // Silky-smooth requestAnimationFrame walking loop (auto-plays like live drone feed)
  useEffect(() => {
    if (!isPlaying || ordered.length < 2) {
      lastTsRef.current = null;
      return;
    }

    const tick = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dtSec = Math.min(0.1, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      // Full perimeter patrol loop takes ~44s at 1x, ~22s at 2x
      setProgress((prev) => (prev + dtSec * 0.0225 * speed) % 1);
      // Natural walking stride (~2 steps/sec at 1x)
      setWalkPhase((prev) => prev + dtSec * 6.2 * speed);

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isPlaying, ordered.length, speed]);

  const mapAssetUrl =
    site.environment === 'industrial_mixed'
      ? ASSETS.mapCikarang
      : site.environment === 'remote_offline'
        ? ASSETS.mapKaltim
        : ASSETS.mapSudirman;

  const primaryGuard = sampleClosedLoop(loopPts, progress);
  // Secondary guard strolling calmly opposite on the same perimeter
  const secondaryGuard = sampleClosedLoop(loopPts, progress + 0.52);

  // Fading footprint breadcrumb trail directly behind primary guard
  const trailDots = Array.from({ length: 7 }, (_, i) => {
    const pos = sampleClosedLoop(loopPts, progress - (i + 1) * 0.012);
    return { ...pos, opacity: Math.max(0.08, 0.72 - i * 0.1) };
  });

  const polylineClosedPoints =
    loopPts.length >= 2
      ? [...loopPts, loopPts[0]].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
      : '';

  const hoveredCp = ordered.find((c) => c.id === hoveredId) ?? null;

  // Dynamic drone-camera follow viewBox zooms tightly straight down above the officer
  const zoomFactor = followDrone ? 1.75 : 1;
  const vbW = VIEW_W / zoomFactor;
  const vbH = VIEW_H / zoomFactor;
  const vbX = followDrone
    ? Math.max(0, Math.min(VIEW_W - vbW, primaryGuard.x - vbW / 2))
    : 0;
  const vbY = followDrone
    ? Math.max(0, Math.min(VIEW_H - vbH, primaryGuard.y - vbH / 2))
    : 0;

  const statusColor = (status: Checkpoint['status']) => {
    switch (status) {
      case 'scanned':
        return '#15936B';
      case 'next':
        return '#2870BD';
      case 'flagged':
        return '#D93F3C';
      case 'missed':
        return '#B96F1B';
      default:
        return '#64717B';
    }
  };

  const statusLabel = (status: Checkpoint['status']) => {
    switch (status) {
      case 'scanned':
        return 'Selesai';
      case 'next':
        return 'Berikutnya';
      case 'flagged':
        return 'Flagged';
      case 'missed':
        return 'Terlewat';
      default:
        return 'Menunggu';
    }
  };

  return (
    <div className="bg-white border border-[#D5DEDB] rounded-xl flex flex-col overflow-hidden h-full">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E3EAE7]">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-[#13202A] truncate">
            Peta Satelit &amp; Drone-View Patroli
          </h2>
          <p className="text-[11px] text-[#64717B] tabular-nums truncate">
            {site.projectName} · GPS maks ±{site.gpsMaxAccuracyMeters}m · Default r={site.defaultRadiusMeters}m
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-[#EEF3F1] p-1 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setFollowDrone((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              followDrone
                ? 'bg-[#112437] text-white shadow-xs'
                : 'text-[#64717B] hover:text-[#13202A]'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            Drone
          </button>
          <button
            type="button"
            onClick={() => setShowAerialMap((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              showAerialMap
                ? 'bg-white text-[#112437] shadow-xs'
                : 'text-[#64717B] hover:text-[#13202A]'
            }`}
          >
            <Layers className="w-3 h-3" />
            Satelit
          </button>
          <button
            type="button"
            onClick={() => setShowGeofence((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              showGeofence
                ? 'bg-white text-[#112437] shadow-xs'
                : 'text-[#64717B] hover:text-[#13202A]'
            }`}
          >
            <Radio className="w-3 h-3" />
            Radius
          </button>
          <button
            type="button"
            onClick={() => setShowSignals((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              showSignals
                ? 'bg-white text-[#112437] shadow-xs'
                : 'text-[#64717B] hover:text-[#13202A]'
            }`}
          >
            <Wifi className="w-3 h-3" />
            Sinyal
          </button>
        </div>
      </div>

      {/* Satellite + Overhead Animated Guard Surface */}
      <div className="relative flex-1 w-full bg-[#1C2A32] overflow-hidden aspect-[1239/778] min-h-[340px]">
        <svg
          viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full block"
          role="img"
          aria-label={`Peta satelit operasional ${site.projectName}`}
          data-testid="patrol-map-svg"
        >
          <defs>
            <pattern id="feiraGridSat" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#C9D5D1"
                strokeWidth="0.7"
                strokeOpacity={showAerialMap ? '0.12' : '0.8'}
              />
            </pattern>
            <radialGradient id="bleSignalGradSat" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2870BD" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#2870BD" stopOpacity="0" />
            </radialGradient>
            <filter id="pinShadowSat" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.4" floodColor="#07111A" floodOpacity="0.58" />
            </filter>
          </defs>

          {/* Satellite Base Layer */}
          {showAerialMap ? (
            <>
              <image
                href={mapAssetUrl}
                x="0"
                y="0"
                width={VIEW_W}
                height={VIEW_H}
                preserveAspectRatio="xMidYMid slice"
              />
              {/* Light matte scrim so route dashes & labels remain crisp over real rooftops */}
              <rect width={VIEW_W} height={VIEW_H} fill="#0D1821" fillOpacity="0.14" />
            </>
          ) : (
            <rect width={VIEW_W} height={VIEW_H} fill="#EFF4F2" />
          )}

          {/* Subtle GIS coordinate grid */}
          <rect width={VIEW_W} height={VIEW_H} fill="url(#feiraGridSat)" />

          {/* Indoor Wi-Fi / BLE signal halos */}
          {showSignals &&
            ordered
              .filter((cp) => cp.tier !== 'tier_0_qr')
              .map((cp) => (
                <circle
                  key={`sig-${cp.id}`}
                  cx={(cp.mapX / 100) * VIEW_W}
                  cy={(cp.mapY / 100) * VIEW_H}
                  r={cp.tier === 'tier_2_ble_dynqr' ? 56 : 44}
                  fill="url(#bleSignalGradSat)"
                  stroke="#60A5FA"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              ))}

          {/* Closed Patrol Loop Route Polyline */}
          {polylineClosedPoints && (
            <>
              <polyline
                points={polylineClosedPoints}
                fill="none"
                stroke="#0B1722"
                strokeWidth="5.4"
                strokeOpacity="0.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={polylineClosedPoints}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeDasharray="8 6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-route-flow"
              />
            </>
          )}

          {/* Geofence Radius Rings */}
          {showGeofence &&
            ordered.map((cp) => {
              const cx = (cp.mapX / 100) * VIEW_W;
              const cy = (cp.mapY / 100) * VIEW_H;
              const scaledR = Math.max(20, Math.min(62, cp.radiusMeters * 1.9));
              const isSelected = cp.id === selectedCheckpointId;
              const color = statusColor(cp.status);
              return (
                <g key={`ring-${cp.id}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={scaledR}
                    fill={color}
                    fillOpacity={isSelected ? 0.28 : 0.16}
                    stroke={color}
                    strokeOpacity={isSelected ? 0.95 : 0.72}
                    strokeWidth={isSelected ? 2.2 : 1.4}
                    strokeDasharray={cp.indoor ? '4 3' : undefined}
                  />
                  {(cp.status === 'flagged' || cp.status === 'next') && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={14}
                      fill="none"
                      stroke={color}
                      strokeWidth="2.2"
                      className="animate-radar-ring"
                    />
                  )}
                </g>
              );
            })}

          {/* Checkpoints */}
          {ordered.map((cp) => {
            const cx = (cp.mapX / 100) * VIEW_W;
            const cy = (cp.mapY / 100) * VIEW_H;
            const isSelected = cp.id === selectedCheckpointId;
            const color = statusColor(cp.status);
            return (
              <g
                key={cp.id}
                onClick={() => onSelectCheckpoint(cp.id)}
                onMouseEnter={() => setHoveredId(cp.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === cp.id ? null : prev))}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Pilih checkpoint ${cp.code} ${cp.name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCheckpoint(cp.id);
                  }
                }}
              >
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={17}
                    fill="#FFFFFF"
                    fillOpacity="0.95"
                    stroke="#112437"
                    strokeWidth="2.2"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={11.5}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="2.3"
                  filter="url(#pinShadowSat)"
                />
                <text
                  x={cx}
                  y={cy + 3.4}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {cp.orderIndex}
                </text>
                <rect
                  x={cx - 29}
                  y={cy + 14.5}
                  width="58"
                  height="16.5"
                  rx="4"
                  fill={isSelected ? '#112437' : '#FFFFFF'}
                  fillOpacity="0.95"
                  stroke={isSelected ? '#C7922E' : '#CBD6D2'}
                  strokeWidth="0.9"
                  filter="url(#pinShadowSat)"
                />
                <text
                  x={cx}
                  y={cy + 25.8}
                  textAnchor="middle"
                  fill={isSelected ? '#FFFFFF' : '#13202A'}
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {cp.code}
                </text>
              </g>
            );
          })}

          {/* Subtle walking footprint breadcrumb trail behind primary guard */}
          {trailDots.map((dot, idx) => (
            <circle
              key={`trail-${idx}`}
              cx={dot.x}
              cy={dot.y}
              r={Math.max(1.8, 3.6 - idx * 0.25)}
              fill="#C7922E"
              fillOpacity={dot.opacity}
              stroke="#112437"
              strokeWidth="0.7"
              strokeOpacity={dot.opacity * 0.8}
            />
          ))}

          {/* Secondary Patrol Officer (Overhead Drone View) */}
          {ordered.length >= 2 && (
            <TopDownGuardSprite
              x={secondaryGuard.x}
              y={secondaryGuard.y}
              headingDeg={secondaryGuard.headingDeg}
              walkPhase={walkPhase + 2.1}
              name="Rama Pratama"
              uniformColor="#1E4D6B"
              accentColor="#38BDF8"
              isMoving={isPlaying}
              scale={followDrone ? 1.02 : 1.18}
            />
          )}

          {/* Primary Patrol Officer (Overhead Drone View, hero focus) */}
          {ordered.length > 0 && (
            <TopDownGuardSprite
              x={primaryGuard.x}
              y={primaryGuard.y}
              headingDeg={primaryGuard.headingDeg}
              walkPhase={walkPhase}
              name="Budi Santoso"
              uniformColor="#112437"
              accentColor="#C7922E"
              isMoving={isPlaying}
              sosActive={sosActive}
              scale={followDrone ? 1.12 : 1.32}
            />
          )}
        </svg>

        {/* Top-left Coordinates & Altitude Readout */}
        <div className="absolute top-3 left-3 bg-[#112437]/88 backdrop-blur-xs border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-white flex items-center gap-2 shadow-sm">
          <Compass className="w-3.5 h-3.5 text-[#C7922E]" />
          <span>
            {site.center.lat.toFixed(5)}, {site.center.lng.toFixed(5)}
          </span>
          {followDrone && (
            <>
              <span className="text-white/35">·</span>
              <span className="text-[#C7922E]">Nadir 1.75×</span>
            </>
          )}
        </div>

        {/* Bottom-right Scale Bar */}
        <div className="hidden sm:flex absolute bottom-3 right-3 bg-[#112437]/85 backdrop-blur-xs border border-white/15 rounded-md px-2.5 py-1 items-center gap-2 text-[10px] font-mono text-white">
          <span className="w-10 h-1 bg-[#C7922E] rounded-full" />
          <span>{followDrone ? '14 m' : '25 m'}</span>
        </div>

        {/* Hover Checkpoint Mini-Card */}
        {hoveredCp && (
          <div className="hidden sm:block absolute top-3 right-3 max-w-[235px] bg-white/96 backdrop-blur-sm border border-[#D5DEDB] rounded-xl px-3 py-2.5 shadow-md pointer-events-none animate-callout-in">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
              <span className="text-[#64717B]">{hoveredCp.code}</span>
              <span className="font-semibold" style={{ color: statusColor(hoveredCp.status) }}>
                {statusLabel(hoveredCp.status)}
              </span>
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#13202A] truncate">
              {hoveredCp.name}
            </div>
            <div className="mt-0.5 text-[10px] text-[#64717B] tabular-nums">
              {hoveredCp.floorLabel} · r={hoveredCp.radiusMeters}m · {tierLabel(hoveredCp.tier)}
            </div>
          </div>
        )}
      </div>

      {/* Live Patrol Animation & Legend Bar */}
      <div className="px-4 py-3 border-t border-[#E3EAE7] bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Jeda simulasi jalan petugas' : 'Putar simulasi jalan petugas'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#112437] text-white hover:bg-[#1B3650] transition-colors shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setWalkPhase(0);
            }}
            aria-label="Reset posisi petugas"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D5DEDB] text-[#64717B] hover:text-[#13202A] hover:bg-[#EEF3F1] transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            aria-label="Ubah kecepatan patroli"
            className="px-2 py-1.5 rounded-lg border border-[#D5DEDB] text-[11px] font-mono font-semibold text-[#112437] hover:bg-[#EEF3F1] shrink-0"
          >
            {speed}×
          </button>
          <div className="flex-1 flex flex-col gap-0.5 min-w-[110px]">
            <label htmlFor="route-playback" className="text-[11px] font-medium text-[#64717B]">
              Posisi Rute ·{' '}
              <span className="font-mono tabular-nums text-[#13202A]">
                {Math.round(progress * 100)}%
              </span>
            </label>
            <input
              id="route-playback"
              type="range"
              min={0}
              max={100}
              value={Math.round(progress * 100)}
              onChange={(e) => {
                setIsPlaying(false);
                const next = Number(e.target.value) / 100;
                setProgress(next);
                setWalkPhase(next * 52);
              }}
              className="w-full accent-[#112437] h-1.5 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64717B]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15936B]" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2870BD]" />
            Berikutnya
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D93F3C]" />
            Flagged
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#112437] border border-[#C7922E]" />
            Petugas (Drone View)
          </span>
        </div>
      </div>
    </div>
  );
}
