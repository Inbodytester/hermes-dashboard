import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

type TerminalEntryKind = "input" | "success" | "error" | "info" | "path" | "muted";

type TerminalEntry = {
  id: string;
  kind: TerminalEntryKind;
  content: string;
};

type TerminalViewProps = {
  now: number;
  lastRefreshAt: number;
  lastAgentUpdateAt: number;
  onRefresh: () => void;
  onUpdate: () => void;
};

const agents = [
  { name: "hermes-orchestrator", state: "online", load: 72 },
  { name: "openclaw-browser", state: "online", load: 44 },
  { name: "hermes-coder", state: "busy", load: 88 },
  { name: "policy-guard", state: "online", load: 18 },
];

const skills = [
  { name: "web_research", enabled: true, risk: "medium" },
  { name: "code_patch", enabled: true, risk: "high" },
  { name: "browser_control", enabled: false, risk: "high" },
  { name: "shell_readonly", enabled: true, risk: "low" },
  { name: "memory_write", enabled: false, risk: "medium" },
];

const cronJobs = [
  { name: "nightly-evals", schedule: "0 2 * * *", target: "hermes eval run --suite smoke", enabled: true },
  { name: "session-rollup", schedule: "*/15 * * * *", target: "analytics.refresh_cache", enabled: true },
  { name: "key-health-check", schedule: "0 */6 * * *", target: "keys.validate_providers", enabled: false },
];

const configText = `agent:
  name: hermes-primary
  mode: autonomous
  max_concurrent_sessions: 6
  default_model: claude-3.5-sonnet

analytics:
  cache_path: data/analytics_cache.json
  retain_days: 30
  token_costs: true

skills:
  web_research: true
  code_patch: true
  browser_control: false
  shell_readonly: true

security:
  encrypted_keys: true
  require_approval_for_high_risk: true`;

const quickCommands = [
  "hermes status",
  "hermes health",
  "hermes agents",
  "hermes skills",
  "hermes cron list",
  "hermes config get",
  "hermes restart hermes-coder",
  "clear",
];

const terminalPath = "/Users/operator/hermes-dashboard";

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

function makeEntry(kind: TerminalEntryKind, content: string): TerminalEntry {
  return {
    id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    content,
  };
}

function trafficButton(color: string, onClick?: () => void) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="terminal control"
      className={`h-3 w-3 rounded-full ${color} shadow-inner transition-transform hover:scale-110`}
    />
  );
}

export default function TerminalView({ now, lastRefreshAt, lastAgentUpdateAt, onRefresh, onUpdate }: TerminalViewProps) {
  const terminalBodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [fullscreen, setFullscreen] = useState(false);
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [
    makeEntry("success", "Hermes AI Command Terminal ready."),
    makeEntry("info", "Type 'help' to see available commands or use the quick command chips above."),
    makeEntry("path", `cwd: ${terminalPath}`),
  ]);

  const statusMeta = useMemo(
    () => ({
      refreshAge: formatElapsed(now - lastRefreshAt),
      updateAge: formatElapsed(now - lastAgentUpdateAt),
    }),
    [lastRefreshAt, lastAgentUpdateAt, now]
  );

  useEffect(() => {
    const node = terminalBodyRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [entries, fullscreen]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [fullscreen]);

  useEffect(() => {
    if (!fullscreen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  const appendEntries = (...next: TerminalEntry[]) => {
    setEntries((current) => [...current, ...next]);
  };

  const executeCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setHistory((current) => [...current, trimmed]);
    setHistoryIndex(-1);
    setCommand("");

    if (trimmed === "clear") {
      setEntries([]);
      return;
    }

    appendEntries(makeEntry("input", trimmed));

    const parts = trimmed.split(/\s+/);

    if (trimmed === "help") {
      appendEntries(
        makeEntry("info", "Available commands:"),
        makeEntry("muted", "  hermes status"),
        makeEntry("muted", "  hermes health"),
        makeEntry("muted", "  hermes agents"),
        makeEntry("muted", "  hermes skills"),
        makeEntry("muted", "  hermes cron list"),
        makeEntry("muted", "  hermes config get"),
        makeEntry("muted", "  hermes deploy [agent]"),
        makeEntry("muted", "  hermes restart [agent]"),
        makeEntry("muted", "  help"),
        makeEntry("muted", "  clear")
      );
      return;
    }

    if (parts[0] !== "hermes") {
      appendEntries(makeEntry("error", `Command not found: ${trimmed}`), makeEntry("info", "Try 'help' for a list of supported commands."));
      return;
    }

    const subcommand = parts[1];
    const target = parts.slice(2).join(" ");

    switch (subcommand) {
      case "status":
        onRefresh();
        appendEntries(
          makeEntry("success", "Hermes runtime is online."),
          makeEntry("info", "All API routes responsive. Agent heartbeat and telemetry channels nominal."),
          makeEntry("path", "/api/status -> 200 OK"),
          makeEntry("muted", `last refresh age: ${statusMeta.refreshAge}`),
          makeEntry("muted", `last Hermes update age: ${statusMeta.updateAge}`)
        );
        return;
      case "health":
        onRefresh();
        appendEntries(
          makeEntry("success", "Health check passed."),
          makeEntry("muted", "cpu load: 38% • memory pressure: normal • queue depth: 18"),
          makeEntry("muted", "token budget: healthy • drift radar: stable • log tail: active")
        );
        return;
      case "agents":
        appendEntries(
          makeEntry("info", "Registered Hermes agents:"),
          ...agents.map((agent) => makeEntry(agent.state === "busy" ? "info" : "success", `${agent.name.padEnd(20, " ")} ${agent.state.toUpperCase()}  load=${agent.load}%`))
        );
        return;
      case "skills":
        appendEntries(
          makeEntry("info", "Skill registry:"),
          ...skills.map((skill) => makeEntry(skill.enabled ? "success" : "muted", `${skill.name.padEnd(18, " ")} ${skill.enabled ? "ENABLED" : "DISABLED"}  risk=${skill.risk}`))
        );
        return;
      case "cron":
        if (parts[2] !== "list") {
          appendEntries(makeEntry("error", "Usage: hermes cron list"));
          return;
        }
        appendEntries(
          makeEntry("info", "Cron jobs:"),
          ...cronJobs.map((job) => makeEntry(job.enabled ? "success" : "muted", `${job.name.padEnd(18, " ")} ${job.schedule}  ${job.enabled ? "enabled" : "disabled"}  -> ${job.target}`))
        );
        return;
      case "config":
        if (parts[2] !== "get") {
          appendEntries(makeEntry("error", "Usage: hermes config get"));
          return;
        }
        appendEntries(makeEntry("path", "config.yaml"), ...configText.split("\n").map((line) => makeEntry("muted", line)));
        return;
      case "deploy": {
        if (!target) {
          appendEntries(makeEntry("error", "Usage: hermes deploy [agent]"));
          return;
        }
        const exists = agents.some((agent) => agent.name === target);
        if (!exists) {
          appendEntries(makeEntry("error", `Unknown agent: ${target}`), makeEntry("info", "Run 'hermes agents' to see deployable targets."));
          return;
        }
        onUpdate();
        appendEntries(
          makeEntry("success", `Deploy request accepted for ${target}.`),
          makeEntry("path", `/deployments/${target}`),
          makeEntry("muted", "artifact build queued • policy guard approved • rollout stage=canary")
        );
        return;
      }
      case "restart": {
        if (!target) {
          appendEntries(makeEntry("error", "Usage: hermes restart [agent]"));
          return;
        }
        const exists = agents.some((agent) => agent.name === target);
        if (!exists) {
          appendEntries(makeEntry("error", `Unknown agent: ${target}`), makeEntry("info", "Run 'hermes agents' to see restartable targets."));
          return;
        }
        onUpdate();
        appendEntries(
          makeEntry("success", `Restart issued for ${target}.`),
          makeEntry("muted", "draining active jobs • restarting process • verifying heartbeat"),
          makeEntry("path", `/var/hermes/runtime/${target}`)
        );
        return;
      }
      default:
        appendEntries(makeEntry("error", `Unsupported hermes command: ${trimmed}`), makeEntry("info", "Try 'help' to see the supported command set."));
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      executeCommand(command);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!history.length) return;
      const nextIndex = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIndex);
      setCommand(history[nextIndex]);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!history.length) return;
      if (historyIndex < 0) return;
      const nextIndex = historyIndex + 1;
      if (nextIndex >= history.length) {
        setHistoryIndex(-1);
        setCommand("");
        return;
      }
      setHistoryIndex(nextIndex);
      setCommand(history[nextIndex]);
    }
  };

  const wrapperClass = fullscreen
    ? "fixed inset-4 z-50"
    : "relative";

  return (
    <div className={wrapperClass}>
      {fullscreen && <div className="absolute inset-0 -z-10 rounded-[32px] bg-black/70 backdrop-blur-sm" />}
      <div className="relative flex h-[78vh] min-h-[620px] flex-col overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(28,28,30,0.94),rgba(10,10,12,0.98))] shadow-[0_30px_90px_rgba(0,0,0,0.38)]">
        <div className="terminal-scanlines pointer-events-none absolute inset-0 opacity-30" />
        <div className="terminal-glow pointer-events-none absolute inset-x-0 top-0 h-36" />

        <div className="relative flex items-center justify-between border-b border-white/8 bg-white/[0.04] px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            {trafficButton("bg-[#ff5f57]", () => setFullscreen(false))}
            {trafficButton("bg-[#febc2e]", () => setCommand(""))}
            {trafficButton("bg-[#28c840]", () => setFullscreen((current) => !current))}
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white">AI Command Terminal</p>
            <p className="text-[11px] text-[var(--ios-secondary)]">/terminal</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-white/8 bg-white/[0.04] px-3 py-1 text-[11px] text-[var(--ios-secondary)] md:inline-flex">{terminalPath}</span>
            <button className="ios-button-secondary" onClick={() => setFullscreen((current) => !current)}>{fullscreen ? "Exit fullscreen" : "Fullscreen"}</button>
          </div>
        </div>

        <div className="relative z-10 border-b border-white/8 bg-black/10 px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {quickCommands.map((item) => (
              <button key={item} className="rounded-full border border-[rgba(10,132,255,0.18)] bg-[rgba(10,132,255,0.08)] px-3 py-1.5 text-xs font-medium text-[#c7e3ff] transition hover:border-[rgba(10,132,255,0.32)] hover:bg-[rgba(10,132,255,0.14)]" onClick={() => executeCommand(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <div ref={terminalBodyRef} className="terminal-scroll relative z-10 flex-1 overflow-y-auto px-4 py-4 font-mono text-[13px] leading-7">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-[var(--ios-secondary)]">Terminal cleared. Run <span className="text-[var(--ios-orange)]">help</span> to repopulate output.</div>
          ) : (
            entries.map((entry) => {
              const styles: Record<TerminalEntryKind, string> = {
                input: "text-white",
                success: "text-[#b8f5c7]",
                error: "text-[#ffb6b0]",
                info: "text-[var(--ios-secondary)]",
                path: "text-[#9fd0ff]",
                muted: "text-[var(--ios-tertiary)] whitespace-pre-wrap",
              };

              if (entry.kind === "input") {
                return (
                  <div key={entry.id} className="flex flex-wrap items-center gap-2 break-all">
                    <span className="text-[var(--ios-orange)]">❯</span>
                    <span className="text-[#9fd0ff]">{terminalPath}</span>
                    <span className="text-white">{entry.content}</span>
                  </div>
                );
              }

              return <div key={entry.id} className={styles[entry.kind]}>{entry.content}</div>;
            })
          )}
        </div>

        <div className="relative z-10 border-t border-white/8 bg-white/[0.03] px-4 py-3">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--ios-secondary)]">
            <span>refresh age: {formatElapsed(Date.now() - lastRefreshAt)}</span>
            <span>Hermes update age: {formatElapsed(Date.now() - lastAgentUpdateAt)}</span>
            <span>history: {history.length}</span>
            <span>↑↓ navigate</span>
          </div>
          <div className="flex items-center gap-3 rounded-[20px] border border-white/8 bg-black/20 px-4 py-3">
            <span className="text-[var(--ios-orange)]">❯</span>
            <span className="hidden text-[#9fd0ff] sm:inline">{terminalPath}</span>
            <input
              ref={inputRef}
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Run a Hermes command..."
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--ios-tertiary)]"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <button className="ios-button-primary" onClick={() => executeCommand(command)}>Run</button>
          </div>
        </div>
      </div>
    </div>
  );
}
