import type {
  LatLng,
  PatrolScanRecord,
  ScanEvaluationInput,
  ScanEvaluationResult,
  TenantPlan,
  TrustScoreBreakdown,
  TrustVerdict,
} from '../types/guardTour';

export const PATROL_DEFAULT_RADIUS_METERS = 15;
export const PATROL_MIN_RADIUS_METERS = 5;
export const PATROL_MAX_RADIUS_METERS = 50;
export const PATROL_MAX_GPS_ACCURACY_METERS = 35;

/**
 * Clamp checkpoint geofence radius to the canonical server range (5-50m, default 15m).
 */
export function clampRadiusMeters(value: number | null | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return PATROL_DEFAULT_RADIUS_METERS;
  }
  return Math.min(PATROL_MAX_RADIUS_METERS, Math.max(PATROL_MIN_RADIUS_METERS, Math.round(value)));
}

/**
 * Mirror hris-saas dynamic checkpoint limit by tenant subscription tier.
 */
export function getCheckpointLimitForPlan(plan: TenantPlan): number {
  switch (plan) {
    case 'enterprise':
      return 120;
    case 'pro':
      return 60;
    default:
      return 30;
  }
}

/**
 * Compute great-circle distance in meters using the Haversine formula.
 */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

/**
 * Deterministic server-side Trust Score Engine (0..100).
 * Keeps operational continuity while isolating anomalies into review or fraud queues.
 */
export function evaluateCheckpointScan(input: ScanEvaluationInput): ScanEvaluationResult {
  const { checkpoint, site, method } = input;
  const flags: string[] = [];
  const breakdown: TrustScoreBreakdown[] = [];

  const radius = clampRadiusMeters(checkpoint.radiusMeters);
  const distanceMeters = haversineMeters(input.userCoords, checkpoint.coords);
  const maxAccuracy = site.gpsMaxAccuracyMeters || PATROL_MAX_GPS_ACCURACY_METERS;

  const gpsTooCoarse = input.gpsAccuracyMeters > maxAccuracy;
  const gpsAccepted = !gpsTooCoarse;
  const gpsRejectedReason = gpsTooCoarse
    ? `Akurasi GPS ±${Math.round(input.gpsAccuracyMeters)}m melebihi batas ±${maxAccuracy}m`
    : null;

  // 1. Bukti fisik / micro-location (max 40 pts)
  let proofPoints = 0;
  let proofDetail = '';
  switch (method) {
    case 'nfc_crypto':
      proofPoints = 40;
      proofDetail = 'NFC kriptografi valid';
      break;
    case 'dynamic_qr':
      proofPoints = 40;
      proofDetail = 'Dynamic QR TOTP valid';
      break;
    case 'ble_eid':
      proofPoints = 38;
      proofDetail = 'BLE Beacon rolling ID valid';
      break;
    case 'signed_qr':
      if (checkpoint.indoor && input.wifiMatchedCount >= 2) {
        proofPoints = 35;
        proofDetail = 'Signed QR + Wi-Fi multi-AP cocok';
      } else {
        proofPoints = 28;
        proofDetail = 'Signed QR HMAC valid';
      }
      break;
    case 'fallback_no_nfc':
      proofPoints = 22;
      proofDetail = 'Fallback QR (HP tanpa NFC)';
      flags.push('FALLBACK_NO_NFC');
      break;
    case 'manual_damaged':
      proofPoints = 10;
      proofDetail = 'Input manual titik rusak';
      flags.push('MANUAL_DAMAGED_TAG');
      break;
  }
  breakdown.push({
    category: 'Bukti fisik checkpoint',
    points: proofPoints,
    maxPoints: 40,
    detail: proofDetail,
  });

  // 2. Kesesuaian lokasi & lantai (max 20 pts)
  let locationPoints = 0;
  let locationDetail = '';
  if (checkpoint.indoor) {
    if (input.wifiMatchedCount >= 2 || (input.bleRssiDbm !== null && input.bleRssiDbm >= -72)) {
      locationPoints = 20;
      locationDetail =
        input.wifiMatchedCount >= 2
          ? `${input.wifiMatchedCount} BSSID cocok di lantai`
          : `RSSI BLE ${input.bleRssiDbm} dBm stabil`;
    } else if (input.wifiMatchedCount === 1) {
      locationPoints = 12;
      locationDetail = 'Sebagian BSSID berubah (router drift)';
      flags.push('BSSID_DRIFT');
    } else {
      locationPoints = 6;
      locationDetail = 'Sinyal indoor minim (basement)';
      flags.push('INDOOR_WEAK_SIGNAL');
    }
  } else {
    if (gpsTooCoarse) {
      locationPoints = 5;
      locationDetail = `Akurasi GPS buruk (±${Math.round(input.gpsAccuracyMeters)}m)`;
      flags.push('GPS_ACCURACY_EXCEEDED');
    } else if (distanceMeters <= radius) {
      locationPoints = input.gpsSamplesCount >= 3 ? 20 : 17;
      locationDetail = `Dalam geofence ${distanceMeters}m / ${radius}m`;
    } else if (distanceMeters <= radius * 2) {
      locationPoints = 10;
      locationDetail = `Agak di luar geofence (${distanceMeters}m / ${radius}m)`;
      flags.push('OUTSIDE_GEOFENCE_NEAR');
    } else {
      locationPoints = 0;
      locationDetail = `Jauh di luar geofence (${distanceMeters}m / ${radius}m)`;
      flags.push('OUTSIDE_GEOFENCE_FAR');
    }
  }
  breakdown.push({
    category: 'Lokasi & radius',
    points: locationPoints,
    maxPoints: 20,
    detail: locationDetail,
  });

  // 3. Integritas perangkat BYOD (max 15 pts, heavy penalty on spoofing)
  let integrityPoints = 15;
  let integrityDetail = 'Play Integrity & device binding valid';
  if (input.isMockLocation) {
    integrityPoints = -25;
    integrityDetail = 'Terdeteksi Fake GPS / Mock Location';
    flags.push('MOCK_LOCATION_DETECTED');
  } else if (!input.playIntegrityPassed) {
    integrityPoints = -15;
    integrityDetail = 'Integritas OS gagal (indikasi root/mod)';
    flags.push('PLAY_INTEGRITY_FAILED');
  } else if (!input.deviceBound) {
    integrityPoints = 5;
    integrityDetail = 'Perangkat belum terikat penuh';
    flags.push('DEVICE_UNBOUND');
  }
  breakdown.push({
    category: 'Integritas perangkat',
    points: integrityPoints,
    maxPoints: 15,
    detail: integrityDetail,
  });

  // 4. Konsistensi fisika & monotonic clock (max 15 pts, penalty on anomalies)
  const speedMps =
    input.intervalSecondsFromLastScan > 0
      ? input.distanceFromLastScanMeters / input.intervalSecondsFromLastScan
      : 0;
  const impossibleJump =
    input.distanceFromLastScanMeters >= 150 &&
    input.intervalSecondsFromLastScan > 0 &&
    (speedMps > 6.5 || input.stepDeltaSinceLastScan < 20);
  const clockDriftDetected = Math.abs(input.clockDriftSeconds) > 120;

  let physicsPoints = 15;
  const physicsIssues: string[] = [];

  if (impossibleJump) {
    physicsPoints -= 28;
    physicsIssues.push('perpindahan tidak wajar');
    flags.push('IMPOSSIBLE_JUMP');
  }
  if (clockDriftDetected) {
    physicsPoints -= 22;
    physicsIssues.push(`selisih jam ${Math.round(Math.abs(input.clockDriftSeconds) / 60)} mnt`);
    flags.push('CLOCK_ROLLBACK_DETECTED');
  }
  if (input.coMovementDetected) {
    physicsPoints -= 25;
    physicsIssues.push('pola gerak identik 2+ HP');
    flags.push('CO_MOVEMENT_ALERT');
  }
  if (input.isOfflineReplay && !clockDriftDetected) {
    physicsDetailNote(flags, 'OFFLINE_SYNCED');
  }

  breakdown.push({
    category: 'Fisika, waktu & pola',
    points: physicsPoints,
    maxPoints: 15,
    detail:
      physicsIssues.length > 0
        ? `Anomali: ${physicsIssues.join(', ')}`
        : input.isOfflineReplay
          ? 'Sinkronisasi offline (monotonic clock utuh)'
          : `Kecepatan ${speedMps.toFixed(1)} m/dtk, ${input.stepDeltaSinceLastScan} langkah`,
  });

  // 5. Bukti visual & anti-recapture (max 10 pts)
  const selfieRequired = checkpoint.requireSelfie || site.requireSelfie;
  const selfieMissing = selfieRequired && !input.selfieProvided;
  let visualPoints = 10;
  const visualNotes: string[] = [];

  if (input.screenRecaptureDetected) {
    visualPoints = -32;
    visualNotes.push('indikasi foto layar / moiré');
    flags.push('SCREEN_RECAPTURE_SUSPECTED');
  } else if (!input.wideFramePhotoValid) {
    visualPoints -= 6;
    visualNotes.push('background sempit');
    flags.push('NARROW_FRAME_PHOTO');
  }

  if (selfieMissing) {
    visualPoints -= 10;
    visualNotes.push('selfie wajib belum ada');
    flags.push('SELFIE_MISSING');
  }

  breakdown.push({
    category: 'Bukti visual & selfie',
    points: visualPoints,
    maxPoints: 10,
    detail: visualNotes.length > 0 ? visualNotes.join(', ') : 'Wide-frame live & selfie valid',
  });

  const rawTotal = breakdown.reduce((sum, item) => sum + item.points, 0);
  const trustScore = Math.max(0, Math.min(100, Math.round(rawTotal)));

  let verdict: TrustVerdict = 'VERIFIED';
  if (
    trustScore < 60 ||
    input.isMockLocation ||
    input.screenRecaptureDetected ||
    input.coMovementDetected
  ) {
    verdict = 'FLAGGED';
  } else if (trustScore < 85 || flags.length > 0) {
    verdict = 'NEEDS_REVIEW';
  }

  return {
    trustScore,
    verdict,
    flags,
    breakdown,
    distanceMeters,
    gpsAccepted,
    gpsRejectedReason,
    impossibleJump,
    clockDriftDetected,
    selfieMissing,
  };
}

function physicsDetailNote(flags: string[], code: string) {
  if (!flags.includes(code)) {
    flags.push(code);
  }
}

export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function methodLabel(method: ScanEvaluationInput['method']): string {
  switch (method) {
    case 'nfc_crypto':
      return 'NFC Kriptografi';
    case 'dynamic_qr':
      return 'Dynamic QR (TOTP)';
    case 'ble_eid':
      return 'BLE Beacon (EID)';
    case 'signed_qr':
      return 'Signed QR + Foto';
    case 'fallback_no_nfc':
      return 'Fallback QR (Non-NFC)';
    case 'manual_damaged':
      return 'Manual (Tag Rusak)';
  }
}

export function tierLabel(tier: 'tier_0_qr' | 'tier_1_nfc_wifi' | 'tier_2_ble_dynqr'): string {
  switch (tier) {
    case 'tier_0_qr':
      return 'Tier 0 · QR';
    case 'tier_1_nfc_wifi':
      return 'Tier 1 · NFC / Wi-Fi';
    case 'tier_2_ble_dynqr':
      return 'Tier 2 · BLE / DynQR';
  }
}

export function verdictLabel(verdict: TrustVerdict): string {
  switch (verdict) {
    case 'VERIFIED':
      return 'Terverifikasi';
    case 'NEEDS_REVIEW':
      return 'Perlu Review';
    case 'FLAGGED':
      return 'Indikasi Curang';
  }
}

export function flagLabel(flag: string): string {
  const map: Record<string, string> = {
    MOCK_LOCATION_DETECTED: 'Fake GPS terdeteksi',
    PLAY_INTEGRITY_FAILED: 'Integritas OS gagal',
    DEVICE_UNBOUND: 'Device belum terikat',
    SCREEN_RECAPTURE_SUSPECTED: 'Foto layar / moiré',
    NARROW_FRAME_PHOTO: 'Frame foto terlalu sempit',
    SELFIE_MISSING: 'Selfie wajib belum ada',
    IMPOSSIBLE_JUMP: 'Lompatan lokasi tak wajar',
    CLOCK_ROLLBACK_DETECTED: 'Manipulasi jam offline',
    CO_MOVEMENT_ALERT: 'Indikasi joki patroli',
    FALLBACK_NO_NFC: 'Fallback HP non-NFC',
    MANUAL_DAMAGED_TAG: 'Laporan manual tag rusak',
    BSSID_DRIFT: 'Perubahan BSSID router',
    INDOOR_WEAK_SIGNAL: 'Sinyal indoor minim',
    GPS_ACCURACY_EXCEEDED: 'Akurasi GPS di atas batas',
    OUTSIDE_GEOFENCE_NEAR: 'Sedikit di luar radius',
    OUTSIDE_GEOFENCE_FAR: 'Jauh di luar radius',
    OFFLINE_SYNCED: 'Tersinkronisasi dari offline',
  };
  return map[flag] ?? flag;
}

export function generateCsvReport(scans: PatrolScanRecord[]): string {
  const headers = [
    'Event UUID',
    'Waktu Scan',
    'Waktu Server',
    'Petugas',
    'Kode CP',
    'Checkpoint',
    'Ronde',
    'Metode',
    'Jarak (m)',
    'Akurasi GPS (m)',
    'Radius (m)',
    'Trust Score',
    'Verdict',
    'Status Review',
    'Flags',
    'Catatan',
  ];
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = scans.map((s) =>
    [
      s.eventUuid,
      s.capturedAt,
      s.receivedAt,
      s.guardName,
      s.checkpointCode,
      s.checkpointName,
      s.roundNo,
      methodLabel(s.method),
      s.distanceMeters,
      s.gpsAccuracyMeters,
      s.radiusMeters,
      s.trustScore,
      s.verdict,
      s.reviewStatus,
      s.flags.join('; '),
      s.note,
    ]
      .map(escape)
      .join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}

export interface ClientSafeScan {
  id: string;
  checkpointCode: string;
  checkpointName: string;
  capturedAt: string;
  roundNo: number;
  statusLabel: 'Terverifikasi' | 'Sedang Diverifikasi' | 'Tidak Sah (Missed)';
  summaryText: string;
}

/**
 * Guarantees raw anti-fraud flags and internal notes never leak to the Client Portal
 * before Admin Ronde finishes verification.
 */
export function projectClientSafeScan(scan: PatrolScanRecord): ClientSafeScan {
  if (scan.reviewStatus === 'pending_review') {
    return {
      id: scan.id,
      checkpointCode: scan.checkpointCode,
      checkpointName: scan.checkpointName,
      capturedAt: scan.capturedAt,
      roundNo: scan.roundNo,
      statusLabel: 'Sedang Diverifikasi',
      summaryText: 'Bukti kunjungan sedang ditinjau tim operasional sebelum masuk laporan final.',
    };
  }
  if (scan.reviewStatus === 'rejected') {
    return {
      id: scan.id,
      checkpointCode: scan.checkpointCode,
      checkpointName: scan.checkpointName,
      capturedAt: scan.capturedAt,
      roundNo: scan.roundNo,
      statusLabel: 'Tidak Sah (Missed)',
      summaryText:
        scan.clientVisibleNote?.trim() ||
        'Kunjungan tidak memenuhi standar bukti lapangan dan dijadwalkan ulang.',
    };
  }
  return {
    id: scan.id,
    checkpointCode: scan.checkpointCode,
    checkpointName: scan.checkpointName,
    capturedAt: scan.capturedAt,
    roundNo: scan.roundNo,
    statusLabel: 'Terverifikasi',
    summaryText:
      scan.clientVisibleNote?.trim() || 'Pemeriksaan area selesai sesuai prosedur.',
  };
}

export interface SiteExecutiveSummary {
  siteId: string;
  projectName: string;
  clientName: string;
  plan: TenantPlan;
  totalCheckpoints: number;
  scannedCheckpoints: number;
  slaCompletionPct: number;
  avgTrustScore: number;
  pendingReviews: number;
  flaggedCount: number;
  openCriticalIncidents: number;
  contractRisk: 'nominal' | 'attention' | 'penalty_risk';
}

export function computeSiteMetrics(
  site: { id: string; projectName: string; clientName: string; plan: TenantPlan },
  checkpoints: { siteId: string; status: string }[],
  scans: { siteId: string; trustScore: number; verdict: TrustVerdict; reviewStatus: string }[],
  opsLogs: { siteId: string; severity: string; status: string }[],
): SiteExecutiveSummary {
  const siteCps = checkpoints.filter((c) => c.siteId === site.id);
  const siteScans = scans.filter((s) => s.siteId === site.id);
  const siteLogs = opsLogs.filter((l) => l.siteId === site.id);

  const scannedCheckpoints = siteCps.filter((c) => c.status === 'scanned').length;
  const slaCompletionPct =
    siteCps.length > 0 ? Math.round((scannedCheckpoints / siteCps.length) * 100) : 0;
  const avgTrustScore =
    siteScans.length > 0
      ? Math.round(siteScans.reduce((sum, s) => sum + s.trustScore, 0) / siteScans.length)
      : 0;
  const pendingReviews = siteScans.filter((s) => s.reviewStatus === 'pending_review').length;
  const flaggedCount = siteScans.filter(
    (s) => s.verdict === 'FLAGGED' && s.reviewStatus === 'pending_review',
  ).length;
  const openCriticalIncidents = siteLogs.filter(
    (l) => l.severity === 'critical' && l.status !== 'resolved',
  ).length;

  let contractRisk: SiteExecutiveSummary['contractRisk'] = 'nominal';
  if (openCriticalIncidents > 0 || flaggedCount > 0 || (siteScans.length > 0 && avgTrustScore < 65)) {
    contractRisk = 'penalty_risk';
  } else if (pendingReviews > 0 || slaCompletionPct < 50) {
    contractRisk = 'attention';
  }

  return {
    siteId: site.id,
    projectName: site.projectName,
    clientName: site.clientName,
    plan: site.plan,
    totalCheckpoints: siteCps.length,
    scannedCheckpoints,
    slaCompletionPct,
    avgTrustScore,
    pendingReviews,
    flaggedCount,
    openCriticalIncidents,
    contractRisk,
  };
}

