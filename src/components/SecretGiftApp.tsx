import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  Copy,
  Gift,
  Hand,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { PublicParticipant, RevealResult } from '@/lib/types';
import { BlindAdminPanel } from './BlindAdminPanel';
import { ConfettiBurst } from './ConfettiBurst';
import { ModalPortal } from './ModalPortal';
import { SplashScreen } from './SplashScreen';

const LOCAL_SAVED_KEY = 'secret_gift_saved_v1';

interface SavedLocalReveal {
  participantId: string;
  participantName: string;
  recoveryCode: string;
}

function getInitials(name: string): string {
  const clean = name.replace(/^T[íi]a\s+/i, 'Tía ');
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const SecretGiftApp: React.FC = () => {
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<PublicParticipant[]>([]);
  const [claimedCount, setClaimedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(16);
  const [adminPinConfigured, setAdminPinConfigured] = useState(false);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);

  const [search, setSearch] = useState('');
  const [savedLocal, setSavedLocal] = useState<SavedLocalReveal | null>(null);

  // STOP checkpoint modal para nombres aún no abiertos
  const [pendingPlayer, setPendingPlayer] = useState<PublicParticipant | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Bloqueo obligatorio de 5 segundos si alguien marca un nombre que no es el suyo y cancela
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownLeftSec, setCooldownLeftSec] = useState<number>(0);

  // Pantalla dramática de resultado
  const [revealResult, setRevealResult] = useState<RevealResult | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);

  // Modal de recuperación por código
  const [showLookupModal, setShowLookupModal] = useState(false);
  const [lookupPreselectName, setLookupPreselectName] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Mini Admin ciego
  const [showAdmin, setShowAdmin] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    try {
      const raw = localStorage.getItem(LOCAL_SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedLocalReveal;
        if (parsed?.recoveryCode && parsed?.participantName) {
          setSavedLocal(parsed);
        }
      }
    } catch {
      // ignore localStorage issues
    }
    const t1 = setTimeout(() => setSplashFading(true), 520);
    const t2 = setTimeout(() => setSplashVisible(false), 820);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const fetchState = async () => {
    setLoading(true);
    setDbError(null);
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.dbConnected) {
        setDbError(data.error || 'Base de datos no conectada.');
        return;
      }
      setParticipants((data.participants || []) as PublicParticipant[]);
      setClaimedCount(Number(data.claimedCount) || 0);
      setTotalCount(Number(data.totalCount) || 16);
      setAdminPinConfigured(Boolean(data.adminPinConfigured));
      setAdminAuthenticated(Boolean(data.adminAuthenticated));
      if (Number(data.cooldownRemainingMs) > 0) {
        setCooldownUntilMs(Date.now() + Number(data.cooldownRemainingMs));
      }
    } catch {
      setDbError('No pudimos conectar con el sorteo. Revisá tu internet.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  // Tick del contador regresivo de 5 segundos cuando cancelan un nombre equivocado
  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) {
      setCooldownLeftSec(0);
      return;
    }
    const update = () => {
      const diff = cooldownUntilMs - Date.now();
      if (diff <= 0) {
        setCooldownLeftSec(0);
        setCooldownUntilMs(0);
      } else {
        setCooldownLeftSec(Math.ceil(diff / 1000));
      }
    };
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [cooldownUntilMs]);

  const isCoolingDown = cooldownLeftSec > 0;

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter((p) => p.name.toLowerCase().includes(q));
  }, [participants, search]);

  const saveLocalReveal = (res: RevealResult) => {
    const payload: SavedLocalReveal = {
      participantId: res.participantId,
      participantName: res.participantName,
      recoveryCode: res.recoveryCode,
    };
    setSavedLocal(payload);
    try {
      localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  };

  const handleTapPlayer = (player: PublicParticipant) => {
    if (isCoolingDown) return;
    setActionError(null);

    if (player.claimed) {
      // Si ya fue abierto antes, pedir su código secreto para no exponerlo a otros
      setLookupPreselectName(player.name);
      setCodeInput(
        savedLocal && savedLocal.participantId === player.id ? savedLocal.recoveryCode : ''
      );
      setLookupError(null);
      setShowLookupModal(true);
      return;
    }

    // Mostrar STOP de confirmación ("¿Estás seguro que eres X?")
    setPendingPlayer(player);
  };

  const handleWrongPersonCancel = async () => {
    setPendingPlayer(null);
    setActionError(null);
    const localUntil = Date.now() + 5000;
    setCooldownUntilMs(localUntil);
    setCooldownLeftSec(5);
    try {
      const res = await fetch('/api/cooldown', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.cooldownUntilMs) setCooldownUntilMs(Number(data.cooldownUntilMs));
      }
    } catch {
      // local 5s fallback already active
    }
  };

  const handleConfirmReveal = async () => {
    if (!pendingPlayer || revealing) return;
    setRevealing(true);
    setActionError(null);
    try {
      const res = await fetch('/api/reveal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId: pendingPlayer.id }),
      });
      const data = await res.json();
      if (res.status === 429 && data.remainingMs) {
        setPendingPlayer(null);
        setCooldownUntilMs(Date.now() + Number(data.remainingMs));
        return;
      }
      if (res.status === 409) {
        // Ya lo abrió alguien justo antes
        setPendingPlayer(null);
        fetchState();
        setLookupPreselectName(pendingPlayer.name);
        setLookupError(data.error || 'Este nombre ya sacó su amigo secreto.');
        setShowLookupModal(true);
        return;
      }
      if (!res.ok) {
        setActionError(data.error || 'No se pudo revelar.');
        return;
      }

      const result = data as RevealResult;
      saveLocalReveal(result);
      setPendingPlayer(null);
      setRevealResult(result);
      setConfettiKey((k) => k + 1);
      fetchState();
    } catch {
      setActionError('Error de red al abrir tu amigo secreto.');
    } finally {
      setRevealing(false);
    }
  };

  const submitCodeLookup = async (rawCode: string) => {
    if (!rawCode.trim() || lookupLoading) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch('/api/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: rawCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Código inválido.');
        return;
      }
      const result = data as RevealResult;
      saveLocalReveal(result);
      setShowLookupModal(false);
      setRevealResult(result);
      setConfettiKey((k) => k + 1);
    } catch {
      setLookupError('Error consultando tu código.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="sg-canvas min-h-screen w-full text-[#1C1917] pb-12">
      {splashVisible && <SplashScreen fadingOut={splashFading} />}
      <ConfettiBurst burstKey={confettiKey} />

      {/* Header compacto optimizado para móvil */}
      <header className="sticky top-0 z-30 border-b border-[#1C1917]/[0.09] bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D9383A] text-white">
              <Gift className="h-4.5 w-4.5 stroke-[2.3]" />
            </div>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-[#1C1917]">
                Amigo <span className="text-[#D9383A]">Secreto</span>
              </h1>
              <p className="text-[11px] font-semibold text-[#15803D]">
                Regalo de broma · $1.00 USD
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLookupPreselectName(null);
                setCodeInput(savedLocal?.recoveryCode || '');
                setLookupError(null);
                setShowLookupModal(true);
              }}
              className="pressable inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs font-bold text-[#1C1917] hover:border-[#D97706]/50"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#D97706]" />
              <span>Mi código</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdmin(true)}
              aria-label="Mini Admin"
              title="Mini Admin (verificar sorteo sin ver parejas)"
              className="pressable inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl space-y-5 px-4 pt-5">
        {/* PANTALLA DE REVELACIÓN DRAMÁTICA ("¡A TI TE TOCÓ!!!") */}
        {revealResult ? (
          <section className="reveal-enter space-y-4">
            <div className="rounded-3xl border-2 border-[#D9383A]/25 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#D9383A]">
                  <Sparkles className="h-3 w-3" />
                  {revealResult.alreadyClaimedBefore ? 'Recuperado con código' : 'Sorteo revelado'}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-[#15803D]">
                  Presupuesto: $1.00 😂
                </span>
              </div>

              <div className="mt-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C]">
                  {revealResult.participantName}, ¡a ti te tocó!!!
                </p>

                <div className="mt-3 rounded-2xl border-2 border-dashed border-[#D9383A]/40 bg-[#FFFDF9] px-4 py-6">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D9383A]">
                    Tu amigo secreto es:
                  </p>
                  <p className="mt-1.5 text-3xl font-black tracking-tight text-[#1C1917] sm:text-4xl">
                    {revealResult.assignedToName}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-xs font-bold text-[#92400E]">
                    🎭 Regalo de broma · Máximo $1.00 dólar
                  </p>
                </div>
              </div>

              {/* Aviso obligatorio de CAPTURA */}
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#D9383A]/30 bg-[#FEF2F2] p-3.5 text-left">
                <Camera className="mt-0.5 h-5 w-5 shrink-0 text-[#D9383A]" />
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#991B1B]">
                    ¡Tomá captura de pantalla ahorita!
                  </p>
                  <p className="text-xs leading-relaxed text-[#7F1D1D]">
                    Nadie más puede ver este nombre. Guardá también tu código secreto abajo por si cerrás la página o se te olvida.
                  </p>
                </div>
              </div>

              {/* Código de recuperación */}
              <div className="mt-3 rounded-2xl border border-[#1C1917]/12 bg-[#FAF7F2] p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Tu código por si se te olvida
                </p>
                <div className="mt-2 flex items-center justify-center gap-2.5">
                  <code className="rounded-xl border border-[#1C1917]/15 bg-white px-4 py-2 font-mono text-2xl font-black tracking-[0.2em] text-[#1C1917]">
                    {revealResult.formattedCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(revealResult.formattedCode)}
                    className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#292524]"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ¡Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRevealResult(null)}
                className="pressable mt-5 w-full rounded-xl border border-[#1C1917]/15 bg-[#FAF7F2] py-3 text-xs font-bold text-[#1C1917] hover:bg-[#F3EFE6]"
              >
                Volver a la lista de jugadores
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Encabezado editorial móvil + tira de reglas */}
            <section className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D9383A]">
                  ¿Quién eres tú?
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
                  Tocá tu nombre para ver a quién te tocó
                </h2>
                <p className="text-xs leading-relaxed text-[#57534E]">
                  El regalo es <strong className="text-[#1C1917]">de broma</strong> con presupuesto de{' '}
                  <strong className="text-[#15803D]">$1.00 dólar</strong>. No toqués nombres ajenos o te bloquea 5 segundos 😉
                </p>
              </div>

              {/* Tira horizontal limpia de estado del grupo */}
              <div className="grid grid-cols-3 border-y border-[#1C1917]/10 py-2.5 text-center">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#78716C]">
                    Presupuesto
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#15803D]">$1.00 USD</p>
                </div>
                <div className="border-x border-[#1C1917]/10">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#78716C]">
                    Temática
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#D9383A]">De broma</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#78716C]">
                    Ya abrieron
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[#1C1917]">
                    {claimedCount}/{totalCount}
                  </p>
                </div>
              </div>
            </section>

            {/* Atajo en este teléfono si ya sacó su amigo aquí */}
            {savedLocal && (
              <button
                type="button"
                onClick={() => submitCodeLookup(savedLocal.recoveryCode)}
                className="pressable flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 px-4 py-3 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#15803D]">
                    Tu sorteo guardado ({savedLocal.participantName})
                  </p>
                  <p className="text-[11px] text-[#3F6212]">
                    Código {savedLocal.recoveryCode.slice(0, 3)}-{savedLocal.recoveryCode.slice(3)} · Tocar para volver a ver
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-bold text-white">
                  Ver →
                </span>
              </button>
            )}

            {/* BLOQUEO ACTIVO DE 5 SEGUNDOS POR MARCAR NOMBRE EQUIVOCADO */}
            {isCoolingDown && (
              <div
                role="alert"
                className="rounded-2xl border-2 border-[#D9383A] bg-[#FEF2F2] p-4 text-center"
              >
                <div className="flex items-center justify-center gap-2 text-[#B91C1C]">
                  <Clock className="h-5 w-5 animate-pulse" />
                  <p className="text-sm font-extrabold">
                    ¡Espera {cooldownLeftSec} segundo{cooldownLeftSec === 1 ? '' : 's'}!
                  </p>
                </div>
                <p className="mt-1 text-xs text-[#991B1B]">
                  Cancelaste porque no eras esa persona. Esperá a que termine el conteo para intentar con tu nombre real.
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-red-200">
                  <div
                    className="h-full bg-[#D9383A] transition-all duration-200"
                    style={{ width: `${(cooldownLeftSec / 5) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Buscador rápido */}
            {participants.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar tu nombre…"
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-white py-2.5 pl-10 pr-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#D9383A] focus:outline-none"
                />
              </div>
            )}

            {/* LISTA DE JUGADORES */}
            {loading ? (
              <div className="grid grid-cols-2 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-2xl border border-[#1C1917]/8 bg-white/70"
                  />
                ))}
              </div>
            ) : dbError ? (
              <div className="rounded-2xl border border-red-200 bg-white p-6 text-center space-y-3">
                <AlertTriangle className="mx-auto h-7 w-7 text-[#D9383A]" />
                <p className="text-sm font-bold text-[#1C1917]">{dbError}</p>
                <button
                  type="button"
                  onClick={fetchState}
                  className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-bold text-white"
                >
                  Reintentar
                </button>
              </div>
            ) : filteredParticipants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#1C1917]/15 py-10 text-center text-xs text-[#78716C]">
                No encontramos ningún jugador con &ldquo;{search}&rdquo;.
              </div>
            ) : (
              <div
                className={`grid grid-cols-2 gap-2.5 transition-opacity ${
                  isCoolingDown ? 'pointer-events-none opacity-45' : 'opacity-100'
                }`}
              >
                {filteredParticipants.map((player) => {
                  const claimed = player.claimed;
                  return (
                    <button
                      key={player.id}
                      type="button"
                      disabled={isCoolingDown}
                      onClick={() => handleTapPlayer(player)}
                      className={`pressable flex min-h-[76px] flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                        claimed
                          ? 'border-[#1C1917]/10 bg-[#F3EFE6] text-[#57534E]'
                          : 'border-[#1C1917]/12 bg-white text-[#1C1917] hover:border-[#D9383A]/50'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                            claimed
                              ? 'bg-[#E7E2D6] text-[#78716C]'
                              : 'bg-[#FEF2F2] text-[#D9383A]'
                          }`}
                        >
                          {getInitials(player.name)}
                        </span>

                        {claimed ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                            Listo
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#A8A29E]">
                            #{player.order}
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <p className="text-sm font-extrabold leading-tight text-[#1C1917]">
                          {player.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[#78716C]">
                          {claimed ? 'Usar código para ver' : 'Tocar para abrir'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* ================= MODAL STOP ("¿ESTÁS SEGURO QUE ERES ESTA PERSONA?") ================= */}
      {pendingPlayer && (
        <ModalPortal onClose={handleWrongPersonCancel}>
          <div className="w-full max-w-md rounded-t-3xl border border-[#1C1917]/15 bg-white p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] text-center shadow-2xl sm:rounded-3xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#D9383A] ring-2 ring-[#D9383A]/20">
              <Hand className="h-7 w-7 stroke-[2.2]" />
            </div>

            <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#D9383A]">
              ✋ ¡Alto ahí!
            </p>
            <h3 className="mt-1 text-xl font-black tracking-tight text-[#1C1917]">
              ¿Estás seguro(a) que eres <span className="text-[#D9383A]">{pendingPlayer.name}</span>?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
              Una vez lo abras, tu nombre quedará bloqueado con código secreto. Si marcaste por error otro nombre y cancelás, tendrás que esperar{' '}
              <strong className="text-[#1C1917]">5 segundos</strong>.
            </p>

            {actionError && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#B91C1C]">
                {actionError}
              </p>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={revealing}
                onClick={handleConfirmReveal}
                className="pressable flex w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] py-3.5 text-sm font-extrabold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {revealing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                {revealing ? 'Sorteando tu sobre…' : `Sí, soy ${pendingPlayer.name} — Revelar`}
              </button>

              <button
                type="button"
                disabled={revealing}
                onClick={handleWrongPersonCancel}
                className="pressable flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9383A]/30 bg-[#FEF2F2] py-3 text-xs font-bold text-[#B91C1C] hover:bg-red-100"
              >
                No soy yo / Cancelar (esperar 5s)
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ================= MODAL RECUPERAR CON CÓDIGO ================= */}
      {showLookupModal && (
        <ModalPortal onClose={() => setShowLookupModal(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCodeLookup(codeInput);
            }}
            className="w-full max-w-md space-y-4 rounded-t-3xl border border-[#1C1917]/15 bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-base font-extrabold text-[#1C1917]">
                  <KeyRound className="h-4 w-4 text-[#D97706]" />
                  {lookupPreselectName
                    ? `${lookupPreselectName} ya abrió su sorteo`
                    : 'Ver de nuevo a quién me tocó'}
                </h3>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Ingresá tu código de 6 caracteres (el que salió cuando viste tu resultado).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLookupModal(false)}
                className="rounded-lg p-1 text-[#78716C] hover:bg-[#1C1917]/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              autoFocus
              maxLength={8}
              value={codeInput}
              onChange={(e) => {
                setLookupError(null);
                setCodeInput(e.target.value.toUpperCase());
              }}
              placeholder="EJ. K7M-9P2"
              className="w-full rounded-xl border border-[#1C1917]/15 bg-[#FAF7F2] px-4 py-3 text-center font-mono text-xl font-black uppercase tracking-[0.22em] text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#D97706] focus:outline-none"
            />

            {lookupError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-medium text-[#B91C1C]">
                {lookupError}
              </p>
            )}

            <button
              type="submit"
              disabled={lookupLoading || !codeInput.trim()}
              className="pressable flex w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] py-3 text-xs font-extrabold text-white hover:bg-[#B45309] disabled:opacity-45"
            >
              {lookupLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Buscar mi amigo secreto
            </button>
          </form>
        </ModalPortal>
      )}

      {/* ================= MINI ADMIN CIEGO ================= */}
      {showAdmin && (
        <BlindAdminPanel
          adminPinConfigured={adminPinConfigured}
          initialAuthenticated={adminAuthenticated}
          onClose={() => setShowAdmin(false)}
          onStateChanged={fetchState}
        />
      )}
    </div>
  );
};
