const navItems = [
  { icon: 'square-grid', label: 'Dashboard', active: true },
  { icon: 'robot', label: 'Agents', count: 12 },
  { icon: 'activity', label: 'Activity' },
  { icon: 'database', label: 'Data Sources', count: 8 },
  { icon: 'settings', label: 'Settings' },
];

function NavIcon({ name, active }: { name: string; active?: boolean }) {
  const className = `h-5 w-5 ${active ? 'text-[#5e5ce6]' : 'text-[#86868b] group-hover:text-[#1d1d1f]'}`;
  
  switch (name) {
    case 'square-grid':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'robot':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="6" width="16" height="12" rx="2" />
          <circle cx="9" cy="11" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="15" cy="11" r="1.5" fill="currentColor" stroke="none" />
          <path d="M9 15c.5.5 1.5 1 3 1s2.5-.5 3-1" />
          <path d="M12 2v4" />
          <path d="M8 18v3" />
          <path d="M16 18v3" />
        </svg>
      );
    case 'activity':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    case 'database':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
          <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
        </svg>
      );
    case 'settings':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
        </svg>
      );
    default:
      return null;
  }
}

export default function Sidebar() {
  return (
    <div className="flex h-full w-60 flex-col border-r border-[rgba(0,0,0,0.06)] bg-[rgba(255,255,255,0.65)] backdrop-blur-[20px]">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 pt-6 pb-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#5e5ce6] to-[#4a48c7] shadow-lg shadow-[#5e5ce6]/20">
          <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2a4 4 0 0 1 4 4c0 2-2 4-4 4s-4-2-4-4a4 4 0 0 1 4-4Z" />
            <path d="M2 22c0-4 4.5-8 10-8s10 4 10 8" />
            <path d="M12 16c-3 0-5.5 1.5-7 3h14c-1.5-1.5-4-3-7-3Z" opacity="0.5" />
          </svg>
        </div>
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">Hermes</h1>
          <p className="text-[11px] font-medium text-[#86868b] tracking-wide">Agent Dashboard</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-0.5">
        {navItems.map((item) => (
          <button
            key={item.label}
            className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200 ${
              item.active
                ? 'bg-[#5e5ce6]/10 text-[#5e5ce6]'
                : 'text-[#86868b] hover:bg-[rgba(0,0,0,0.04)] hover:text-[#1d1d1f]'
            }`}
          >
            <NavIcon name={item.icon} active={item.active} />
            <span>{item.label}</span>
            {item.count && (
              <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-medium ${
                item.active
                  ? 'bg-[#5e5ce6]/15 text-[#5e5ce6]'
                  : 'bg-[rgba(0,0,0,0.05)] text-[#86868b]'
              }`}>
                {item.count}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-[rgba(0,0,0,0.06)] px-3 py-4">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-[#ff9f0a] to-[#ff6b35]">
            <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-white">AG</div>
            <div className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#30d158]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[#1d1d1f]">Agent-0x7a3f...b9e2</p>
            <p className="text-[11px] text-[#30d158] font-medium">Online</p>
          </div>
        </div>
      </div>
    </div>
  );
}
