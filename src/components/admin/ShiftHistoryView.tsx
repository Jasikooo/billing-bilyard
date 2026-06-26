import { useState } from 'react';
import { format } from 'date-fns';
import { Shift } from '../../services/shiftService';

interface ClosedSession {
  id: string;
  tableNumber: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  gameAmount: number;
  barAmount: number;
  barItems: { name: string, price: number, quantity: number }[];
  serviceAmount: number;
  totalAmount: number;
  paymentType: 'CASH' | 'CARD';
  user: string;
  timestamp: string;
}

export const ShiftHistoryView = ({ shifts }: { shifts: Shift[] }) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredShifts = shifts.filter(shift => {
    if (!shift.closedAt) return false;
    const timestamp = shift.closedAt.toDate();
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    return timestamp >= start && timestamp <= end;
  }).sort((a, b) => b.closedAt!.toMillis() - a.closedAt!.toMillis());

  return (
    <div className="space-y-6">
      {/* Date Filters: Styled as an instrument panel block */}
      <div className="grid grid-cols-2 gap-4 bg-[#141414] p-4 rounded-xl border border-neutral-900 shadow-[inset_0_1px_3px_rgba(255,255,255,0.05)]">
        <div className="space-y-1.5">
          <label className="block font-mono text-[10px] tracking-widest text-neutral-500 uppercase">FROM // С</label>
          <input 
            type="date" 
            value={startDate} 
            onChange={e => setStartDate(e.target.value)}
            className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-lg px-3 py-2 font-mono text-xs outline-none transition-colors"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block font-mono text-[10px] tracking-widest text-neutral-500 uppercase">TO // ПО</label>
          <input 
            type="date" 
            value={endDate} 
            onChange={e => setEndDate(e.target.value)}
            className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-lg px-3 py-2 font-mono text-xs outline-none transition-colors"
          />
        </div>
      </div>

      {/* Shifts Log */}
      <div className="space-y-4">
        {filteredShifts.map(shift => (
          <div 
            key={shift.id}
            className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative"
          >
            {/* Blip effect line */}
            <div className="h-1 bg-gradient-to-r from-amber-500/50 via-amber-500/10 to-transparent" />
            
            <div className="p-4 relative z-10">
              <div className="flex justify-between items-start mb-3 border-b border-neutral-800/60 pb-2">
                <div>
                  <h4 className="font-mono text-xs tracking-wider text-amber-400">
                    SHIFT LOG // СМЕНА
                  </h4>
                  <p className="font-mono text-[11px] text-neutral-500 mt-0.5">
                    {format(shift.openedAt.toDate(), 'dd.MM.yyyy HH:mm')} - {format(shift.closedAt!.toDate(), 'dd.MM.yyyy HH:mm')}
                  </p>
                </div>
                <div className="font-digital text-sm font-bold text-[#ff3333] drop-shadow-[0_0_6px_rgba(255,51,51,0.5)] bg-black/40 border border-neutral-900 px-2 py-0.5 rounded">
                  {shift.totalAmount.toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-xs text-neutral-400">
                <div>
                  <span className="text-neutral-600 mr-2">CASHIER // КАССИР:</span>
                  <span className="text-neutral-300 font-bold">{shift.cashierId}</span>
                </div>
                <div className="text-right">
                  <span className="text-neutral-600 mr-2">SYS_ID:</span>
                  <span className="text-neutral-500 font-mono text-[10px]">{shift.id?.substring(0, 6)}...</span>
                </div>
              </div>
            </div>
            
            {/* Subtle physical look */}
            <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12" />
          </div>
        ))}
        
        {filteredShifts.length === 0 && (
          <div className="text-center py-8 bg-[#121212] rounded-xl border border-neutral-900/60 p-6">
            <span className="font-mono text-xs text-neutral-600 uppercase tracking-widest block">NO RECORDED DATA // НЕТ ДАННЫХ</span>
          </div>
        )}
      </div>
    </div>
  );
};

