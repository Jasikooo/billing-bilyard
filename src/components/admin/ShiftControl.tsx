import { useState } from 'react';
import { useActiveShift } from '../../hooks/useShifts';
import { shiftService } from '../../services/shiftService';
import { toast } from 'sonner';
import { db } from '../../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export const ShiftControl = ({ cashierId }: { cashierId: string }) => {
  const activeShift = useActiveShift();
  const [loading, setLoading] = useState(false);

  const handleToggleShift = async () => {
    setLoading(true);
    try {
      if (activeShift) {
        const q = query(
          collection(db, 'closedSessions'),
          where('timestamp', '>=', activeShift.openedAt.toDate().toISOString())
        );
        const snapshot = await getDocs(q);
        let totalAmount = 0;
        snapshot.forEach(doc => {
          totalAmount += doc.data().totalAmount || 0;
        });

        await shiftService.closeShift(activeShift.id!, totalAmount);
        toast.success(`Смена закрыта. Общая сумма: ${totalAmount}`);
      } else {
        await shiftService.openShift(cashierId);
        toast.success('Смена открыта');
      }
    } catch (error: any) {
      toast.error(error.message || 'Ошибка управления сменой');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-4 bg-[#1a1a1a] p-3 rounded-xl border border-neutral-800/80 shadow-device">
      {/* LED Status Light */}
      <div className="flex flex-col items-center gap-1 min-w-[50px] font-mono text-[9px] text-neutral-500 uppercase">
        <span>СМЕНА</span>
        <div className={`w-3.5 h-3.5 rounded-full border border-neutral-900 transition-all duration-300 ${
          activeShift 
            ? 'bg-emerald-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.8)] shadow-[inset_0_1px_3px_rgba(255,255,255,0.4)]' 
            : 'bg-[#3d1414] border-red-950 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]'
        }`} />
        <span className={activeShift ? 'text-emerald-500 font-bold' : 'text-neutral-600'}>
          {activeShift ? 'ОТКРЫТА' : 'ЗАКРЫТА'}
        </span>
      </div>

      {/* Tactile Push Switch */}
      <button 
        onClick={handleToggleShift} 
        disabled={loading}
        className={`font-mono text-xs font-bold uppercase tracking-wider px-5 py-3 rounded-lg border transition-all duration-150 relative overflow-hidden ${
          activeShift 
            ? 'bg-[#262121] border-red-900/40 text-red-400 hover:text-red-300 shadow-[0_4px_0_#120808,0_5px_10px_rgba(0,0,0,0.6)] active:translate-y-[2px] active:shadow-[0_2px_0_#120808,inset_0_2px_5px_rgba(0,0,0,0.8)]' 
            : 'bg-[#212621] border-green-900/40 text-green-400 hover:text-green-300 shadow-[0_4px_0_#081208,0_5px_10px_rgba(0,0,0,0.6)] active:translate-y-[2px] active:shadow-[0_2px_0_#081208,inset_0_2px_5px_rgba(0,0,0,0.8)]'
        }`}
      >
        <span className="relative z-10">{activeShift ? 'ЗАКРЫТЬ СМЕНУ' : 'ОТКРЫТЬ СМЕНУ'}</span>
        {/* Subtle physical texture glare inside the button */}
        <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12" />
      </button>
    </div>
  );
};

