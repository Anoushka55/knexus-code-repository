// Centralized operational data model for the AI Operations Control Tower.
// Frontend-only. All values are deterministic and reproducible.

export type DomainId = "connectivity" | "cloud" | "communication" | "infrastructure" | "security";

export type Severity = "P1" | "P2" | "P3";
export type SlaRisk = "Breached" | "At Risk" | "Within SLA";
export type ProblemStatus =
  "Open" | "Investigating" | "Mitigating" | "Awaiting Approval" | "Resolved";

export type MetricId =
  | "packet_loss_pct"
  | "latency_ms"
  | "jitter_ms"
  | "interface_errors"
  | "wan_utilization_pct"
  | "cpu_pct"
  | "memory_pct"
  | "request_queue"
  | "response_time_ms"
  | "auth_failures"
  | "firewall_blocks"
  | "endpoint_anomalies";

export type ScenarioId = "sdwan" | "cloud" | "security";

export interface Domain {
  id: DomainId;
  name: string;
  short: string;
  description: string;
  colorVar: string;
}

export interface Service {
  id: string;
  name: string;
  domainId: DomainId;
  journeyId: string;
  slaTarget: string;
  criticality: "Critical" | "High" | "Standard";
}

export interface ServiceJourney {
  id: string;
  name: string;
  domainId: DomainId;
  description: string;
  serviceIds: string[];
  /** Drill-down path shown in the journey explorer. */
  drilldown: string[];
}

export interface Customer {
  id: string;
  name: string;
  segment: string;
  siteIds: string[];
  serviceIds: string[];
  contractedSla: string;
}

export interface Site {
  id: string;
  name: string;
  region: string;
  city: string;
  customerIds: string[];
}

export interface DeviceComponent {
  id: string;
  name: string;
  type: "WAN Edge" | "Compute Node" | "Firewall" | "SBC" | "Wireless Controller" | "Endpoint";
  siteId: string;
  serviceId: string;
  vendorClass: string;
}

export interface MetricDefinition {
  id: MetricId;
  label: string;
  unit: string;
  /** Value at or above which the metric is considered breaching. */
  warn: number;
  critical: number;
  /** Higher values are worse for every metric in this model. */
  precision: number;
}

export interface TelemetryPoint {
  t: number; // minutes before "now" (0 = now, 180 = three hours ago)
  v: number;
}

export interface TelemetrySeries {
  id: string;
  deviceId: string;
  serviceId: string;
  siteId: string;
  metric: MetricId;
  scenarioId?: ScenarioId;
  points: TelemetryPoint[];
}

export interface OperationalEvent {
  id: string;
  minutesAgo: number;
  severity: Severity;
  deviceId: string;
  serviceId: string;
  siteId: string;
  metric: MetricId;
  message: string;
  value: number;
  scenarioId?: ScenarioId;
  /** Alert group this event was folded into by correlation. */
  alertId?: string;
}

export interface Alert {
  id: string;
  title: string;
  metric: MetricId;
  severity: Severity;
  eventCount: number;
  firstSeenMinutesAgo: number;
  problemId?: string;
  scenarioId?: ScenarioId;
  sampleEventIds: string[];
}

export interface RecommendedAction {
  id: string;
  title: string;
  detail: string;
  confidence: number;
  automatable: boolean;
  approval: "Required" | "Not required";
  playbookId?: string;
  expectedOutcome: string;
  assetFollowUp?: string;
}

export interface BusinessImpact {
  affectedServiceIds: string[];
  affectedCustomerIds: string[];
  affectedSiteIds: string[];
  usersAffected: number;
  summary: string;
}

export interface ImpactDerivation {
  method: "topology";
  pathCount: number;
  traversedCiCount: number;
  absorbedByRedundancy: number;
}

export interface CorrelationBasis {
  kind: "shared-upstream" | "same-device" | "time-and-signal";
  sharedCiId?: string;
  explanation: string;
}

export interface Problem {
  id: string;
  title: string;
  severity: Severity;
  status: ProblemStatus;
  domainId: DomainId;
  serviceId: string;
  siteId: string;
  deviceId: string;
  journeyId: string;
  scenarioId?: ScenarioId;
  openedMinutesAgo: number;
  alertIds: string[];
  correlatedEventCount: number;
  /** Counts retained for problems whose live signal window has passed. */
  archivedEventCount?: number;
  archivedAlertCount?: number;
  rootCause: string;
  rootCauseNarrative: string;
  aiConfidence: number;
  slaRisk: SlaRisk;
  slaDetail: string;
  impact: BusinessImpact;
  recommendedActionId: string;
  signals: MetricId[];
  owner?: string;
  impactDerivation?: ImpactDerivation;
  correlationBasis?: CorrelationBasis;
}

export interface Prediction {
  id: string;
  deviceId: string;
  serviceId: string;
  siteId: string;
  domainId: DomainId;
  scenarioId: ScenarioId;
  headline: string;
  probability: number;
  minutesToImpact: number;
  severityIfUnhandled: Severity;
  contributingSignals: { metric: MetricId; trend: string }[];
  explanation: string;
  recommendedAction: string;
  preventedImpact: string;
}

export type PlaybookStage =
  "Trigger" | "AI Diagnosis" | "Recommended Action" | "Approval" | "Execution" | "Verification";

export type PlaybookStatus =
  "AI Recommended" | "Awaiting Approval" | "Approved" | "Simulated Execution" | "Verified";

export interface Playbook {
  id: string;
  name: string;
  domainId: DomainId;
  serviceId: string;
  scenarioId: ScenarioId;
  status: PlaybookStatus;
  trigger: string;
  diagnosis: string;
  recommendation: string;
  approval: string;
  execution: string;
  verification: string;
  linkedProblemId?: string;
  autonomyLevel: "Assisted" | "Supervised" | "Agentic";
  engineerMinutesSaved: number;
  timesRun: number;
  successRate: number;
}

export interface RemediationRecord {
  id: string;
  problemId: string;
  recommendation: string;
  approvedBy: string;
  action: string;
  result: string;
  verification: string;
  minutesToVerify: number;
  completedMinutesAgo: number;
  simulated: boolean;
}

/* CMDB: configuration items and relationships */

export type CiClass =
  | "Business Service"
  | "Application"
  | "Workload"
  | "Core Switch"
  | "Distribution Switch"
  | "Access Switch"
  | "WAN Edge"
  | "Provider Edge"
  | "Circuit"
  | "Compute Node"
  | "Firewall"
  | "SBC"
  | "Wireless Controller"
  | "Access Point"
  | "Endpoint"
  | "Site";

export type CiTier =
  | "service"
  | "application"
  | "compute"
  | "network"
  | "transport"
  | "security"
  | "edge"
  | "endpoint";

export interface CiCapacity {
  metric: "bandwidth_mbps" | "ports" | "cpu_cores" | "sessions" | "throughput_mbps";
  total: number;
  baselineUsed: number;
}

export interface ConfigurationItem {
  id: string;
  name: string;
  ciClass: CiClass;
  tier: CiTier;
  siteId?: string;
  serviceIds: string[];
  domainId: DomainId;
  criticality: "Critical" | "High" | "Standard";
  operationalStatus: "Operational" | "Degraded" | "Down" | "Standby" | "Retired";
  /** CIs that back each other up share a group id. */
  redundancyGroup?: string;
  role?: "primary" | "secondary" | "member";
  capacity?: CiCapacity;
  discoverySource?: string;
  lastDiscoveredMinutesAgo?: number;
  tags?: string[];
}

export type RelationshipType =
  | "depends_on"
  | "runs_on"
  | "connects_to"
  | "hosted_at"
  | "protects"
  | "uplinks_to"
  | "backs_up"
  | "serves";

export interface CiRelationship {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationshipType;
  linkCapacityMbps?: number;
  baselineUtilPct?: number;
  usersServed?: number;
  customerId?: string;
}

/* IT asset management */

export interface AssetKnownIssue {
  id: string;
  firmware: string;
  summary: string;
  fixedIn: string;
}

export interface AssetRecord {
  ciId: string;
  assetTag: string;
  manufacturerClass: string;
  model: string;
  serialNumber: string;
  firmwareVersion: string;
  purchaseDate: string;
  warrantyEnd: string;
  supportContractId?: string;
  supportLevel?: "24x7x4" | "NBD" | "None";
  endOfSale?: string;
  endOfSupport?: string;
  lifecycleState: "In Use" | "In Stock" | "In Repair" | "Pending Retirement" | "Retired";
  owner: string;
  costCentre: string;
  purchaseCost: number;
  annualSupportCost: number;
  knownIssues?: AssetKnownIssue[];
}

export interface SoftwareLicence {
  id: string;
  product: string;
  type: "Subscription" | "Perpetual" | "Per-device";
  entitled: number;
  consumed: number;
  renewalDate: string;
  annualCost: number;
  ciIds: string[];
}

export interface AssetRiskDriver {
  label: string;
  contribution: number;
}

export interface AssetRiskScore {
  score: number;
  drivers: AssetRiskDriver[];
}

/* Discovery and reconciliation */

export type DiscoveryMethod =
  | "SNMP"
  | "NetFlow"
  | "LLDP/CDP"
  | "SSH config pull"
  | "vCenter API"
  | "Cloud provider API"
  | "Endpoint agent"
  | "Firewall syslog";

export interface DiscoverySource {
  id: string;
  name: string;
  method: DiscoveryMethod;
  scope: string;
  schedule: string;
  ciClasses: CiClass[];
}

export type DiscoveryRunStatus = "Completed" | "Partial" | "Running" | "Failed";

export interface DiscoveryRun {
  id: string;
  sourceId: string;
  startedMinutesAgo: number;
  durationMinutes: number;
  status: DiscoveryRunStatus;
  found: number;
  created: number;
  updated: number;
  unchanged: number;
  retired: number;
  errors: string[];
}

export type ReconciliationKind =
  "Matched" | "In CMDB, not seen" | "Discovered, not in CMDB" | "Attribute drift";

export interface ReconciliationItem {
  id: string;
  kind: ReconciliationKind;
  ciId?: string;
  discoveredId: string;
  siteId: string;
  detail: string;
  firstSeenMinutesAgo: number;
  risk: "High" | "Medium" | "Low";
  suggestedAction: string;
  linkedProblemId?: string;
}

/* Change management and change correlation */

export type ChangeType = "Standard" | "Normal" | "Emergency";
export type ChangeState =
  "Scheduled" | "Implementing" | "Implemented" | "Failed" | "Rolled back" | "Cancelled";

export interface ChangeRecord {
  id: string;
  title: string;
  type: ChangeType;
  state: ChangeState;
  ciIds: string[];
  siteId: string;
  implementedMinutesAgo?: number;
  scheduledInMinutes?: number;
  requestedBy: string;
  approvedBy?: string;
  risk: "Low" | "Medium" | "High";
  summary: string;
  source: "ITSM" | "Playbook" | "Discovery drift";
  linkedProblemId?: string;
}

export type ChangeLikelihood = "Likely" | "Possible" | "Unlikely";

export interface ChangeCorrelation {
  problemId: string;
  changeId: string;
  relation: "Same CI" | "Upstream CI" | "Downstream CI";
  minutesBeforeProblem: number;
  likelihood: ChangeLikelihood;
  reasoning: string;
}

/* Integrations Hub */

export type IntegrationCategory =
  | "Observability"
  | "Discovery & CMDB"
  | "ITSM"
  | "Collaboration"
  | "On-call"
  | "Security"
  | "Cloud";

export type IntegrationDirection = "Inbound" | "Outbound" | "Bidirectional";
export type IntegrationStatus = "Connected" | "Degraded" | "Error" | "Paused";
export type IntegrationAuth =
  "OAuth 2.0" | "API token" | "Service account" | "Syslog/TLS" | "SNMPv3";

export interface FieldMapping {
  source: string;
  target: string;
  transform?: string;
}

export interface IntegrationActivity {
  minutesAgo: number;
  message: string;
  level: "info" | "warn" | "error";
}

/* Closed loop: ITSM, change requests, notifications, CMDB write-back */

export interface ItsmWorkNote {
  minutesAgo: number;
  text: string;
}

export interface ItsmTicket {
  id: string;
  problemId: string;
  system: "ServiceNow";
  createdMinutesAgo: number;
  state: "New" | "In Progress" | "On Hold" | "Resolved" | "Closed";
  assignmentGroup: string;
  cmdbCi: string;
  urgency: 1 | 2 | 3;
  impact: 1 | 2 | 3;
  workNotes: ItsmWorkNote[];
}

export interface ChangeRequestApprover {
  name: string;
  role: string;
  decision?: "Approved" | "Rejected";
  minutesAgo?: number;
}

export interface ChangeRequest {
  id: string;
  playbookId: string;
  problemId: string;
  type: ChangeType;
  state: "Draft" | "Awaiting CAB" | "Approved" | "Implementing" | "Implemented" | "Closed";
  approvers: ChangeRequestApprover[];
  riskAssessment: string;
  backoutPlan: string;
  twinPreCheck?: string;
}

export interface Notification {
  id: string;
  channel: "Teams" | "Slack" | "PagerDuty" | "Email";
  target: string;
  minutesAgo: number;
  problemId?: string;
  text: string;
  acknowledged?: boolean;
}

export interface CmdbUpdate {
  id: string;
  ciId: string;
  field: string;
  from: string;
  to: string;
  minutesAgo: number;
  source: "Playbook" | "Discovery" | "Manual";
}

/* Network Digital Twin */

export interface TwinState {
  failedCiIds: string[];
  degradedCiIds: string[];
  loadGrowthPct: number;
  addedUsers: { siteId: string; count: number }[];
  trafficShift?: { fromCiId: string; toCiId: string };
}

export type UtilStatus = "OK" | "Warning" | "Critical" | "Overloaded";

export interface TwinUtilisation {
  ciId: string;
  baselinePct: number;
  simulatedPct: number;
  status: UtilStatus;
}

export interface TwinFailover {
  failedId: string;
  backupId?: string;
  success: boolean;
  reason: string;
}

export interface TwinSlaRisk {
  serviceId: string;
  risk: SlaRisk;
  reason: string;
}

export interface TwinSinglePointOfFailure {
  ciId: string;
  impactedServiceIds: string[];
  impactedCustomerIds: string[];
  usersAffected: number;
  recommendation: string;
}

export interface TwinPreCheckResult {
  verdict: "Safe" | "Safe with warning" | "Unsafe";
  findings: string[];
}

export interface Integration {
  id: string;
  name: string;
  category: IntegrationCategory;
  direction: IntegrationDirection;
  vendorLabel: string;
  status: IntegrationStatus;
  authMethod: IntegrationAuth;
  lastSyncMinutesAgo: number;
  recordsLast24h: number;
  errorRatePct: number;
  objects: string[];
  fieldMappings: FieldMapping[];
  recentActivity: IntegrationActivity[];
}
