export type VerificationTier = 'tier_0_qr' | 'tier_1_nfc_wifi' | 'tier_2_ble_dynqr';

export type ScanMethod =
  | 'nfc_crypto'
  | 'dynamic_qr'
  | 'signed_qr'
  | 'ble_eid'
  | 'fallback_no_nfc'
  | 'manual_damaged';

export type TrustVerdict = 'VERIFIED' | 'NEEDS_REVIEW' | 'FLAGGED';

export type ReviewStatus = 'auto_verified' | 'pending_review' | 'approved' | 'rejected';

export type DashboardRole = 'superadmin' | 'admin_ronde' | 'client' | 'guard';

export type NavSection =
  | 'command_overview'
  | 'monitoring'
  | 'simulator'
  | 'reports'
  | 'setup'
  | 'ops'
  | 'client_portal';

export type TenantPlan = 'basic' | 'pro' | 'enterprise';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface SiteProject {
  id: string;
  tenantName: string;
  clientName: string;
  projectName: string;
  city: string;
  environment: 'indoor_highrise' | 'industrial_mixed' | 'remote_offline';
  plan: TenantPlan;
  checkpointLimit: number;
  offlineMaxAgeMinutes: number;
  gpsMaxAccuracyMeters: number;
  defaultRadiusMeters: number;
  requireSelfie: boolean;
  roundsPerShift: number;
  currentRound: number;
  roundIntervalMinutes: number;
  slaWindowMinutes: number;
  elapsedSeconds: number;
  shiftLabel: string;
  wifiBaselineBssids: string[];
  center: LatLng;
}

export interface Checkpoint {
  id: string;
  siteId: string;
  code: string;
  name: string;
  zone: string;
  floorLabel: string;
  orderIndex: number;
  coords: LatLng;
  mapX: number; // 0..100 normalized schematic position
  mapY: number; // 0..100 normalized schematic position
  radiusMeters: number; // clamped 5..50, default 15
  tier: VerificationTier;
  indoor: boolean;
  nfcUid: string | null;
  bleBatteryPct: number | null;
  wifiExpectedBssid: string | null;
  qrKeyVersion: number;
  requireSelfie: boolean;
  status: 'scanned' | 'next' | 'pending' | 'flagged' | 'missed';
  lastScanAt: string | null;
  areaChecklist: string[];
}

export interface GuardOfficer {
  id: string;
  name: string;
  badgeNo: string;
  role: string;
  siteId: string;
  avatarUrl: string;
  deviceModel: string;
  androidApi: number;
  hasNfc: boolean;
  batteryPct: number;
  status: 'on_patrol' | 'idle' | 'offline' | 'sos';
  currentCheckpointCode: string;
  lastSyncAt: string;
}

export interface TrustScoreBreakdown {
  category: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface ScanEvaluationInput {
  checkpoint: Checkpoint;
  site: SiteProject;
  method: ScanMethod;
  userCoords: LatLng;
  gpsAccuracyMeters: number;
  gpsSamplesCount: number;
  wifiMatchedCount: number;
  bleRssiDbm: number | null;
  isMockLocation: boolean;
  playIntegrityPassed: boolean;
  deviceBound: boolean;
  stepDeltaSinceLastScan: number;
  intervalSecondsFromLastScan: number;
  distanceFromLastScanMeters: number;
  wideFramePhotoValid: boolean;
  screenRecaptureDetected: boolean;
  selfieProvided: boolean;
  clockDriftSeconds: number;
  coMovementDetected: boolean;
  isOfflineReplay: boolean;
}

export interface ScanEvaluationResult {
  trustScore: number;
  verdict: TrustVerdict;
  flags: string[];
  breakdown: TrustScoreBreakdown[];
  distanceMeters: number;
  gpsAccepted: boolean;
  gpsRejectedReason: string | null;
  impossibleJump: boolean;
  clockDriftDetected: boolean;
  selfieMissing: boolean;
}

export interface PatrolScanRecord {
  id: string;
  eventUuid: string;
  siteId: string;
  checkpointId: string;
  checkpointCode: string;
  checkpointName: string;
  guardId: string;
  guardName: string;
  method: ScanMethod;
  capturedAt: string;
  receivedAt: string;
  roundNo: number;
  distanceMeters: number;
  gpsAccuracyMeters: number;
  radiusMeters: number;
  trustScore: number;
  verdict: TrustVerdict;
  reviewStatus: ReviewStatus;
  flags: string[];
  breakdown: TrustScoreBreakdown[];
  photoUrl: string;
  isFraudDemoPhoto: boolean;
  checklistPassed: string[];
  note: string;
  offlineQueued: boolean;
  reviewedBy: string | null;
  reviewNote: string | null;
  internalNote?: string | null;
  clientVisibleNote?: string | null;
}

export interface OutboxQueueItem {
  eventUuid: string;
  siteId: string;
  checkpointId: string;
  checkpointCode: string;
  checkpointName: string;
  method: ScanMethod;
  capturedAt: string;
  monotonicMs: number;
  state: 'pending' | 'retrying' | 'synced';
  retryCount: number;
  evaluationInput: ScanEvaluationInput;
  note: string;
  checklistPassed: string[];
  photoUrl: string;
  isFraudDemoPhoto: boolean;
}

export interface SetupRequest {
  id: string;
  siteId: string;
  source?: 'petugas' | 'client';
  requestedBy: string;
  requestedAt: string;
  routeName: string;
  roundsPerShift: number;
  roundIntervalMinutes: number;
  slaWindowMinutes: number;
  radiusMeters: number;
  scanMethod: 'qr' | 'nfc' | 'ble';
  requireSelfie: boolean;
  checkpointCount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface OpsLogEntry {
  id: string;
  siteId: string;
  type: 'handover' | 'gate' | 'incident' | 'sos';
  title: string;
  actor: string;
  timestamp: string;
  location: string;
  severity: 'normal' | 'warning' | 'critical';
  status: 'open' | 'acknowledged' | 'resolved';
  detail: string;
  meta: string;
  clientVisible?: boolean;
  internalNote?: string;
  clientVisibleNote?: string;
  clientFeedback?: string;
  clientAcknowledged?: boolean;
  equipmentChecks?: { label: string; ok: boolean }[];
}
