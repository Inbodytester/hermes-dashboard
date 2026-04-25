interface Activity {
  action: string;
  agent: string;
  time: string;
  type: 'success' | 'pending' | 'error' | 'info';
}

const activities: Activity[] = [
  { action: 'Data query completed on Solana mainnet', agent: 'Hermes-Oracle', time: '2 min ago', type: 'success' },
  { action: 'Cross-chain bridge verification', agent: 'Hermes-Bridge', time: '5 min ago', type: 'success' },
  { action: 'Price feed update: ETH/USD +2.4%', agent: 'Hermes-Feeds', time: '7 min ago', type: 'info' },
  { action: 'New agent registered: Hermes-Analytics', agent: 'Registry', time: '12 min ago', type: 'info' },
  { action: 'Transaction reverted: insufficient gas', agent: 'Hermes-Executor', time: '18 min ago', type: 'error' },
  { action: 'Data aggregation pending confirmation', agent: 'Hermes-Aggregator', time: '25 min ago', type: 'pending' },
  { action: 'Validator stake updated on Arbitrum', agent: 'Hermes-Staking', time: '32 min ago', type: 'success' },
  { action: 'ZK proof generation completed', agent: 'Hermes-ZK', time: '41 min ago', type: 'success' },
  { action: 'Governance proposal #42 voting active', agent: 'Hermes-DAO', time: '55 min ago', type: 'info' },
];

const typeStyles = {
  success: { dot: 'bg-[#30d158]', bg: 'bg-[#30d158]/10', text: 'text-[#30d158]', icon: 'check' },
  pending: { dot: 'bg-[#ff9f0a]', bg: 'bg-[#ff9f0a]/10', text: 'text-[#ff9f0a]', icon: 'clock' },
  error: { dot: 'bg-[#ff453a]', bg: 'bg-[#ff453a]/10', text: 'text-[#ff453a]', icon: 'x' },
  info: { dot: 'bg-[#007aff]', bg: 'bg-[#007aff]/10', text: 'text-[#007aff]', icon: 'info' },
};

function ActivityIcon({ type }: { type: 'success' | 'pending' | 'error' | 'info' }) {
  const cls = "h-3.5 w-3.5";
  switch (type) {
    case 'success':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>;
    case 'pending':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
    case 'error':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>;
    case 'info':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>;
  }
}

export default function ActivityFeed() {
  return (
    <div className="rounded-2xl bg-white/80 backdrop-blur-[20px] border border-[rgba(0,0,0,0.06)] p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[15px] font-semibold text-[#1d1d1f]">Recent Activity</h2>
        <button className="text-[12px] font-medium text-[#5e5ce6] hover:text-[#4a48c7] transition-colors">View all</button>
      </div>
      <div className="space-y-1">
        {activities.map((activity, i) => {
          const ts = typeStyles[activity.type];
          return (
            <div key={i} className="group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 hover:bg-[rgba(0,0,0,0.02)]">
              <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${ts.bg} ${ts.text}`}>
                <ActivityIcon type={activity.type} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-[#1d1d1f] leading-snug">{activity.action}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] font-medium text-[#5e5ce6]">{activity.agent}</span>
                  <span className="text-[10px] text-[#86868b]">•</span>
                  <span className="text-[11px] text-[#86868b]">{activity.time}</span>
                </div>
              </div>
              <button className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
                <svg className="h-4 w-4 text-[#86868b] hover:text-[#1d1d1f]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="1" />
                  <circle cx="19" cy="12" r="1" />
                  <circle cx="5" cy="12" r="1" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
