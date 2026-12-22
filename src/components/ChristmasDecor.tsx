import React, { useEffect, useRef } from 'react';

/**
 * Nieve navideña ligera en canvas (respetuosa con prefers-reduced-motion y batería móvil).
 */
export const SnowfallCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = window.innerWidth;
    let H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = W < 540 ? 28 : 44;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1.8 + Math.random() * 2.8,
      vy: 0.45 + Math.random() * 0.75,
      vx: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
      kind: Math.random() > 0.8 ? 'gold' : 'snow',
    }));

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;
      ctx.clearRect(0, 0, W, H);

      for (const f of flakes) {
        f.phase += 0.02 * dt;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 0.28) * dt;

        if (f.y > H + 10) {
          f.y = -10;
          f.x = Math.random() * W;
        }
        if (f.x > W + 10) f.x = -10;
        if (f.x < -10) f.x = W + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        if (f.kind === 'gold') {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.24)';
        } else {
          // Blanco con halo suave azul hielo para notarse sobre papel crema #FAF7F2
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.shadowColor = 'rgba(148, 163, 184, 0.38)';
          ctx.shadowBlur = 4;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10"
    />
  );
};

/**
 * Guirnalda de foquitos navideños parpadeantes bajo el header.
 */
export const FairyLightsGarland: React.FC = () => {
  const bulbs = [
    { x: 20, y: 12, color: '#D9383A', cls: 'bulb-a' },
    { x: 56, y: 17, color: '#15803D', cls: 'bulb-b' },
    { x: 92, y: 18, color: '#D97706', cls: 'bulb-c' },
    { x: 128, y: 13, color: '#2563EB', cls: 'bulb-a' },
    { x: 164, y: 16, color: '#D9383A', cls: 'bulb-b' },
    { x: 200, y: 18, color: '#15803D', cls: 'bulb-c' },
    { x: 236, y: 13, color: '#D97706', cls: 'bulb-a' },
    { x: 272, y: 17, color: '#D9383A', cls: 'bulb-b' },
    { x: 308, y: 18, color: '#15803D', cls: 'bulb-c' },
    { x: 344, y: 12, color: '#D97706', cls: 'bulb-a' },
  ];

  return (
    <div className="pointer-events-none w-full overflow-hidden border-b border-[#1C1917]/[0.06] bg-[#FFFDF9]/80">
      <svg
        viewBox="0 0 364 26"
        preserveAspectRatio="none"
        className="mx-auto block h-5 w-full max-w-xl"
        aria-hidden="true"
      >
        <path
          d="M0,4 Q46,18 92,12 T184,12 T276,12 T364,4"
          fill="none"
          stroke="#44403C"
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />
        {bulbs.map((b, i) => (
          <g key={i} style={{ color: b.color }} className={b.cls}>
            <rect x={b.x - 1.8} y={b.y - 4} width="3.6" height="3.2" rx="0.8" fill="#44403C" />
            <ellipse cx={b.x} cy={b.y + 1.5} rx="3.2" ry="4.4" fill="currentColor" />
            <circle cx={b.x - 0.8} cy={b.y + 0.2} r="1" fill="#FFFFFF" fillOpacity="0.65" />
          </g>
        ))}
      </svg>
    </div>
  );
};

/**
 * Adorno SVG de muérdago / pino para las esquinas de la tarjeta de premio.
 */
export const HollySprig: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 40 32" className={`h-7 w-9 ${className}`} aria-hidden="true">
    <path
      d="M20 18 C14 10, 6 10, 4 16 C8 19, 13 21, 20 18 Z"
      fill="#166534"
    />
    <path
      d="M20 18 C26 10, 34 10, 36 16 C32 19, 27 21, 20 18 Z"
      fill="#15803D"
    />
    <circle cx="18" cy="18.5" r="3" fill="#D9383A" />
    <circle cx="23" cy="19.5" r="2.8" fill="#B91C1C" />
    <circle cx="20.5" cy="15.5" r="2.7" fill="#EF4444" />
  </svg>
);

/**
 * Modal de suspenso con caja navideña vibrando y destapándose antes de revelar el nombre.
 */
export const GiftOpeningStage: React.FC<{
  playerName: string;
  phase: 'shaking' | 'popping';
}> = ({ playerName, phase }) => (
  <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#FAF7F2]/94 px-6 text-center backdrop-blur-sm">
    <div className="relative flex flex-col items-center">
      {/* Resplandor dorado detrás de la caja */}
      <div className="pointer-events-none absolute -top-6 h-40 w-40 rounded-full bg-amber-300/25 blur-2xl" />

      <div className={phase === 'shaking' ? 'gift-wiggle' : 'scale-110 transition-transform duration-300'}>
        <svg viewBox="0 0 120 120" className="h-32 w-32 drop-shadow-md" aria-hidden="true">
          {/* Cuerpo de la caja */}
          <rect x="22" y="54" width="76" height="52" rx="10" fill="#C81E2B" />
          <rect x="52" y="54" width="16" height="52" fill="#F59E0B" />

          {/* Tapa + moño que salta al abrir */}
          <g className={phase === 'popping' ? 'lid-pop' : ''}>
            <rect x="16" y="38" width="88" height="20" rx="7" fill="#DC2626" stroke="#991B1B" strokeWidth="1.5" />
            <rect x="52" y="38" width="16" height="20" fill="#FBBF24" />
            <path d="M60 38 C49 20, 32 20, 30 29 C28 37, 45 39, 60 38 Z" fill="#FCD34D" stroke="#D97706" strokeWidth="1.5" />
            <path d="M60 38 C71 20, 88 20, 90 29 C92 37, 75 39, 60 38 Z" fill="#FCD34D" stroke="#D97706" strokeWidth="1.5" />
            <circle cx="60" cy="37" r="5" fill="#F59E0B" />
          </g>
        </svg>
      </div>

      <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.2em] text-[#D9383A]">
        {phase === 'shaking' ? 'Abriendo tu sobre navideño…' : '¡Listo!!!'}
      </p>
      <p className="mt-1 text-lg font-extrabold text-[#1C1917]">
        Preparate, {playerName} 🎄
      </p>
    </div>
  </div>
);
