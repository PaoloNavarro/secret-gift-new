import React from 'react';

export const SplashScreen: React.FC<{ fadingOut?: boolean }> = ({ fadingOut = false }) => (
  <div
    className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF7F2] px-6 transition-opacity duration-300 ${
      fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
    }`}
  >
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="float-festive relative flex h-20 w-20 items-center justify-center rounded-3xl bg-[#C81E2B] shadow-lg shadow-[#C81E2B]/20">
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <rect x="12" y="28" width="40" height="26" rx="5" fill="#FFFDF9" />
          <rect x="10" y="20" width="44" height="10" rx="4" fill="#FEF2F2" />
          <rect x="28" y="20" width="8" height="34" fill="#F59E0B" />
          <path d="M32 20 C26 11, 18 11, 17 16 C16 20, 24 21, 32 20 Z" fill="#FCD34D" />
          <path d="M32 20 C38 11, 46 11, 47 16 C48 20, 40 21, 32 20 Z" fill="#FCD34D" />
        </svg>
        <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#166534] px-2 py-0.5 text-[10px] font-black text-white ring-2 ring-[#FAF7F2]">
          $1
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-2xl font-extrabold tracking-tight text-[#1C1917]">
          Amigo <span className="text-[#C81E2B]">Secreto</span> 🎄
        </p>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#166534]">
          Edición Navideña · Broma de $1.00
        </p>
      </div>

      <div className="relative h-1.5 w-36 overflow-hidden rounded-full bg-[#1C1917]/10">
        <div className="splash-bar candy-stripe absolute inset-y-0 left-0 w-24 rounded-full" />
      </div>
    </div>
  </div>
);
