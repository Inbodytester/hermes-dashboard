const data = [
  { label: 'Mon', value: 45, secondary: 32 },
  { label: 'Tue', value: 52, secondary: 38 },
  { label: 'Wed', value: 48, secondary: 41 },
  { label: 'Thu', value: 70, secondary: 45 },
  { label: 'Fri', value: 65, secondary: 50 },
  { label: 'Sat', value: 58, secondary: 44 },
  { label: 'Sun', value: 72, secondary: 48 },
];

export default function PerformanceChart() {
  const maxValue = Math.max(...data.map((d) => Math.max(d.value, d.secondary)));
  const chartHeight = 140;
  const barWidth = 28;
  const gap = 28;

  return (
    <div className="rounded-2xl bg-white/80 backdrop-blur-[20px] border border-[rgba(0,0,0,0.06)] p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[15px] font-semibold text-[#1d1d1f]">Agent Performance</h2>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-sm bg-[#5e5ce6]" />
            <span className="text-[11px] text-[#86868b]">Tasks</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-sm bg-[#00d4aa]" />
            <span className="text-[11px] text-[#86868b]">Responses</span>
          </div>
        </div>
      </div>

      <div className="relative" style={{ height: chartHeight + 40 }}>
        {/* Y-axis lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
          <div
            key={ratio}
            className="absolute left-0 right-0 border-t border-[rgba(0,0,0,0.04)]"
            style={{ bottom: `${ratio * 100}%` }}
          >
            <span className="absolute -top-3 -left-1 text-[10px] text-[#86868b]">
              {Math.round(maxValue * ratio)}
            </span>
          </div>
        ))}

        {/* Bars */}
        <div className="absolute inset-0 flex items-end justify-around px-4" style={{ bottom: 0 }}>
          {data.map((d, i) => {
            const height1 = (d.value / maxValue) * chartHeight;
            const height2 = (d.secondary / maxValue) * chartHeight;
            return (
              <div key={i} className="flex flex-col items-center" style={{ width: barWidth + gap }}>
                <div className="flex items-end gap-[3px]" style={{ height: chartHeight }}>
                  <div
                    className="w-[10px] rounded-t-md bg-[#5e5ce6] transition-all duration-500 hover:opacity-80"
                    style={{ height: height1 }}
                  />
                  <div
                    className="w-[10px] rounded-t-md bg-[#00d4aa] transition-all duration-500 hover:opacity-80"
                    style={{ height: height2 }}
                  />
                </div>
                <span className="mt-1.5 text-[10px] text-[#86868b] font-medium">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mini stats */}
      <div className="mt-5 pt-4 border-t border-[rgba(0,0,0,0.04)] grid grid-cols-3 gap-4">
        <div>
          <p className="text-[11px] text-[#86868b] font-medium">Avg. Tasks</p>
          <p className="text-[18px] font-semibold text-[#1d1d1f] mt-0.5">58.6</p>
        </div>
        <div>
          <p className="text-[11px] text-[#86868b] font-medium">Avg. Response</p>
          <p className="text-[18px] font-semibold text-[#1d1d1f] mt-0.5">42.3</p>
        </div>
        <div>
          <p className="text-[11px] text-[#86868b] font-medium">Total Change</p>
          <p className="text-[18px] font-semibold text-[#1d1d1f] mt-0.5 text-[#30d158]">+60%</p>
        </div>
      </div>
    </div>
  );
}
