import React from 'react';
import { Gift } from 'lucide-react';

export const SplashScreen: React.FC<{ fadingOut?: boolean }> = ({ fadingOut = false }) => (
  <div
    className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF7F2] px-6 transition-opacity duration-300 ${
      fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
    }`}
  >
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D9383A] text-white">
        <Gift className="h-8 w-8 stroke-[2.2]" />
      </div>

      <div className="space-y-1">
        <p className="text-2xl font-extrabold tracking-tight text-[#1C1917]">
          Amigo <span className="text-[#D9383A]">Secreto</span>
        </p>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#78716C]">
          Regalo de broma · $1.00 USD
        </p>
      </div>

      <div className="relative h-[2px] w-32 overflow-hidden rounded-full bg-[#1C1917]/10">
        <div className="splash-bar absolute inset-y-0 left-0 w-16 bg-[#D9383A]" />
      </div>
    </div>
  </div>
);
