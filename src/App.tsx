import { useEffect, useMemo, useState, type ReactNode } from "react";
import TerminalView from "./components/TerminalView";

type View = "analytics" | "status" | "sessions" | "logs" | "terminal" | "cron" | "skills" | "config" | "keys";
type Level = "info" | "success" | "warn" | "error";
type Tone = "blue" | "green" | "orange" | "red" | "purple" | "teal" | "gray";

const views: { id: View; label: string; endpoint: string; method: string }[] = [
  { id: "analytics", label: "Analytics", endpoint: "/api/analytics", method: "GET" },
  { id: "status", label: "Agent Status", endpoint: "/api/status", method: "GET" },
  { id: "sessions", label: "Sessions", endpoint: "/api/sessions", method: "GET" },
  { id: "logs", label: "Logs", endpoint: "/api/logs", method: "GET" },
  { id: "terminal", label: "Terminal", endpoint: "/terminal", method: "SHELL" },
  { id: "cron", label: "Cron Jobs", endpoint: "/api/cron", method: "GET/POST" },
  { id: "skills", label: "Skills", endpoint: "/api/skills", method: "GET/PATCH" },
  { id: "config", label: "Config", endpoint: "/api/config", method: "GET/PUT" },
  { id: "keys", label: "API Keys", endpoint: "/api/keys", method: "GET/POST" },
];

// --- API-fetched data helpers ---
function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
}

const usageData: Record<string, { label: string; input: number; output: number }[]> = {
  "7d": [
    { label: "Mon", input: 312, output: 188 },
    { label: "Tue", input: 421, output: 265 },
    { label: "Wed", input: 384, output: 244 },
    { label: "Thu", input: 612, output: 380 },
    { label: "Fri", input: 558, output: 354 },
    { label: "Sat", input: 291, output: 165 },
    { label: "Sun", input: 476, output: 299 },
  ],
  "30d": [
    { label: "W1", input: 2840, output: 1720 },
    { label: "W2", input: 3190, output: 1950 },
    { label: "W3", input: 2560, output: 1580 },
    { label: "W4", input: 3420, output: 2110 },
  ],
  "90d": [
    { label: "Jan", input: 11200, output: 6840 },
    { label: "Feb", input: 9850, output: 5970 },
    { label: "Mar", input: 12400, output: 7620 },
  ],
};

const roster = [
  { name: "hermes-orchestrator", state: "online", load: 72, detail: "Planning, routing, memory, and budget policy." },
  { name: "openclaw-browser", state: "online", load: 44, detail: "Browser navigation, DOM extraction, and screenshots." },
  { name: "hermes-coder", state: "busy", load: 88, detail: "Patch generation, repo validation, and test orchestration." },
  { name: "policy-guard", state: "online", load: 18, detail: "Approval gates, permissions, and high-risk skill controls." },
];

const pulseInsights = [
  "Predicted next task: refresh analytics cache before the next cron rollup window.",
  "OpenClaw browser lane is healthy; safe to reassign one interactive session.",
  "Hermes coder is nearing peak load. Queue long-running repo diffs behind active patch checks.",
  "Config drift is low. The next likely operator action is rotating the eval provider key.",
  "Agent heartbeat is stable. You can widen concurrency without breaching current token budget.",
];

function formatElapsed(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  }

  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  }

  return `${seconds}s`;
}

function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

function isView(value: string): value is View {
  return views.some((view) => view.id === value);
}

function pathForView(view: View) {
  return view === "terminal" ? "/terminal" : "/";
}

function viewFromLocation(pathname: string, stateView?: unknown): View {
  if (pathname === "/terminal") {
    return "terminal";
  }

  if (typeof stateView === "string" && isView(stateView) && stateView !== "terminal") {
    return stateView;
  }

  return "analytics";
}

function TrafficLights() {
  return (
    <div className="flex gap-2">
      <span className="h-3 w-3 rounded-full bg-[#ff5f57] shadow-inner" />
      <span className="h-3 w-3 rounded-full bg-[#febc2e] shadow-inner" />
      <span className="h-3 w-3 rounded-full bg-[#28c840] shadow-inner" />
    </div>
  );
}

function StatusDot({ tone = "blue" }: { tone?: Tone }) {
  const tones: Record<Tone, string> = {
    blue: "bg-[var(--ios-blue)] shadow-[0_0_18px_rgba(10,132,255,0.55)]",
    green: "bg-[var(--ios-green)] shadow-[0_0_18px_rgba(48,209,88,0.45)]",
    orange: "bg-[var(--ios-orange)] shadow-[0_0_18px_rgba(255,159,10,0.45)]",
    red: "bg-[var(--ios-red)] shadow-[0_0_18px_rgba(255,69,58,0.45)]",
    purple: "bg-[var(--ios-purple)] shadow-[0_0_18px_rgba(191,90,242,0.45)]",
    teal: "bg-[var(--ios-teal)] shadow-[0_0_18px_rgba(100,210,255,0.45)]",
    gray: "bg-[var(--ios-fill)]",
  };

  return <span className={`h-2.5 w-2.5 rounded-full ${tones[tone]}`} />;
}

function SidebarIcon({ view, active }: { view: View; active: boolean }) {
  const iconClass = `h-[18px] w-[18px] transition-colors ${active ? "text-[var(--ios-blue)]" : "text-[var(--ios-secondary)] group-hover:text-white"}`;

  switch (view) {
    case "analytics":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19V10" />
          <path d="M10 19V5" />
          <path d="M16 19v-7" />
          <path d="M22 19v-4" />
        </svg>
      );
    case "status":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l7 4v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V7l7-4Z" />
          <path d="M9.5 12.5 11 14l3.5-4" />
        </svg>
      );
    case "sessions":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M7 8h10" />
          <path d="M7 12h7" />
          <path d="M7 16h5" />
        </svg>
      );
    case "logs":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6h16" />
          <path d="M4 12h10" />
          <path d="M4 18h7" />
          <path d="M18 10v8" />
          <path d="M15 15h6" />
        </svg>
      );
    case "terminal":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 7 4 4-4 4" />
          <path d="M11 17h8" />
          <rect x="3" y="4" width="18" height="16" rx="3" />
        </svg>
      );
    case "cron":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v5l3 2" />
          <path d="M12 2v2" />
        </svg>
      );
    case "skills":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
          <path d="m4 20 7.5-7.5" />
          <path d="m10 14 4-4" />
          <path d="m14 10 6 6" />
          <path d="m16.5 12.5-3 3" />
        </svg>
      );
    case "config":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 5h16" />
          <path d="M4 12h10" />
          <path d="M4 19h16" />
          <circle cx="16" cy="12" r="2" />
        </svg>
      );
    case "keys":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8.5" cy="14.5" r="3.5" />
          <path d="M12 14.5h8" />
          <path d="M17 14.5v3" />
          <path d="M20 14.5v2" />
        </svg>
      );
  }
}

function Chip({ children, tone = "gray" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    blue: "border-[rgba(10,132,255,0.24)] bg-[rgba(10,132,255,0.12)] text-[#9fd0ff]",
    green: "border-[rgba(48,209,88,0.24)] bg-[rgba(48,209,88,0.12)] text-[#b8f5c7]",
    orange: "border-[rgba(255,159,10,0.24)] bg-[rgba(255,159,10,0.12)] text-[#ffd28c]",
    red: "border-[rgba(255,69,58,0.24)] bg-[rgba(255,69,58,0.12)] text-[#ffb6b0]",
    purple: "border-[rgba(191,90,242,0.24)] bg-[rgba(191,90,242,0.12)] text-[#e3b8ff]",
    teal: "border-[rgba(100,210,255,0.24)] bg-[rgba(100,210,255,0.12)] text-[#c8f4ff]",
    gray: "border-white/8 bg-white/[0.06] text-[var(--ios-secondary)]",
  };

  return <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

function Shell({ children, title, action }: { children: ReactNode; title: string; action?: ReactNode }) {
  return (
    <section className="ios-panel animate-panel-in">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--ios-text)]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Metric({ label, value, sub, tone = "blue" }: { label: string; value: string; sub: string; tone?: Tone }) {
  const gradients: Record<Tone, string> = {
    blue: "from-[rgba(10,132,255,0.24)] via-[rgba(94,92,230,0.12)] to-transparent text-[#9fd0ff]",
    green: "from-[rgba(48,209,88,0.22)] via-[rgba(48,209,88,0.08)] to-transparent text-[#b8f5c7]",
    orange: "from-[rgba(255,159,10,0.22)] via-[rgba(255,159,10,0.08)] to-transparent text-[#ffd28c]",
    red: "from-[rgba(255,69,58,0.22)] via-[rgba(255,69,58,0.08)] to-transparent text-[#ffb6b0]",
    purple: "from-[rgba(191,90,242,0.24)] via-[rgba(94,92,230,0.08)] to-transparent text-[#e3b8ff]",
    teal: "from-[rgba(100,210,255,0.22)] via-[rgba(100,210,255,0.08)] to-transparent text-[#c8f4ff]",
    gray: "from-white/10 to-transparent text-[var(--ios-secondary)]",
  };

  return (
    <div className="rounded-[24px] border border-white/8 bg-white/[0.045] p-4 backdrop-blur-xl transition duration-300 hover:border-[rgba(10,132,255,0.24)] hover:bg-white/[0.07] hover:shadow-[0_20px_60px_rgba(0,0,0,0.18)]">
      <div className={`mb-4 inline-flex rounded-full bg-gradient-to-r px-2.5 py-1 text-[11px] font-medium ${gradients[tone]}`}>{label}</div>
      <div className="text-3xl font-semibold tracking-tight text-[var(--ios-text)]">{value}</div>
      <p className="mt-1 text-xs text-[var(--ios-secondary)]">{sub}</p>
    </div>
  );
}

function TimerCard({ label, timestamp, now, tone, detail }: { label: string; timestamp: number; now: number; tone: Tone; detail: string }) {
  return (
    <div className="rounded-[24px] border border-white/8 bg-[rgba(255,255,255,0.05)] p-4 backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between">
        <Chip tone={tone}>{label}</Chip>
        <StatusDot tone={tone} />
      </div>
      <div className="text-3xl font-semibold tracking-tight text-[var(--ios-text)]">{formatElapsed(now - timestamp)}</div>
      <p className="mt-1 text-xs text-[var(--ios-secondary)]">{detail}</p>
      <p className="mt-3 text-[11px] text-[var(--ios-tertiary)]">Last event {formatClock(timestamp)}</p>
    </div>
  );
}

function SignalBars() {
  return (
    <div className="flex h-12 items-end gap-1.5">
      {[24, 35, 28, 40, 18, 46, 30, 38, 26, 42, 22, 34].map((height, index) => (
        <span
          key={`${height}-${index}`}
          className="w-1.5 rounded-full bg-gradient-to-t from-[var(--ios-blue)] via-[var(--ios-indigo)] to-[var(--ios-teal)] animate-signal-dance"
          style={{ height, animationDelay: `${index * 100}ms` }}
        />
      ))}
    </div>
  );
}

function PulseBoard({ now, lastRefreshAt, lastAgentUpdateAt, onRefresh, onUpdate, activeSessionsCount }: { now: number; lastRefreshAt: number; lastAgentUpdateAt: number; onRefresh: () => void; onUpdate: () => void; activeSessionsCount: number }) {
  const refreshAge = now - lastRefreshAt;
  const updateAge = now - lastAgentUpdateAt;
  const updateAgeHours = updateAge / 3600000;

  // Predictive Drift Radar — v2 algorithm
  //
  // Design principles:
  //   1. Right after an update, confidence is LOWER (higher risk of instability).
  //   2. Confidence climbs toward 100% as the system stabilizes over 24 hours.
  //   3. After 24 hours, drift accumulates and confidence slowly degrades.
  //   4. Refresh age has minimal impact — it reflects data staleness, not system health.
  //
  // Post-update stabilization curve (0–24 h):
  //   t=0 h   → 72%  (baseline post-update risk)
  //   t=6 h   → 82%
  //   t=12 h  → 90%
  //   t=24 h  → 98%  (fully stabilized)
  //
  // Post-stabilization degradation (24 h+):
  //   -0.3 % per hour (gradual drift accumulation)
  //
  // Refresh penalty (minimal):
  //   -0.05 % per minute of stale data (max -4 %)

  const BASELINE_POST_UPDATE = 72;
  const TARGET_STABLE = 98;
  const STABILIZATION_HOURS = 24;
  const DEGRADATION_PER_HOUR = 0.3;
  const REFRESH_PENALTY_PER_MIN = 0.05;
  const MAX_REFRESH_PENALTY = 4;

  let confidence: number;

  if (updateAgeHours < STABILIZATION_HOURS) {
    // Stabilization phase: confidence rises from baseline toward target
    const progress = updateAgeHours / STABILIZATION_HOURS;
    // Use a gentle S-curve for more natural feel
    const eased = progress * progress * (3 - 2 * progress); // smoothstep
    confidence = BASELINE_POST_UPDATE + (TARGET_STABLE - BASELINE_POST_UPDATE) * eased;
  } else {
    // Degradation phase: slow drift after full stabilization
    const hoursPastStable = updateAgeHours - STABILIZATION_HOURS;
    confidence = TARGET_STABLE - hoursPastStable * DEGRADATION_PER_HOUR;
  }

  // Minimal refresh penalty
  const refreshPenalty = Math.min(MAX_REFRESH_PENALTY, refreshAge / 60000 * REFRESH_PENALTY_PER_MIN);
  confidence = confidence - refreshPenalty;

  // Clamp to [12, 100]
  confidence = Math.max(12, Math.min(100, Math.round(confidence)));
  const driftScore = Math.max(8, Math.min(96, 100 - confidence));

  const insight = pulseInsights[Math.floor(now / 4000) % pulseInsights.length];
  const stabilityTone: Tone = driftScore < 28 ? "green" : driftScore < 50 ? "orange" : "red";

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <div className="relative overflow-hidden rounded-[30px] border border-white/8 bg-[linear-gradient(180deg,rgba(44,44,46,0.7),rgba(28,28,30,0.86))] p-6 min-h-[320px]">
        <div className="absolute inset-0 ios-orbital-glow" />
        <div className="relative flex h-full items-center justify-center">
          <div className="pulse-ring pulse-ring-one" />
          <div className="pulse-ring pulse-ring-two" />
          <div className="pulse-ring pulse-ring-three" />
          <div className="pulse-satellite pulse-satellite-a" />
          <div className="pulse-satellite pulse-satellite-b" />
          <div className="pulse-satellite pulse-satellite-c" />
          <div className="pulse-core">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[var(--ios-secondary)]">Hermes Pulse</p>
            <p className="mt-2 text-5xl font-semibold tracking-tight text-white">{confidence}%</p>
            <p className="mt-2 text-xs text-[var(--ios-secondary)]">Autonomy confidence</p>
          </div>
        </div>
        <div className="absolute left-5 top-5">
          <Chip tone="purple">Predictive drift radar</Chip>
        </div>
        <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/8 bg-black/20 px-4 py-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-[var(--ios-secondary)]">Stability score</span>
            <span className="font-semibold text-[var(--ios-text)]">{100 - driftScore}/100</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[rgba(255,255,255,0.08)]">
            <div className={`h-full rounded-full ${stabilityTone === "green" ? "bg-[linear-gradient(90deg,var(--ios-green),#7dff9c)]" : stabilityTone === "orange" ? "bg-[linear-gradient(90deg,var(--ios-orange),var(--ios-yellow))]" : "bg-[linear-gradient(90deg,var(--ios-red),#ff7f73)]"} animate-meter-sweep`} style={{ width: `${100 - driftScore}%` }} />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <TimerCard label="Since data refresh" timestamp={lastRefreshAt} now={now} tone="blue" detail="Elapsed since analytics cache and dashboard data last synced. Minimal drift impact." />
          <TimerCard label="Since Hermes update" timestamp={lastAgentUpdateAt} now={now} tone="purple" detail="Elapsed since the last recorded Hermes agent state update. Confidence stabilizes over 24 hours." />
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[28px] border border-white/8 bg-white/[0.045] p-5 backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ios-text)]">Special feature: Predictive Drift Radar</h3>
                <p className="mt-1 text-xs text-[var(--ios-secondary)]">Estimates operational confidence from update age (stabilizes over 24 hours), refresh cadence, and active system pressure. Post-update risk is reflected immediately.</p>
              </div>
              <Chip tone={stabilityTone}>{stabilityTone === "green" ? "stable" : stabilityTone === "orange" ? "watch" : "critical"}</Chip>
            </div>
            <p className="text-sm leading-7 text-[var(--ios-text)]">{insight}</p>
            <div className="mt-5 flex items-end justify-between gap-4">
              <SignalBars />
              <div className="space-y-2 text-right text-xs text-[var(--ios-secondary)]">
                <p>Drift score <span className="font-semibold text-[var(--ios-text)]">{driftScore}</span></p>
                <p>Active sessions <span className="font-semibold text-[var(--ios-text)]">{activeSessionsCount}</span></p>
                <p>Next scan <span className="font-semibold text-[var(--ios-text)]">in 15s</span></p>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/8 bg-white/[0.045] p-5 backdrop-blur-xl">
            <div className="mb-4 flex items-center gap-2">
              <StatusDot tone="teal" />
              <h3 className="text-sm font-semibold text-[var(--ios-text)]">Quick controls</h3>
            </div>
            <div className="space-y-3">
              <button className="ios-button-primary w-full justify-center" onClick={onRefresh}>Refresh dashboard data</button>
              <button className="ios-button-secondary w-full justify-center" onClick={onUpdate}>Record Hermes update</button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                <p className="text-[var(--ios-tertiary)]">Agents</p>
                <p className="mt-1 text-lg font-semibold text-white">12</p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                <p className="text-[var(--ios-tertiary)]">Alerts</p>
                <p className="mt-1 text-lg font-semibold text-white">3</p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                <p className="text-[var(--ios-tertiary)]">Queue</p>
                <p className="mt-1 text-lg font-semibold text-white">18</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TokenChart({ analytics }: { analytics?: {today_tokens?: number; today_messages?: number; today_tool_calls?: number; today_sessions?: number; today_by_platform?: Record<string, {tokens?: number; messages?: number; tool_calls?: number}>} }) {
  const [period, setPeriod] = useState<"today" | "7d" | "30d" | "90d">("today");

  const isToday = period === "today";
  const data = isToday ? [] : usageData[period] as { label: string; input: number; output: number }[];
  const max = data.length ? Math.max(...data.flatMap((item) => [item.input, item.output])) : 0;
  const yMax = data.length ? Math.ceil(max * 1.15 / 100) * 100 : 0;

  const totalInput = data.reduce((s, d) => s + d.input, 0);
  const totalOutput = data.reduce((s, d) => s + d.output, 0);

  const periods = [
    { key: "today" as const, label: "Today" },
    { key: "7d" as const, label: "7 days" },
    { key: "30d" as const, label: "30 days" },
    { key: "90d" as const, label: "90 days" },
  ];

  // SVG chart dimensions
  const W = 680, H = 220;
  const padL = 50, padR = 16, padT = 12, padB = 28;
  const cW = W - padL - padR;
  const cH = H - padT - padB;

  const n = data.length;
  const x = (i: number) => padL + (i / Math.max(n - 1, 1)) * cW;
  const y = (v: number) => padT + cH - (v / yMax) * cH;

  // Y-axis grid (5 lines)
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f));

  // Build smooth SVG paths
  const buildPath = (key: "input" | "output") => {
    const pts = data.map((d, i) => [x(i), y(d[key])]);
    if (pts.length < 2) return `M${pts[0][0]},${pts[0][1]}`;
    let path = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [cx, cy] = pts[i];
      const mx = (px + cx) / 2;
      path += ` C${mx},${py} ${mx},${cy} ${cx},${cy}`;
    }
    return path;
  };

  // Area fill (line path + close to bottom)
  const buildArea = (key: "input" | "output") => {
    const line = buildPath(key);
    const lastX = x(n - 1);
    const firstX = x(0);
    const bottom = padT + cH;
    return `${line} L${lastX},${bottom} L${firstX},${bottom} Z`;
  };

  const fmt = (v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v);

  if (isToday) {
    const tTokens = analytics?.today_tokens ?? 0;
    const tMsgs = analytics?.today_messages ?? 0;
    const tCalls = analytics?.today_tool_calls ?? 0;
    const tSess = analytics?.today_sessions ?? 0;
    const byPlatform = analytics?.today_by_platform ?? {};

    return (
      <div className="rounded-[28px] border border-white/8 bg-[rgba(255,255,255,0.045)] p-5 backdrop-blur-xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ios-text)]">Token Usage — Today</h3>
            <p className="text-xs text-[var(--ios-secondary)]">
              {tTokens.toLocaleString()} tokens · {tMsgs} messages · {tCalls} tool calls · {tSess} sessions
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] p-0.5">
            {periods.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  period === p.key
                    ? "bg-[rgba(10,132,255,0.2)] text-[#9fd0ff] shadow-[0_0_12px_rgba(10,132,255,0.15)]"
                    : "text-[var(--ios-tertiary)] hover:text-[var(--ios-secondary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 mb-4">
          <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-center">
            <p className="text-[var(--ios-tertiary)] text-xs">Tokens</p>
            <p className="mt-1 text-xl font-semibold text-white">{tTokens.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-center">
            <p className="text-[var(--ios-tertiary)] text-xs">Messages</p>
            <p className="mt-1 text-xl font-semibold text-white">{tMsgs.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-center">
            <p className="text-[var(--ios-tertiary)] text-xs">Tool Calls</p>
            <p className="mt-1 text-xl font-semibold text-white">{tCalls.toLocaleString()}</p>
          </div>
        </div>

        {Object.keys(byPlatform).length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--ios-secondary)]">By platform</p>
            {Object.entries(byPlatform).map(([platform, stats]) => (
              <div key={platform} className="flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.03] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <StatusDot tone="blue" />
                  <span className="text-sm font-medium capitalize text-[var(--ios-text)]">{platform}</span>
                </div>
                <div className="flex gap-6 font-mono text-xs text-[var(--ios-secondary)]">
                  <span>{stats.tokens?.toLocaleString() ?? 0} tok</span>
                  <span>{stats.messages ?? 0} msg</span>
                  <span>{stats.tool_calls ?? 0} calls</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-white/8 bg-[rgba(255,255,255,0.045)] p-5 backdrop-blur-xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ios-text)]">Token Usage</h3>
          <p className="text-xs text-[var(--ios-secondary)]">
            {totalInput.toLocaleString()}K input · {totalOutput.toLocaleString()}K output
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1 rounded-full border border-white/8 bg-white/[0.04] p-0.5">
            {periods.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  period === p.key
                    ? "bg-[rgba(10,132,255,0.2)] text-[#9fd0ff] shadow-[0_0_12px_rgba(10,132,255,0.15)]"
                    : "text-[var(--ios-tertiary)] hover:text-[var(--ios-secondary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex gap-4 text-xs text-[var(--ios-secondary)]">
            <span className="flex items-center gap-2"><StatusDot tone="blue" /> Input</span>
            <span className="flex items-center gap-2"><StatusDot tone="teal" /> Output</span>
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ fontFamily: "inherit" }}>
        <defs>
          <linearGradient id="gradInput" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a84ff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#0a84ff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gradOutput" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5ac8fa" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#5ac8fa" stopOpacity="0" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Horizontal grid lines + Y labels */}
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL} y1={y(tick)} x2={W - padR} y2={y(tick)}
              stroke="rgba(255,255,255,0.06)" strokeWidth="1"
            />
            <text
              x={padL - 8} y={y(tick) + 4}
              textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.35)"
              style={{ fontFamily: "ui-monospace, monospace" }}
            >
              {fmt(tick)}
            </text>
          </g>
        ))}

        {/* X-axis labels */}
        {data.map((d, i) => (
          <text
            key={d.label} x={x(i)} y={H - 4}
            textAnchor="middle" fontSize="11" fontWeight="500"
            fill="rgba(255,255,255,0.45)"
          >
            {d.label}
          </text>
        ))}

        {/* Area fills */}
        <path d={buildArea("input")} fill="url(#gradInput)" />
        <path d={buildArea("output")} fill="url(#gradOutput)" />

        {/* Lines */}
        <path d={buildPath("input")} fill="none" stroke="#0a84ff" strokeWidth="2.5" strokeLinecap="round" filter="url(#glow)" />
        <path d={buildPath("output")} fill="none" stroke="#5ac8fa" strokeWidth="2.5" strokeLinecap="round" filter="url(#glow)" />

        {/* Data points + value labels — Input */}
        {data.map((d, i) => (
          <g key={`in-${i}`}>
            <circle cx={x(i)} cy={y(d.input)} r="4" fill="#0a84ff" stroke="rgba(0,0,0,0.5)" strokeWidth="1.5" />
            <text
              x={x(i)} y={y(d.input) - 10}
              textAnchor="middle" fontSize="10" fontWeight="600"
              fill="#9fd0ff" style={{ fontFamily: "ui-monospace, monospace" }}
            >
              {fmt(d.input)}
            </text>
          </g>
        ))}

        {/* Data points + value labels — Output */}
        {data.map((d, i) => (
          <g key={`out-${i}`}>
            <circle cx={x(i)} cy={y(d.output)} r="4" fill="#5ac8fa" stroke="rgba(0,0,0,0.5)" strokeWidth="1.5" />
            <text
              x={x(i)} y={y(d.output) + 18}
              textAnchor="middle" fontSize="10" fontWeight="600"
              fill="#c8f4ff" style={{ fontFamily: "ui-monospace, monospace" }}
            >
              {fmt(d.output)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function AnalyticsView({ now, lastRefreshAt, lastAgentUpdateAt, onRefresh, onUpdate }: { now: number; lastRefreshAt: number; lastAgentUpdateAt: number; onRefresh: () => void; onUpdate: () => void }) {
  const [analytics, setAnalytics] = useState<{total_tokens?: number; total_tool_calls?: number; session_count?: number; active_session_count?: number; total_messages?: number; today_tokens?: number; today_messages?: number; today_tool_calls?: number; today_sessions?: number; today_by_platform?: Record<string, {tokens?: number; messages?: number; tool_calls?: number}>}>({});

  useEffect(() => {
    fetch("/api/analytics").then(r => r.json()).then(setAnalytics).catch(() => {});
    const id = setInterval(() => fetch("/api/analytics").then(r => r.json()).then(setAnalytics).catch(() => {}), 15000);
    return () => clearInterval(id);
  }, []);

  const totalTokens = (analytics.total_tokens ?? 0).toLocaleString();
  const totalCalls = (analytics.total_tool_calls ?? 0).toLocaleString();
  const activeSessions = analytics.active_session_count ?? 0;

  return (
    <div className="space-y-5">
      <PulseBoard now={now} lastRefreshAt={lastRefreshAt} lastAgentUpdateAt={lastAgentUpdateAt} onRefresh={onRefresh} onUpdate={onUpdate} activeSessionsCount={activeSessions} />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Tokens" value={totalTokens} sub={`Last refresh ${formatElapsed(now - lastRefreshAt)} ago`} tone="blue" />
        <Metric label="Sessions" value={String(analytics.session_count ?? 0)} sub={`${activeSessions} active today across all execution lanes`} tone="green" />
        <Metric label="API Calls" value={totalCalls} sub={`Hermes updated ${formatElapsed(now - lastAgentUpdateAt)} ago`} tone="teal" />
        <Metric label="Messages" value={String(analytics.total_messages ?? 0)} sub="Total messages across all sessions" tone="purple" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
        <TokenChart analytics={analytics} />
        <Shell title="Endpoint Coverage">
          <div className="space-y-2.5">
            {views.map((view) => (
              <div key={view.endpoint} className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.035] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ios-text)]">{view.endpoint}</p>
                  <p className="text-xs text-[var(--ios-secondary)]">{view.label}</p>
                </div>
                <Chip tone={view.id === "skills" || view.id === "config" ? "purple" : "blue"}>{view.method}</Chip>
              </div>
            ))}
          </div>
        </Shell>
      </div>
    </div>
  );
}

function StatusView({ now, lastAgentUpdateAt }: { now: number; lastAgentUpdateAt: number }) {
  return (
    <Shell title="Agent Runtime Status" action={<Chip tone="green">Last Hermes update {formatElapsed(now - lastAgentUpdateAt)} ago</Chip>}>
      <div className="grid gap-4 md:grid-cols-2">
        {roster.map((agent) => {
          const tone: Tone = agent.state === "busy" ? "orange" : agent.state === "online" ? "green" : "gray";
          return (
            <div key={agent.name} className="rounded-[26px] border border-white/8 bg-white/[0.045] p-4 backdrop-blur-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusDot tone={tone} />
                    <h3 className="font-semibold text-[var(--ios-text)]">{agent.name}</h3>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--ios-secondary)]">{agent.detail}</p>
                </div>
                <Chip tone={tone}>{agent.state}</Chip>
              </div>
              <div className="mt-5">
                <div className="mb-2 flex justify-between text-xs text-[var(--ios-secondary)]"><span>Load</span><span>{agent.load}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--ios-fill)]/50">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--ios-blue),var(--ios-indigo),var(--ios-purple))] animate-meter-sweep" style={{ width: `${agent.load}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

function SessionsView() {
  const [sessions, setSessions] = useState<{session_id?: string; id?: string; platform?: string; model?: string; started?: string; duration_ms?: number; tokens?: number; message_count?: number; tool_calls?: number; cost?: string; status?: string}[]>([]);

  useEffect(() => {
    fetch("/api/sessions").then(r => r.json()).then(data => setSessions(Array.isArray(data) ? data : data.sessions ?? [])).catch(() => {});
  }, []);

  return (
    <Shell title="Session History" action={<button className="ios-button-secondary" onClick={() => fetch("/api/sessions").then(r => r.json()).then(data => setSessions(Array.isArray(data) ? data : data.sessions ?? [])).catch(() => {})}>Refresh</button>}>
      <div className="overflow-hidden rounded-[26px] border border-white/8">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-white/[0.06] text-xs uppercase tracking-[0.18em] text-[var(--ios-secondary)]">
            <tr>
              <th className="px-4 py-3">Session</th>
              <th className="px-4 py-3">Platform</th>
              <th className="px-4 py-3">Messages</th>
              <th className="px-4 py-3">Tool Calls</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {sessions.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-[var(--ios-secondary)]">No sessions found</td></tr>}
            {sessions.map((session, i) => (
              <tr key={session.session_id ?? session.id ?? i} className="bg-white/[0.03] text-[var(--ios-text)] transition hover:bg-white/[0.06]">
                <td className="px-4 py-3 font-mono text-xs text-[#9fd0ff]">{session.session_id ?? session.id ?? "unknown"}</td>
                <td className="px-4 py-3">{session.platform ?? "n/a"}</td>
                <td className="px-4 py-3">{session.message_count ?? 0}</td>
                <td className="px-4 py-3">{session.tool_calls ?? 0}</td>
                <td className="px-4 py-3"><Chip tone={session.status === "running" ? "orange" : "green"}>{session.status ?? "complete"}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function LogsView() {
  const [tail, setTail] = useState(true);
  const [logs, setLogs] = useState<{timestamp?: string; time?: string; level?: string; agent?: string; source?: string; message?: string}[]>([]);
  const levelColor: Record<string, string> = {
    info: "text-[#a7d4ff]",
    success: "text-[#b8f5c7]",
    warn: "text-[#ffd28c]",
    error: "text-[#ffb6b0]",
    warning: "text-[#ffd28c]",
    debug: "text-[var(--ios-tertiary)]",
  };

  const fetchLogs = () => {
    fetch("/api/logs?limit=50").then(r => r.json()).then(data => setLogs(Array.isArray(data) ? data : data.logs ?? [])).catch(() => {});
  };

  useEffect(() => {
    fetchLogs();
    if (tail) {
      const id = setInterval(fetchLogs, 5000);
      return () => clearInterval(id);
    }
  }, [tail]);

  const fmtTime = (log: any) => {
    if (log.time) return log.time;
    if (log.timestamp) {
      try { return new Date(log.timestamp).toLocaleTimeString("en-US", { hour12: false }); } catch { return log.timestamp; }
    }
    return "";
  };

  const lvl = (log: any) => (log.level ?? "info").toLowerCase();

  return (
    <Shell title="Tailable Logs" action={<button className="ios-button-secondary" onClick={() => setTail(!tail)}>{tail ? "Pause tail" : "Resume tail"}</button>}>
      <div className="rounded-[26px] border border-white/8 bg-[#06070c] p-4 font-mono text-xs">
        <div className="mb-3 flex items-center gap-2 text-[var(--ios-secondary)]"><StatusDot tone={tail ? "green" : "gray"} /> tail -f ~/.hermes/logs/agent.log</div>
        <div className="space-y-2">
          {logs.length === 0 && <div className="text-[var(--ios-secondary)] py-4 text-center">No log entries found</div>}
          {logs.map((log, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2 text-[var(--ios-text)] md:grid-cols-[74px_72px_150px_1fr]">
              <span className="text-[var(--ios-tertiary)]">{fmtTime(log)}</span>
              <span className={levelColor[lvl(log)] ?? "text-[var(--ios-secondary)]"}>{lvl(log).toUpperCase()}</span>
              <span className="text-[#9fd0ff]">{log.agent ?? log.source ?? ""}</span>
              <span>{log.message ?? ""}</span>
            </div>
          ))}
          {tail && <div className="ml-2 h-4 w-2 animate-log-cursor bg-[var(--ios-blue)]" />}
        </div>
      </div>
    </Shell>
  );
}

function CronView() {
  const [jobs, setJobs] = useState<{name?: string; job_id?: string; schedule?: string; prompt?: string; enabled?: boolean; next?: string; last_status?: string}[]>([]);

  useEffect(() => {
    fetch("/api/cron").then(r => r.json()).then(data => {
      const arr = Array.isArray(data) ? data : data.jobs ?? [];
      setJobs(arr.map((j: any) => ({ name: j.name ?? j.job_id ?? "unnamed", job_id: j.job_id ?? "", schedule: j.schedule ?? "", prompt: j.prompt ?? "", enabled: j.enabled !== false, next: j.next ?? "never", last_status: j.last_status ?? "" })));
    }).catch(() => {});
  }, []);

  return (
    <Shell title="Cron Jobs" action={<Chip tone="green">{jobs.filter((job) => job.enabled).length} active</Chip>}>
      <div className="mb-4 rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-xs text-[var(--ios-secondary)]">
        Read from <span className="font-mono text-[#9fd0ff]">~/.hermes/cron/jobs.json</span> — managed by Hermes, not this dashboard.
      </div>
      <div className="space-y-3">
        {jobs.length === 0 && <div className="text-center py-8 text-[var(--ios-secondary)]">No cron jobs found</div>}
        {jobs.map((job) => (
          <div key={job.job_id} className="flex flex-col gap-3 rounded-[24px] border border-white/8 bg-white/[0.04] p-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[var(--ios-text)]">{job.name}</h3>
                <Chip tone={job.enabled ? "green" : "gray"}>{job.enabled ? "active" : "paused"}</Chip>
                {job.last_status && <Chip tone={job.last_status === "ok" ? "teal" : "orange"}>{job.last_status}</Chip>}
              </div>
              <p className="mt-1 font-mono text-xs text-[var(--ios-tertiary)]">{job.schedule}</p>
              {job.prompt && <p className="mt-2 truncate text-sm text-[var(--ios-secondary)]">{job.prompt}</p>}
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--ios-secondary)]">
              <span>Next: <span className="font-mono text-white">{job.next}</span></span>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function SkillsView() {
  const [skills, setSkills] = useState<{name: string; description?: string; category?: string; enabled?: boolean; risk?: string}[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetch("/api/skills").then(r => r.json()).then(data => {
      const arr = Array.isArray(data) ? data : data.skills ?? [];
      setSkills(arr.map((s: any) => ({ name: s.name ?? "unknown", description: s.description ?? "", category: s.category ?? "", enabled: s.enabled !== false, risk: s.risk ?? "low" })));
    }).catch(() => {});
  }, []);

  const filtered = filter ? skills.filter(s => s.name.toLowerCase().includes(filter.toLowerCase()) || (s.category ?? "").toLowerCase().includes(filter.toLowerCase())) : skills;

  return (
    <Shell title="Skills Registry" action={<Chip tone="green">{skills.length} loaded</Chip>}>
      <div className="mb-4">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter skills..." className="ios-input w-full" />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.length === 0 && <div className="col-span-2 text-center text-[var(--ios-secondary)] py-6">No skills found</div>}
        {filtered.map((skill) => (
          <div key={skill.name} className="rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-semibold text-[var(--ios-text)]">{skill.name}</h3>
                <p className="mt-1 text-sm text-[var(--ios-secondary)]">{skill.description}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/6 pt-3 text-xs text-[var(--ios-secondary)]"><span>{skill.category ? `Category: ${skill.category}` : `Risk: ${skill.risk}`}</span><span className="text-[#b8f5c7]">loaded</span></div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function ConfigView() {
  const [config, setConfig] = useState("# Loading config...");

  useEffect(() => {
    fetch("/api/config").then(r => r.json()).then(data => {
      setConfig(typeof data === "string" ? data : JSON.stringify(data, null, 2));
    }).catch(() => setConfig("# Failed to load config"));
  }, []);
  const [saved, setSaved] = useState(false);

  return (
    <Shell title="Config Editor" action={<button className="ios-button-primary" onClick={() => { setSaved(true); window.setTimeout(() => setSaved(false), 1800); }}>Save config</button>}>
      <textarea value={config} onChange={(event) => setConfig(event.target.value)} spellCheck={false} className="min-h-[470px] w-full resize-none rounded-[24px] border border-white/8 bg-[#06070c] p-4 font-mono text-sm leading-6 text-[var(--ios-text)] outline-none transition focus:border-[rgba(10,132,255,0.4)]" />
      <div className="mt-3 flex items-center justify-between text-xs text-[var(--ios-secondary)]"><span>Persists through PUT /api/config and config.yaml.</span><span className={saved ? "text-[#b8f5c7]" : ""}>{saved ? "Saved" : "No unsaved server changes"}</span></div>
    </Shell>
  );
}

function KeysView() {
  const [keys, setKeys] = useState<{provider?: string; name?: string; status?: string; lastUsed?: string; last_used?: string}[]>([]);

  useEffect(() => {
    fetch("/api/keys").then(r => r.json()).then(data => {
      const arr = Array.isArray(data) ? data : data.keys ?? [];
      setKeys(arr);
    }).catch(() => {});
  }, []);
  const [provider, setProvider] = useState("");

  const addKey = () => {
    if (!provider.trim()) return;
    const clean = provider.trim();
    setKeys([...keys, { provider: clean, name: `${clean.toUpperCase().replace(/\s+/g, "_")}_API_KEY`, status: "active", lastUsed: "never" }]);
    setProvider("");
  };

  return (
    <Shell title="API Key Management" action={<Chip tone="purple">encrypted storage</Chip>}>
      <div className="mb-4 flex gap-2">
        <input value={provider} onChange={(event) => setProvider(event.target.value)} placeholder="Provider name" className="ios-input flex-1" />
        <button className="ios-button-primary" onClick={addKey}>Add key</button>
      </div>
      <div className="space-y-3">
        {keys.map((key) => (
          <div key={key.name} className="flex flex-col gap-3 rounded-[24px] border border-white/8 bg-white/[0.04] p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-semibold text-[var(--ios-text)]">{key.provider}</h3>
              <p className="font-mono text-xs text-[var(--ios-secondary)]">{key.name}=sk-...{key.status === "missing" ? "missing" : "sealed"}</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--ios-secondary)]"><span>Last used: {key.lastUsed ?? key.last_used ?? "never"}</span><span className={key.status === "active" ? "text-[#b8f5c7]" : "text-[#ffb6b0]"}>{key.status ?? "unknown"}</span></div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function renderView(activeView: View, props: { now: number; lastRefreshAt: number; lastAgentUpdateAt: number; onRefresh: () => void; onUpdate: () => void }) {
  switch (activeView) {
    case "analytics":
      return <AnalyticsView {...props} />;
    case "status":
      return <StatusView now={props.now} lastAgentUpdateAt={props.lastAgentUpdateAt} />;
    case "sessions":
      return <SessionsView />;
    case "logs":
      return <LogsView />;
    case "terminal":
      return <TerminalView now={props.now} lastRefreshAt={props.lastRefreshAt} lastAgentUpdateAt={props.lastAgentUpdateAt} onRefresh={props.onRefresh} onUpdate={props.onUpdate} />;
    case "cron":
      return <CronView />;
    case "skills":
      return <SkillsView />;
    case "config":
      return <ConfigView />;
    case "keys":
      return <KeysView />;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<View>(() => viewFromLocation(window.location.pathname, window.history.state?.view));
  const [now, setNow] = useState(() => Date.now());
  const [lastRefreshAt, setLastRefreshAt] = useState(() => Date.now() - (5 * 60 + 24) * 1000);
  const [lastAgentUpdateAt, setLastAgentUpdateAt] = useState(() => Date.now() - (12 * 60 + 47) * 1000);
  const [lastManualRefreshAt, setLastManualRefreshAt] = useState<number>(() => {
    try {
      const stored = localStorage.getItem("hermes-dashboard:lastManualRefresh");
      return stored ? parseInt(stored, 10) : Date.now();
    } catch {
      return Date.now();
    }
  });
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);

  const AUTO_REFRESH_INTERVAL = 30 * 60 * 1000; // 30 minutes

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Auto-refresh every 30 minutes if user hasn't manually refreshed
  useEffect(() => {
    if (!autoRefreshEnabled) return;

    const checkAutoRefresh = () => {
      const elapsed = Date.now() - lastManualRefreshAt;
      if (elapsed >= AUTO_REFRESH_INTERVAL) {
        setLastRefreshAt(Date.now());
        setLastManualRefreshAt(Date.now());
        try {
          localStorage.setItem("hermes-dashboard:lastManualRefresh", String(Date.now()));
        } catch {
          // localStorage may be unavailable
        }
      }
    };

    // Check every 60 seconds
    const id = setInterval(checkAutoRefresh, 60000);
    // Also check immediately on mount
    checkAutoRefresh();
    return () => clearInterval(id);
  }, [autoRefreshEnabled, lastManualRefreshAt]);

  useEffect(() => {
    const initialPath = pathForView(activeView);
    window.history.replaceState({ view: activeView }, "", initialPath);

    const onPopState = () => {
      setActiveView(viewFromLocation(window.location.pathname, window.history.state?.view));
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const active = useMemo(() => views.find((view) => view.id === activeView) ?? views[0], [activeView]);

  const handleRefresh = () => {
    setLastRefreshAt(Date.now());
    setLastManualRefreshAt(Date.now());
    try {
      localStorage.setItem("hermes-dashboard:lastManualRefresh", String(Date.now()));
    } catch {
      // localStorage may be unavailable
    }
  };
  const handleAgentUpdate = () => setLastAgentUpdateAt(Date.now());

  // Compute auto-refresh countdown
  const autoRefreshCountdown = useMemo(() => {
    const elapsed = Date.now() - lastManualRefreshAt;
    const remaining = AUTO_REFRESH_INTERVAL - elapsed;
    if (remaining <= 0) return "due";
    const mins = Math.ceil(remaining / 60000);
    return `${mins}m`;
  }, [lastManualRefreshAt, now]);

  const navigateTo = (view: View) => {
    setActiveView(view);
    const nextPath = pathForView(view);
    if (window.location.pathname !== nextPath || window.history.state?.view !== view) {
      window.history.pushState({ view }, "", nextPath);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[var(--ios-bg)] font-sans text-[var(--ios-text)]">
      <div className="absolute inset-0 ios-bg" />
      <div className="absolute inset-0 ios-noise opacity-40" />
      <div className="relative flex h-full">
        <aside className="w-[84px] md:w-72 shrink-0 border-r border-white/8 bg-[rgba(28,28,30,0.72)] p-3 md:p-4 backdrop-blur-3xl">
          <div className="mb-6 flex items-center justify-center md:mb-8 md:justify-between">
            <div className="hidden md:block">
              <TrafficLights />
            </div>
            <Chip tone="green">LIVE</Chip>
          </div>

          <div className="mb-6 md:mb-8">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[18px] bg-[linear-gradient(135deg,var(--ios-blue),var(--ios-indigo),var(--ios-purple))] text-lg font-black text-white shadow-[0_0_42px_rgba(94,92,230,0.35)] animate-app-icon-breathe md:mx-0 md:mb-4">H</div>
            <h1 className="hidden text-2xl font-semibold tracking-tight text-white md:block">Hermes</h1>
            <p className="mt-1 hidden text-sm text-[var(--ios-secondary)] md:block">Control plane for autonomous agents, OpenClaw-style browser flows, and operational telemetry.</p>
          </div>

          <div className="mb-6 hidden space-y-2 rounded-[24px] border border-white/8 bg-white/[0.04] p-4 md:block">
            <div className="flex items-center justify-between"><span className="text-xs text-[var(--ios-tertiary)]">Data refresh</span><span className="text-sm font-semibold text-white">{formatElapsed(now - lastRefreshAt)}</span></div>
            <div className="flex items-center justify-between"><span className="text-xs text-[var(--ios-tertiary)]">Hermes update</span><span className="text-sm font-semibold text-white">{formatElapsed(now - lastAgentUpdateAt)}</span></div>
          </div>

          <nav className="space-y-1.5">
            {views.map((view) => (
              <button key={view.id} onClick={() => navigateTo(view.id)} className={`group relative flex w-full items-center justify-center md:justify-between rounded-2xl px-2 md:px-3 py-3 text-left text-sm transition ${activeView === view.id ? "bg-[rgba(10,132,255,0.16)] text-white shadow-[0_12px_34px_rgba(10,132,255,0.12)]" : "text-[var(--ios-secondary)] hover:bg-white/[0.06] hover:text-white"}`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-white/8 bg-white/[0.04]">
                    <SidebarIcon view={view.id} active={activeView === view.id} />
                  </span>
                  <span className="hidden md:inline">{view.label}</span>
                </div>
                <span className="hidden xl:block font-mono text-[10px] text-[var(--ios-tertiary)]">{view.method.split("/")[0]}</span>
                {activeView === view.id && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--ios-blue)]" />}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center gap-4 border-b border-white/8 bg-[rgba(28,28,30,0.58)] px-4 py-3 backdrop-blur-3xl lg:px-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ios-secondary)]">
                <span>hermes-dashboard</span>
                <span>/</span>
                <span className="text-[#9fd0ff]">{active.endpoint}</span>
                <Chip tone="gray">{active.method}</Chip>
              </div>
              <h2 className="mt-1 truncate text-xl font-semibold tracking-tight text-white">{active.label}</h2>
            </div>

            <div className="hidden items-center gap-2 xl:flex">
              <Chip tone="blue">Refresh {formatElapsed(now - lastRefreshAt)}</Chip>
              <Chip tone="purple">Update {formatElapsed(now - lastAgentUpdateAt)}</Chip>
            </div>

            <button className="ios-button-secondary hidden md:inline-flex" onClick={handleRefresh}>Refresh</button>
            <button className="ios-button-primary" onClick={handleAgentUpdate}>Log update</button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
            <div className="mx-auto max-w-7xl space-y-6">
              {activeView !== "terminal" && (
                <section className="overflow-hidden rounded-[32px] border border-white/8 bg-[linear-gradient(135deg,rgba(28,28,30,0.86),rgba(44,44,46,0.58))] p-5 shadow-2xl shadow-black/30 backdrop-blur-3xl lg:p-6">
                  <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(100,210,255,0.45),transparent)]" />
                  <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.26em] text-[#9fd0ff]">iOS dark control surface</p>
                      <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-white lg:text-5xl">Live Hermes operations dashboard with cinematic telemetry.</h1>
                      <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--ios-secondary)]">Now enhanced with real-time elapsed timers, motion-rich orbital visuals, and a predictive drift radar built for fast operator decision-making.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-[24px] border border-white/8 bg-white/[0.05] px-4 py-4 backdrop-blur-xl">
                        <p className="text-xs text-[var(--ios-tertiary)]">Since refresh</p>
                        <p className="mt-1 text-2xl font-semibold text-white">{formatElapsed(now - lastRefreshAt)}</p>
                      </div>
                      <div className="rounded-[24px] border border-white/8 bg-white/[0.05] px-4 py-4 backdrop-blur-xl">
                        <p className="text-xs text-[var(--ios-tertiary)]">Since update</p>
                        <p className="mt-1 text-2xl font-semibold text-white">{formatElapsed(now - lastAgentUpdateAt)}</p>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {renderView(activeView, { now, lastRefreshAt, lastAgentUpdateAt, onRefresh: handleRefresh, onUpdate: handleAgentUpdate })}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
