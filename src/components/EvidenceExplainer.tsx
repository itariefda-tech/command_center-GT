import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AvatarImg } from './AvatarImg';

export interface ForensicHotspot {
  id: number;
  x: number; // % from left
  y: number; // % from top
  label: string;
  shortLabel: string;
  title: string;
  explanation: string;
  signalTag: string;
  zoomScale: number;
  severity: 'danger' | 'verified';
}

const FRAUD_HOTSPOTS: ForensicHotspot[] = [
  {
    id: 1,
    x: 57,
    y: 52,
    label: 'Pantulan Layar',
    shortLabel: 'Pantulan',
    title: 'Pantulan Spekular Kaca Smartphone',
    explanation:
      'Terdeteksi highlight pantulan lampu ruangan berbentuk lingkaran di permukaan kaca layar — ciri khas pemotretan ulang dari layar HP lain.',
    signalTag: 'Glare index tinggi · -25 poin',
    zoomScale: 1.48,
    severity: 'danger',
  },
  {
    id: 2,
    x: 68,
    y: 62,
    label: 'Pola Moiré',
    shortLabel: 'Moiré',
    title: 'Grid Sub-Pixel & Efek Moiré LCD',
    explanation:
      'Mesin analitik membaca interferensi garis diagonal halus khas panel LCD/OLED yang difoto oleh sensor kamera lain.',
    signalTag: 'Moiré terdeteksi · flag recapture',
    zoomScale: 1.62,
    severity: 'danger',
  },
  {
    id: 3,
    x: 24,
    y: 31,
    label: 'Bezel Perangkat',
    shortLabel: 'Bezel',
    title: 'Tepi Frame Smartphone di Atas Meja',
    explanation:
      'Deteksi objek menemukan sudut bezel hitam perangkat kedua di permukaan kayu, bukan stiker QR yang terpasang permanen di dinding.',
    signalTag: 'Wide-frame invalid · risiko curang',
    zoomScale: 1.45,
    severity: 'danger',
  },
  {
    id: 4,
    x: 82,
    y: 19,
    label: 'Latar Pos Jaga',
    shortLabel: 'Latar',
    title: 'Konteks Latar Tidak Cocok Area Panel',
    explanation:
      'Ditemukan kunci, kabel HT, dan bolpoin di atas meja kayu — tidak sesuai dengan profil dinding ruang panel listrik B1.',
    signalTag: 'BSSID mismatch · 0 cocok',
    zoomScale: 1.45,
    severity: 'danger',
  },
];

const VERIFIED_HOTSPOTS: ForensicHotspot[] = [
  {
    id: 1,
    x: 31,
    y: 45,
    label: 'Plakat Checkpoint',
    shortLabel: 'Plakat',
    title: 'Media Checkpoint Terpasang Permanen',
    explanation:
      'Permukaan matte pada plakat dinding marmer bebas pantulan kaca layar maupun pola moiré digital.',
    signalTag: 'Integritas fisik valid',
    zoomScale: 1.45,
    severity: 'verified',
  },
  {
    id: 2,
    x: 50,
    y: 50,
    label: 'Kedalaman Area',
    shortLabel: 'Wide-Frame',
    title: 'Wide-Frame Perspektif Koridor Asli',
    explanation:
      'Bingkai lebar wajib memuat konteks fisik sekitar (pintu lift stainless & lantai) sehingga sulit dipalsukan dengan foto crop jarak dekat.',
    signalTag: 'Wide-frame lolos · +10 poin',
    zoomScale: 1.38,
    severity: 'verified',
  },
  {
    id: 3,
    x: 78,
    y: 50,
    label: 'Pencahayaan Alami',
    shortLabel: 'Cahaya',
    title: 'Cahaya & Konteks Waktu Konsisten',
    explanation:
      'Pantulan alami dinding & jendela lobby sesuai profil lingkungan shift serta diverifikasi bersama koordinat geofence dan BSSID Wi-Fi.',
    signalTag: 'Cocok geofence & waktu server',
    zoomScale: 1.42,
    severity: 'verified',
  },
];

interface EvidenceExplainerProps {
  photoUrl: string;
  alt: string;
  isFraudDemoPhoto: boolean;
  gpsAccuracyMeters: number;
  distanceMeters: number;
  radiusMeters: number;
  compact?: boolean;
}

export function EvidenceExplainer({
  photoUrl,
  alt,
  isFraudDemoPhoto,
  gpsAccuracyMeters,
  distanceMeters,
  radiusMeters,
  compact = false,
}: EvidenceExplainerProps) {
  const hotspots = isFraudDemoPhoto ? FRAUD_HOTSPOTS : VERIFIED_HOTSPOTS;
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(!compact);
  const [isOverview, setIsOverview] = useState<boolean>(false);

  // Reset hotspot when photo type changes (e.g., switching from CP-03 to CP-01)
  useEffect(() => {
    setActiveIndex(0);
    setIsOverview(false);
    setIsPlaying(!compact);
  }, [photoUrl, isFraudDemoPhoto, compact]);

  // Smooth step-by-step animated explanation autoplay
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setIsOverview(false);
      setActiveIndex((prev) => (prev + 1) % hotspots.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [isPlaying, hotspots.length]);

  const active = hotspots[activeIndex] ?? hotspots[0];
  const isDanger = active.severity === 'danger';
  const accentColor = isDanger ? '#D93F3C' : '#15936B';

  // Compute safe pan offset so zoom centers softly on the active hotspot without showing blank edges
  const scale = isOverview || compact ? 1 : active.zoomScale;
  const rawTx = (50 - active.x) * (scale - 1) * 0.65;
  const rawTy = (50 - active.y) * (scale - 1) * 0.65;
  const maxPanPct = ((scale - 1) / (2 * scale)) * 100 * 0.9;
  const tx = Math.max(-maxPanPct, Math.min(maxPanPct, rawTx));
  const ty = Math.max(-maxPanPct, Math.min(maxPanPct, rawTy));

  return (
    <div className="flex flex-col gap-2.5">
      {/* Interactive Animated Photo Viewport */}
      <div
        className={`relative rounded-xl overflow-hidden border bg-[#13202A] select-none ${
          isFraudDemoPhoto ? 'border-[#E6A6A4]' : 'border-[#D5DEDB]'
        } ${compact ? 'aspect-[4/3]' : 'aspect-[16/9]'}`}
        data-testid={compact ? 'simulator-camera-preview' : 'forensic-evidence-viewer'}
      >
        {/* Transformed Photo + Pin Layer (zoom & pan stays strictly locked to image pixels) */}
        <div
          className="w-full h-full relative transition-transform duration-700 ease-out"
          style={{
            transform: `scale(${scale}) translate(${tx}%, ${ty}%)`,
            transformOrigin: 'center center',
          }}
        >
          <AvatarImg
            src={photoUrl}
            alt={alt}
            className="w-full h-full object-cover"
            kind="photo"
          />

          {/* Subtle dark vignette for pin contrast */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20 pointer-events-none" />

          {/* Hotspot markers anchored to image coordinates */}
          {hotspots.map((spot, idx) => {
            const selected = !isOverview && idx === activeIndex;
            const ringColor = spot.severity === 'danger' ? '#D93F3C' : '#15936B';
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setIsOverview(false);
                  setActiveIndex(idx);
                }}
                aria-label={`Lihat penjelasan titik ${spot.id}: ${spot.label}`}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer focus-visible:outline-white"
              >
                {selected && (
                  <span
                    className="absolute inset-0 -m-2.5 rounded-full animate-reticle-breathe pointer-events-none"
                    style={{
                      border: `2px solid ${ringColor}`,
                      boxShadow: `0 0 0 3px rgba(255,255,255,0.28)`,
                    }}
                  />
                )}
                <span
                  className={`relative flex items-center justify-center rounded-full font-mono font-bold text-white shadow-md border-2 border-white transition-transform duration-200 ${
                    selected ? 'w-6 h-6 text-[10px] scale-110' : 'w-5 h-5 text-[9px] opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: ringColor }}
                >
                  {spot.id}
                </span>
              </button>
            );
          })}
        </div>

        {/* Animated Horizontal Forensic Scan Sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[10%] animate-scan-beam z-10"
          style={{
            background: isFraudDemoPhoto
              ? 'linear-gradient(to bottom, transparent, rgba(217,63,60,0.42), transparent)'
              : 'linear-gradient(to bottom, transparent, rgba(21,147,107,0.36), transparent)',
            borderBottom: isFraudDemoPhoto
              ? '1.5px solid rgba(255,138,135,0.85)'
              : '1.5px solid rgba(110,231,183,0.85)',
          }}
        />

        {/* Corner Viewfinder Brackets */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-2.5 z-10">
          <span
            className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl-sm"
            style={{ borderColor: isFraudDemoPhoto ? 'rgba(255,160,157,0.9)' : 'rgba(255,255,255,0.75)' }}
          />
          <span
            className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr-sm"
            style={{ borderColor: isFraudDemoPhoto ? 'rgba(255,160,157,0.9)' : 'rgba(255,255,255,0.75)' }}
          />
          <span
            className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 rounded-bl-sm"
            style={{ borderColor: isFraudDemoPhoto ? 'rgba(255,160,157,0.9)' : 'rgba(255,255,255,0.75)' }}
          />
          <span
            className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 rounded-br-sm"
            style={{ borderColor: isFraudDemoPhoto ? 'rgba(255,160,157,0.9)' : 'rgba(255,255,255,0.75)' }}
          />
        </div>

        {/* Top-left Mode Label */}
        <div className="absolute top-2.5 left-3 z-20 inline-flex items-center gap-1.5 rounded-md bg-black/65 backdrop-blur-xs px-2 py-1 text-[10px] font-medium text-white">
          {isFraudDemoPhoto ? (
            <ShieldAlert className="w-3 h-3 text-[#FF9E9B]" />
          ) : (
            <ShieldCheck className="w-3 h-3 text-[#7EE7BF]" />
          )}
          <span>{isFraudDemoPhoto ? 'Indikasi Recapture Layar' : 'Wide-Frame Asli'}</span>
        </div>

        {/* Top-right Zoom Reset (full mode only) */}
        {!compact && (
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setIsOverview((v) => !v);
            }}
            className="absolute top-2.5 right-3 z-20 rounded-md bg-black/65 hover:bg-black/80 backdrop-blur-xs px-2 py-1 text-[10px] font-medium text-white transition-colors"
          >
            {isOverview ? 'Fokus Titik' : 'Lihat Penuh'}
          </button>
        )}

        {/* Bottom Telemetry Scrim */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 text-[10px] text-white font-mono tabular-nums flex items-center justify-between gap-2 pointer-events-none">
          <span>
            Titik {active.id}/{hotspots.length}: {active.label}
          </span>
          <span>
            ±{gpsAccuracyMeters}m · {distanceMeters}m/{radiusMeters}m
          </span>
        </div>
      </div>

      {/* Animated Step-by-Step Explanation Panel (full mode) */}
      {!compact ? (
        <div
          key={`${isFraudDemoPhoto ? 'fraud' : 'clean'}-${active.id}`}
          className={`rounded-xl border px-3.5 py-3 animate-callout-in ${
            isDanger
              ? 'bg-[#FDF4F3] border-[#EFC3C1]'
              : 'bg-[#F2FAF6] border-[#BDE2D2]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full text-white font-mono text-[10px]"
                  style={{ backgroundColor: accentColor }}
                >
                  {active.id}
                </span>
                <span className={isDanger ? 'text-[#A02320]' : 'text-[#0E6A4C]'}>
                  {active.title}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#13202A] leading-relaxed">
                {active.explanation}
              </p>
              <div className="mt-1 text-[11px] font-mono text-[#64717B]">
                {active.signalTag}
              </div>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-black/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {hotspots.map((spot, idx) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setIsOverview(false);
                    setActiveIndex(idx);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    !isOverview && idx === activeIndex
                      ? 'bg-[#112437] text-white'
                      : 'text-[#64717B] hover:bg-white/70 hover:text-[#13202A]'
                  }`}
                >
                  {spot.id}. {spot.shortLabel}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Penjelasan sebelumnya"
                onClick={() => {
                  setIsPlaying(false);
                  setIsOverview(false);
                  setActiveIndex((prev) => (prev - 1 + hotspots.length) % hotspots.length);
                }}
                className="p-1.5 rounded-md border border-[#D5DEDB] bg-white text-[#13202A] hover:bg-[#EEF3F1]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOverview(false);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#112437] text-white text-[11px] font-medium hover:bg-[#1B3650] whitespace-nowrap"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3" />
                    Jeda
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" />
                    Putar Penjelasan
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Penjelasan berikutnya"
                onClick={() => {
                  setIsPlaying(false);
                  setIsOverview(false);
                  setActiveIndex((prev) => (prev + 1) % hotspots.length);
                }}
                className="p-1.5 rounded-md border border-[#D5DEDB] bg-white text-[#13202A] hover:bg-[#EEF3F1]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          key={`compact-${isFraudDemoPhoto ? 'f' : 'v'}-${active.id}`}
          className={`text-[11px] px-2.5 py-1.5 rounded-lg border animate-callout-in ${
            isDanger
              ? 'bg-[#FDF4F3] border-[#EFC3C1] text-[#8F1E1B]'
              : 'bg-[#F2FAF6] border-[#BDE2D2] text-[#0E6A4C]'
          }`}
        >
          <strong>{active.title}:</strong> {active.signalTag}
        </div>
      )}
    </div>
  );
}
