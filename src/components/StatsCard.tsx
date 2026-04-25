interface StatsCardProps {
  title: string;
  value: string;
  change: string;
  positive: boolean;
  icon: 'activity' | 'database' | 'clock' | 'zap';
  accent: string;
}

function StatIcon({ icon }: { icon: string }) {
  const className = "h-5 w-5";
  switch (icon) {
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
    case 'clock':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case 'zap':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    default:
      return null;
  }
}

export default function StatsCard({ title, value, change, positive, icon, accent }: StatsCardProps) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white/80 backdrop-blur-[20px] border border-[rgba(0,0,0,0.06)] p-5 transition-all duration-300 hover:shadow-lg hover:shadow-[rgba(0,0,0,0.04)] hover:border-[rgba(0,0,0,0.1)]">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-[13px] font-medium text-[#86868b]">{title}</p>
          <p className="text-[28px] font-semibold tracking-tight text-[#1d1d1f]">{value}</p>
          <div className={`flex items-center gap-1 text-[12px] font-medium ${positive ? 'text-[#30d158]' : 'text-[#ff453a]'}`}>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {positive ? (
                <polyline points="18 15 12 9 6 15" />
              ) : (
                <polyline points="6 9 12 15 18 9" />
              )}
            </svg>
            <span>{change}</span>
            <span className="text-[#86868b] ml-0.5">vs last period</span>
          </div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent} transition-all duration-300 group-hover:scale-110`}>
          <StatIcon icon={icon} />
        </div>
      </div>
    </div>
  );
}
