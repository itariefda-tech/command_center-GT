import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampRadiusMeters,
  computeSiteMetrics,
  evaluateCheckpointScan,
  formatElapsed,
  generateCsvReport,
  getCheckpointLimitForPlan,
  haversineMeters,
  projectClientSafeScan,
} from './trustScore';
import type {
  Checkpoint,
  PatrolScanRecord,
  ScanEvaluationInput,
  SiteProject,
} from '../types/guardTour';

const baseSite: SiteProject = {
  id: 'site-1',
  tenantName: 'PT Feira Proteksi Nusantara',
  clientName: 'Menara Sudirman',
  projectName: 'Menara Sudirman HQ',
  city: 'Jakarta Selatan',
  environment: 'indoor_highrise',
  plan: 'enterprise',
  checkpointLimit: 120,
  offlineMaxAgeMinutes: 120,
  gpsMaxAccuracyMeters: 35,
  defaultRadiusMeters: 15,
  requireSelfie: true,
  roundsPerShift: 4,
  currentRound: 2,
  roundIntervalMinutes: 120,
  slaWindowMinutes: 45,
  elapsedSeconds: 810,
  shiftLabel: 'Malam 22:00 - 06:00',
  wifiBaselineBssids: ['aa:bb:cc:11:22:01', 'aa:bb:cc:11:22:02'],
  center: { lat: -6.225014, lng: 106.809641 },
};

const outdoorCp: Checkpoint = {
  id: 'cp-1',
  siteId: 'site-1',
  code: 'CP-01',
  name: 'Gerbang Utama Barat',
  zone: 'Perimeter',
  floorLabel: 'GF Outdoor',
  orderIndex: 1,
  coords: { lat: -6.225014, lng: 106.809641 },
  mapX: 20,
  mapY: 40,
  radiusMeters: 15,
  tier: 'tier_0_qr',
  indoor: false,
  nfcUid: null,
  bleBatteryPct: null,
  wifiExpectedBssid: null,
  qrKeyVersion: 2,
  requireSelfie: true,
  status: 'next',
  lastScanAt: null,
  areaChecklist: ['Gerbang terkunci'],
};

const indoorCp: Checkpoint = {
  ...outdoorCp,
  id: 'cp-2',
  code: 'CP-02',
  name: 'Ruang Server B2',
  zone: 'Basement',
  floorLabel: 'B2 Indoor',
  tier: 'tier_1_nfc_wifi',
  indoor: true,
  nfcUid: '04:8F:2A:9C:11:52:80',
  wifiExpectedBssid: 'aa:bb:cc:11:22:01',
};

function cleanInput(cp: Checkpoint): ScanEvaluationInput {
  return {
    checkpoint: cp,
    site: baseSite,
    method: cp.indoor ? 'nfc_crypto' : 'signed_qr',
    userCoords: cp.coords,
    gpsAccuracyMeters: 8,
    gpsSamplesCount: 4,
    wifiMatchedCount: 2,
    bleRssiDbm: -64,
    isMockLocation: false,
    playIntegrityPassed: true,
    deviceBound: true,
    stepDeltaSinceLastScan: 95,
    intervalSecondsFromLastScan: 120,
    distanceFromLastScanMeters: 85,
    wideFramePhotoValid: true,
    screenRecaptureDetected: false,
    selfieProvided: true,
    clockDriftSeconds: 0,
    coMovementDetected: false,
    isOfflineReplay: false,
  };
}

test('clampRadiusMeters enforces 5..50m range with 15m default', () => {
  assert.equal(clampRadiusMeters(undefined), 15);
  assert.equal(clampRadiusMeters(2), 5);
  assert.equal(clampRadiusMeters(15), 15);
  assert.equal(clampRadiusMeters(120), 50);
});

test('getCheckpointLimitForPlan mirrors backend tier limits', () => {
  assert.equal(getCheckpointLimitForPlan('basic'), 30);
  assert.equal(getCheckpointLimitForPlan('pro'), 60);
  assert.equal(getCheckpointLimitForPlan('enterprise'), 120);
});

test('clean NFC indoor scan achieves 100 VERIFIED score', () => {
  const res = evaluateCheckpointScan(cleanInput(indoorCp));
  assert.equal(res.trustScore, 100);
  assert.equal(res.verdict, 'VERIFIED');
  assert.equal(res.flags.length, 0);
});

test('QR screen recapture triggers FLAGGED fraud verdict', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(outdoorCp),
    screenRecaptureDetected: true,
  });
  assert.equal(res.verdict, 'FLAGGED');
  assert.ok(res.flags.includes('SCREEN_RECAPTURE_SUSPECTED'));
  assert.ok(res.trustScore < 60);
});

test('Mock GPS triggers FLAGGED even when QR and selfie look valid', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(outdoorCp),
    isMockLocation: true,
  });
  assert.equal(res.verdict, 'FLAGGED');
  assert.ok(res.flags.includes('MOCK_LOCATION_DETECTED'));
});

test('coarse GPS > 35m is rejected from geofence acceptance', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(outdoorCp),
    gpsAccuracyMeters: 48,
  });
  assert.equal(res.gpsAccepted, false);
  assert.ok(res.flags.includes('GPS_ACCURACY_EXCEEDED'));
  assert.equal(res.verdict, 'NEEDS_REVIEW');
});

test('non-NFC employee phone fallback routes cleanly to NEEDS_REVIEW', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(indoorCp),
    method: 'fallback_no_nfc',
  });
  assert.equal(res.verdict, 'NEEDS_REVIEW');
  assert.ok(res.flags.includes('FALLBACK_NO_NFC'));
  assert.ok(res.trustScore >= 60);
});

test('offline clock rollback and impossible jump are both caught', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(outdoorCp),
    clockDriftSeconds: -7200,
    distanceFromLastScanMeters: 400,
    intervalSecondsFromLastScan: 10,
    stepDeltaSinceLastScan: 3,
    isOfflineReplay: true,
  });
  assert.equal(res.clockDriftDetected, true);
  assert.equal(res.impossibleJump, true);
  assert.equal(res.verdict, 'FLAGGED');
});

test('co-movement alert catches joki patroli', () => {
  const res = evaluateCheckpointScan({
    ...cleanInput(indoorCp),
    coMovementDetected: true,
  });
  assert.equal(res.verdict, 'FLAGGED');
  assert.ok(res.flags.includes('CO_MOVEMENT_ALERT'));
});

test('haversineMeters computes realistic small outdoor offsets', () => {
  const d = haversineMeters({ lat: -6.225, lng: 106.809 }, { lat: -6.2251, lng: 106.809 });
  assert.ok(d >= 10 && d <= 12);
});

test('formatElapsed and generateCsvReport format reliably', () => {
  assert.equal(formatElapsed(3665), '01:01:05');
  const csv = generateCsvReport([]);
  assert.ok(csv.startsWith('Event UUID,Waktu Scan'));
});

test('projectClientSafeScan masks raw fraud flags and internal notes while pending_review', () => {
  const flaggedScan: PatrolScanRecord = {
    id: 'sc-fraud',
    eventUuid: 'uuid-fraud',
    siteId: 'site-1',
    checkpointId: 'cp-1',
    checkpointCode: 'CP-01',
    checkpointName: 'Gerbang Utama Barat',
    guardId: 'g-1',
    guardName: 'Rama Pratama',
    method: 'signed_qr',
    capturedAt: '23:19:00',
    receivedAt: '23:19:04',
    roundNo: 2,
    distanceMeters: 180,
    gpsAccuracyMeters: 9,
    radiusMeters: 15,
    trustScore: 18,
    verdict: 'FLAGGED',
    reviewStatus: 'pending_review',
    flags: ['MOCK_LOCATION_DETECTED', 'SCREEN_RECAPTURE_SUSPECTED'],
    breakdown: [],
    photoUrl: '',
    isFraudDemoPhoto: true,
    checklistPassed: [],
    note: 'raw note',
    offlineQueued: false,
    reviewedBy: null,
    reviewNote: null,
    internalNote: 'RAHASIA: dugaan joki patroli',
    clientVisibleNote: null,
  };
  const projected = projectClientSafeScan(flaggedScan);
  assert.equal(projected.statusLabel, 'Sedang Diverifikasi');
  assert.equal(projected.summaryText.includes('RAHASIA'), false);
  assert.equal(projected.summaryText.includes('MOCK'), false);

  const rejectedProjected = projectClientSafeScan({
    ...flaggedScan,
    reviewStatus: 'rejected',
    clientVisibleNote: 'Kunjungan dijadwalkan ulang oleh pengawas.',
  });
  assert.equal(rejectedProjected.statusLabel, 'Tidak Sah (Missed)');
  assert.equal(rejectedProjected.summaryText, 'Kunjungan dijadwalkan ulang oleh pengawas.');
});

test('computeSiteMetrics flags penalty_risk on open critical incident or flagged scan', () => {
  const summary = computeSiteMetrics(
    baseSite,
    [
      { siteId: 'site-1', status: 'scanned' },
      { siteId: 'site-1', status: 'flagged' },
    ],
    [
      { siteId: 'site-1', trustScore: 42, verdict: 'FLAGGED', reviewStatus: 'pending_review' },
    ],
    [{ siteId: 'site-1', severity: 'critical', status: 'open' }],
  );
  assert.equal(summary.slaCompletionPct, 50);
  assert.equal(summary.flaggedCount, 1);
  assert.equal(summary.openCriticalIncidents, 1);
  assert.equal(summary.contractRisk, 'penalty_risk');
});
