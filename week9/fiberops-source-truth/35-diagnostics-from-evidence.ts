// Lesson 35 - Diagnostics From Evidence
//
// Alerts should come from observed evidence. When a source is missing, FiberOps
// may alert about the missing source, but it must not invent channel, payment,
// peer, CCH, log, or metric rows to make the dashboard look complete.

type SourceStatus = "available" | "not-configured" | "unavailable" | "warning" | "source-gap";
type AlertSeverity = "info" | "warning" | "critical";

type SourceRecord = {
  source: string;
  status: SourceStatus;
  evidence: string;
  nextAction: string;
};

type ChannelEvidence = {
  channelId: string;
  state: "ready" | "pending" | "shutting-down";
  outboundShannons: bigint;
  peerConnected: boolean;
  source: "Fiber JSON-RPC";
};

type PaymentEvidence = {
  paymentHash: string;
  status: "succeeded" | "failed" | "inflight";
  ageSeconds: number;
  error?: string;
  source: "Fiber JSON-RPC";
};

type MetricEvidence = {
  name: string;
  value: number;
  source: "Fiber Prometheus";
};

type DiagnosticAlert = {
  ruleId: string;
  severity: AlertSeverity;
  entity: string;
  evidence: string;
  nextAction: string;
  source: string;
};

type ObservationSnapshot = {
  sources: SourceRecord[];
  channels: ChannelEvidence[];
  payments: PaymentEvidence[];
  metrics: MetricEvidence[];
};

const snapshot: ObservationSnapshot = {
  sources: [
    {
      source: "Fiber JSON-RPC",
      status: "available",
      evidence: "real channel, peer, payment, node, and graph rows collected",
      nextAction: "continue using RPC rows as the primary operator source",
    },
    {
      source: "Fiber Prometheus",
      status: "source-gap",
      evidence: "FIBEROPS_FIBER_METRICS_URL is empty",
      nextAction: "configure a Fiber metrics endpoint before claiming metric-backed gossip health",
    },
    {
      source: "Fiber WebSocket",
      status: "not-configured",
      evidence: "FIBEROPS_FIBER_WS_URL is empty",
      nextAction: "leave store-change event rows empty until a subscription is configured",
    },
    {
      source: "Fiber logs",
      status: "not-configured",
      evidence: "FIBEROPS_FIBER_LOG_PATH is empty",
      nextAction: "mount a real Fiber log path before showing log-derived timeline events",
    },
    {
      source: "CCH orders",
      status: "warning",
      evidence: "get_cch_order returned method not found on the public endpoint",
      nextAction: "treat CCH as optional unless the submission requires order proof",
    },
  ],
  channels: [
    {
      channelId: "ch-ready-low-outbound",
      state: "ready",
      outboundShannons: 0n,
      peerConnected: true,
      source: "Fiber JSON-RPC",
    },
    {
      channelId: "ch-pending",
      state: "pending",
      outboundShannons: 80_000n,
      peerConnected: true,
      source: "Fiber JSON-RPC",
    },
    {
      channelId: "ch-ready-peer-down",
      state: "ready",
      outboundShannons: 1_000_000n,
      peerConnected: false,
      source: "Fiber JSON-RPC",
    },
  ],
  payments: [
    {
      paymentHash: "pay-old-inflight",
      status: "inflight",
      ageSeconds: 7_200,
      source: "Fiber JSON-RPC",
    },
    {
      paymentHash: "pay-failed-route",
      status: "failed",
      ageSeconds: 90,
      error: "route timeout",
      source: "Fiber JSON-RPC",
    },
  ],
  metrics: [],
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function alertsFromSources(sources: SourceRecord[]): DiagnosticAlert[] {
  return sources.flatMap((source): DiagnosticAlert[] => {
    if (source.status === "source-gap") {
      return [
        {
          ruleId: "required_source_gap",
          severity: "critical",
          entity: source.source,
          evidence: source.evidence,
          nextAction: source.nextAction,
          source: source.source,
        },
      ];
    }

    if (source.status === "warning") {
      return [
        {
          ruleId: "optional_source_warning",
          severity: "warning",
          entity: source.source,
          evidence: source.evidence,
          nextAction: source.nextAction,
          source: source.source,
        },
      ];
    }

    return [];
  });
}

function alertsFromChannels(channels: ChannelEvidence[]): DiagnosticAlert[] {
  const alerts: DiagnosticAlert[] = [];

  for (const channel of channels) {
    if (channel.state === "ready" && channel.outboundShannons <= 0n) {
      alerts.push({
        ruleId: "low_ready_channel_outbound_liquidity",
        severity: "critical",
        entity: channel.channelId,
        evidence: `ready channel has ${channel.outboundShannons} outbound shannons`,
        nextAction: "rebalance or do not claim this channel can push payments",
        source: channel.source,
      });
    }

    if (channel.state !== "ready") {
      alerts.push({
        ruleId: "channel_not_ready",
        severity: "warning",
        entity: channel.channelId,
        evidence: `Fiber RPC reported channel state ${channel.state}`,
        nextAction: "inspect channel handshake, funding, or shutdown state",
        source: channel.source,
      });
    }

    if (channel.state === "ready" && !channel.peerConnected) {
      alerts.push({
        ruleId: "ready_channel_peer_disconnected",
        severity: "critical",
        entity: channel.channelId,
        evidence: "ready channel counterparty is missing from connected peers",
        nextAction: "restore the peer connection before relying on this channel",
        source: channel.source,
      });
    }
  }

  return alerts;
}

function alertsFromPayments(payments: PaymentEvidence[]): DiagnosticAlert[] {
  return payments.flatMap((payment): DiagnosticAlert[] => {
    if (payment.status === "inflight" && payment.ageSeconds > 3_600) {
      return [
        {
          ruleId: "old_inflight_payment",
          severity: "warning",
          entity: payment.paymentHash,
          evidence: `payment has been inflight for ${payment.ageSeconds}s`,
          nextAction: "check route status and avoid presenting the payment as settled",
          source: payment.source,
        },
      ];
    }

    if (payment.status === "failed") {
      return [
        {
          ruleId: "payment_failed",
          severity: "warning",
          entity: payment.paymentHash,
          evidence: payment.error ?? "Fiber RPC reported payment failure",
          nextAction: "map the real failure text to a route, peer, asset, or liquidity diagnosis",
          source: payment.source,
        },
      ];
    }

    return [];
  });
}

function alertsFromMetrics(metrics: MetricEvidence[], sources: SourceRecord[]): DiagnosticAlert[] {
  const metricsSource = sources.find((source) => source.source === "Fiber Prometheus");
  if (metricsSource?.status !== "available") return [];

  return metrics
    .filter((metric) => metric.name === "fiber.gossip.rejected_broadcast_messages_total" && metric.value > 0)
    .map((metric) => ({
      ruleId: "gossip_rejection_pressure",
      severity: "warning" as const,
      entity: metric.name,
      evidence: `${metric.name}=${metric.value}`,
      nextAction: "inspect gossip rejection causes from metric and log evidence",
      source: metric.source,
    }));
}

function buildAlerts(observation: ObservationSnapshot): DiagnosticAlert[] {
  return [
    ...alertsFromSources(observation.sources),
    ...alertsFromChannels(observation.channels),
    ...alertsFromPayments(observation.payments),
    ...alertsFromMetrics(observation.metrics, observation.sources),
  ];
}

function printAlerts(alerts: DiagnosticAlert[]) {
  printSection("1. Evidence-derived alerts");
  for (const alert of alerts) {
    console.log(`${alert.severity} ${alert.ruleId} (${alert.entity})`);
    console.log(`  source: ${alert.source}`);
    console.log(`  proof:  ${alert.evidence}`);
    console.log(`  action: ${alert.nextAction}`);
  }
}

function main() {
  const alerts = buildAlerts(snapshot);

  printAlerts(alerts);

  printSection("2. No replacement rows");
  console.log(`metric rows collected: ${snapshot.metrics.length}`);
  console.log(`Prometheus source alerts emitted: ${alerts.filter((alert) => alert.source === "Fiber Prometheus").length}`);
  console.log(`gossip metric alerts emitted: ${alerts.filter((alert) => alert.ruleId === "gossip_rejection_pressure").length}`);
  console.log("Fiber Prometheus source gap is visible, but no gossip counter alert is invented.");

  assert(alerts.some((alert) => alert.ruleId === "required_source_gap" && alert.entity === "Fiber Prometheus"), "Metrics gap should become a source alert");
  assert(alerts.some((alert) => alert.ruleId === "low_ready_channel_outbound_liquidity"), "Low outbound liquidity should come from real channel evidence");
  assert(alerts.some((alert) => alert.ruleId === "ready_channel_peer_disconnected"), "Disconnected ready-channel peer should become an alert");
  assert(alerts.some((alert) => alert.ruleId === "old_inflight_payment"), "Old inflight payment should come from real payment evidence");
  assert(!alerts.some((alert) => alert.ruleId === "gossip_rejection_pressure"), "Missing metrics must not produce fake gossip alerts");
  assert(alerts.every((alert) => alert.evidence.length > 0 && alert.source.length > 0), "Every alert needs source evidence");

  printSection("3. Week 9 invariant (diagnostics)");
  console.log("  - Alerts can explain real evidence and real source gaps.");
  console.log("  - A missing metrics, log, WebSocket, or CCH source is not permission to invent rows.");
  console.log("  - Diagnostic credibility comes from showing the evidence and the next action together.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("35-diagnostics-from-evidence failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
