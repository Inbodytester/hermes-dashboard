interface AgentCardProps {
  name: string;
  id: string;
  status: 'online' | 'busy' | 'idle' | 'offline';
  tasksCompleted: number;
  successRate: number;
  lastActive: string;
}

const statusColors = {
  online: { dot: 'bg-[#30d158]', bg: 'bg-[#30d158]/10', text: 'text-[#30d158]' },
  busy: { dot: 'bg-[#ff9f0a]', bg: 'bg-[#ff9f0a]/10', text: 'text-[#ff9f0a]' },
  idle: { dot: 'bg-[#86868b]', bg: 'bg-[#86868b]/10', text: 'text-[#86868b]' },
  offline: { dot: 'bg-[#ff453a]', bg: 'bg-[#ff453a]/10', text: 'text-[#ff453a]' },
};

export default function AgentCard({ name, id, status, tasksCompleted, successRate, lastActive }: AgentCardProps) {
  const sc = statusColors[status];
  
  return (
    <div className="group rounded-2xl bg-white/80 backdrop-blur-[20px] border border-[rgba(0,0,0,0.06)] p-4 transition-all duration-300 hover:shadow-lg hover:shadow-[rgba(0,0,0,0.04)] hover:border-[rgba(0,0,0,0.1)]">
      <div className="flex items-center gap-3">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#5e5ce6]/20 to-[#00d4aa]/20 flex items-center justify-center">
          <svg className="h-5 w-5 text-[#5e5ce6]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="6" width="16" height="12" rx="2" />
            <circle cx="9" cy="11" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="15" cy="11" r="1.5" fill="currentColor" stroke="none" />
            <path d="M9 15c.5.5 1.5 1 3 1s2.5-.5 3-1" />
          </svg>
          <div className={`absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full ${sc.dot} border-2 border-white`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[14px] font-semibold text-[#1d1d1f] truncate">{name}</h3>
            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium ${sc.bg} ${sc.text}`}>
              {status}
            </span>
          </div>
          <p className="text-[12px] text-[#86868b] font-mono mt-0.5">{id}</p>
        </div>
      </div>
      
      <div className="mt-3 flex items-center gap-4 pt-3 border-t border-[rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-1.5">
          <svg className="h-3.5 w-3.5 text-[#86868b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 11 12 14 22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
          <span className="text-[12px] text-[#86868b]">{tasksCompleted} tasks</span>
        </div>
        <div className="flex items-center gap-1.5">
          <svg className="h-3.5 w-3.5 text-[#86868b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
          <span className="text-[12px] text-[#86868b]">{successRate}% rate</span>
        </div>
        <span className="ml-auto text-[11px] text-[#86868b]">{lastActive}</span>
      </div>
    </div>
  );
}
