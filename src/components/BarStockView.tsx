import React from "react";
import { cn } from "@/lib/utils";

interface BarItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  trackStock?: boolean;
}

export const BarStockView = ({ barItems, clubSettings }: { barItems: BarItem[], clubSettings: any }) => {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative">
        {/* Top glow line */}
        <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent" />
        
        {/* Glass Glare */}
        <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12 z-20" />
        
        <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
          <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse drop-shadow-[0_0_4px_rgba(245,158,11,0.6)]" />
            BAR STOCK LEVEL // ОСТАТОК БАРА
          </h3>
          <span className="font-mono text-[9px] text-neutral-500">MONITOR_01 // ACTIVE</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-neutral-800 bg-[#121212]">
                <th className="p-4 text-[10px] font-bold text-neutral-500 uppercase tracking-widest">ITEM // ТОВАР</th>
                <th className="p-4 text-[10px] font-bold text-neutral-500 uppercase tracking-widest">PRICE // ЦЕНА</th>
                <th className="p-4 text-[10px] font-bold text-neutral-500 uppercase tracking-widest text-right">STOCK // ОСТАТОК</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/50">
              {barItems.map(item => (
                <tr key={item.id} className="hover:bg-neutral-900/30 transition-colors">
                  <td className="p-4 font-bold text-neutral-200">{item.name}</td>
                  <td className="p-4 text-neutral-400 font-digital">
                    {item.price} <span className="text-[10px] text-neutral-600 font-mono">{clubSettings.currency}</span>
                  </td>
                  <td className="p-4 text-right">
                    {item.trackStock ? (
                      <span className={cn(
                        "inline-block px-2.5 py-0.5 rounded text-xs font-bold font-digital border uppercase tracking-wider",
                        item.quantity <= 5 
                          ? "text-[#ff3333] bg-[#2a1111]/80 border-red-950/40 drop-shadow-[0_0_6px_rgba(255,51,51,0.6)]" 
                          : "text-amber-500 bg-amber-950/20 border-amber-900/30"
                      )}>
                        {item.quantity} PCS
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-neutral-600 font-digital">INFINITE // ∞</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

