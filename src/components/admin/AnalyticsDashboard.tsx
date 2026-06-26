import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export const AnalyticsDashboard = ({ data }: { data: any[] }) => (
  <div className="h-64 w-full bg-[#0a0a0a] p-4 rounded-xl border border-neutral-900 shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)] relative overflow-hidden">
    {/* Glass Glare */}
    <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12 z-20" />
    
    <div className="flex items-center justify-between mb-4 relative z-10">
      <h3 className="font-mono text-sm tracking-widest text-amber-500 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#ff3333] animate-pulse drop-shadow-[0_0_4px_rgba(255,51,51,0.7)]" />
        CH1: DAILY REVENUE // ВЫРУЧКА ПО ДНЯМ
      </h3>
      <span className="font-mono text-[10px] text-neutral-600">GRID: AUTO // RATE: 100ms</span>
    </div>

    <div className="h-44 w-full relative z-10 font-mono text-[10px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="#1f1f1f" vertical={false} />
          <XAxis 
            dataKey="name" 
            stroke="#404040" 
            tick={{ fill: '#737373', fontFamily: 'Share Tech Mono' }}
            tickLine={false}
          />
          <YAxis 
            stroke="#404040" 
            tick={{ fill: '#737373', fontFamily: 'Share Tech Mono' }}
            tickLine={false}
          />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: '#121212', 
              borderColor: '#ff3333',
              borderRadius: '6px',
              fontFamily: 'Share Tech Mono',
              color: '#f59e0b',
              boxShadow: '0 0 10px rgba(0,0,0,0.8)'
            }}
            itemStyle={{ color: '#ff3333' }}
            labelStyle={{ color: '#a3a3a3' }}
          />
          <Bar 
            dataKey="amount" 
            fill="#ff3333" 
            radius={[2, 2, 0, 0]}
            style={{ filter: 'drop-shadow(0px 0px 4px rgba(255,51,51,0.6))' }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

