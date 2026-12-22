import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  EyeOff,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  X,
  AlertTriangle,
} from 'lucide-react';
import type { BlindAuditSummary } from '@/lib/types';
import { ModalPortal } from './ModalPortal';

interface BlindAdminPanelProps {
  adminPinConfigured: boolean;
  initialAuthenticated: boolean;
  onClose: () => void;
  onStateChanged: () => void;
}

export const BlindAdminPanel: React.FC<BlindAdminPanelProps> = ({
  adminPinConfigured,
  initialAuthenticated,
  onClose,
  onStateChanged,
}) => {
  const [authenticated, setAuthenticated] = useState(
    !adminPinConfigured || initialAuthenticated
  );
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [audit, setAudit] = useState<BlindAuditSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmReshuffle, setConfirmReshuffle] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const fetchAudit = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/audit', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo cargar la auditoría.');
        return;
      }
      setAudit(data as BlindAuditSummary);
    } catch {
      setError('Error de conexión cargando auditoría.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authenticated) {
      fetchAudit();
    }
  }, [authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || authLoading) return;
    setAuthLoading(true);
    setPinError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || 'PIN incorrecto');
        setPin('');
        return;
      }
      setAuthenticated(true);
      setPin('');
    } catch {
      setPinError('Error validando PIN.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUnlockClaim = async (participantId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unlock_claim', participantId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo desbloquear.');
        return;
      }
      setAudit(data as BlindAuditSummary);
      onStateChanged();
    } catch {
      setError('Error aplicando acción.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReshuffle = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reshuffle' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo re-sortear.');
        return;
      }
      setAudit(data as BlindAuditSummary);
      setConfirmReshuffle(false);
      onStateChanged();
    } catch {
      setError('Error re-sorteando.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    const msg = [
      '🎄🎁 *¡Ya está listo el Sorteo Navideño de Amigo Secreto!*',
      '😂 Temática: *Regalo de BROMA*',
      '💵 Presupuesto: *$1.00 dólar*',
      '',
      `👉 Entrá aquí desde tu cel: ${url}`,
      '1️⃣ Tocá TU nombre (si te equivocás te bloquea 5 segundos 🎅).',
      '2️⃣ ¡Abrí tu regalo y tomá captura de pantalla!',
      '3️⃣ Guardá tu código secreto por si se te olvida.',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(msg);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // ignore clipboard fallback
    }
  };

  return (
    <ModalPortal onClose={onClose}>
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#1C1917]/12 bg-[#FFFFFF] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#1C1917] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#1C1917]/10 pb-3.5">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#1C1917]">
              <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              Mini Admin Ciego
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#57534E]">
              <EyeOff className="h-3 w-3 text-[#D9383A]" />
              Cero spoilers: acá verificás integridad sin ver parejas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel admin"
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#1C1917]/5 hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!authenticated ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div className="space-y-1 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF7F2] text-[#1C1917] border border-[#1C1917]/10">
                <Lock className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">Ingresá tu PIN de Admin</p>
              <p className="text-xs text-[#57534E]">
                Solo Paolo puede auditar el sorteo o re-sortear.
              </p>
            </div>

            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              className="w-full rounded-xl border border-[#1C1917]/15 bg-[#FAF7F2] px-4 py-3 text-center text-lg font-bold tracking-[0.35em] text-[#1C1917] focus:border-[#D9383A] focus:outline-none"
            />

            {pinError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-center text-xs font-medium text-[#B91C1C]">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading || !pin.trim()}
              className="pressable flex w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] py-3 text-xs font-bold text-white hover:bg-[#292524] disabled:opacity-40"
            >
              {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Entrar al Mini Admin
            </button>
          </form>
        ) : loading && !audit ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verificando sorteo…
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}

            {audit && (
              <>
                {/* Estado matemático ciego */}
                <div
                  className={`rounded-2xl border p-3.5 ${
                    audit.isValid
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-red-200 bg-red-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                        audit.isValid ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {audit.isValid ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      {audit.isValid
                        ? 'Sorteo 100% íntegro y blindado'
                        : !audit.constraintsSatisfied
                          ? 'Reglas nuevas pendientes: tocá Re-sortear'
                          : 'Hay un problema en el sorteo'}
                    </span>
                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#57534E] border border-[#1C1917]/10">
                      Ronda #{audit.drawVersion}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                    <div className="rounded-xl bg-white p-2 border border-[#1C1917]/[0.06]">
                      <p className="text-[10px] text-[#78716C]">Dan regalo</p>
                      <p className="font-extrabold tabular-nums text-[#1C1917]">
                        {audit.validReceiversCount}/{audit.totalParticipants}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-2 border border-[#1C1917]/[0.06]">
                      <p className="text-[10px] text-[#78716C]">Reciben regalo</p>
                      <p className="font-extrabold tabular-nums text-[#1C1917]">
                        {audit.validGiversCount}/{audit.totalParticipants}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-2 border border-[#1C1917]/[0.06]">
                      <p className="text-[10px] text-[#78716C]">Auto-regalos</p>
                      <p className="font-extrabold tabular-nums text-[#15803D]">
                        {audit.selfAssignedCount}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-2 border border-[#1C1917]/[0.06]">
                      <p className="text-[10px] text-[#78716C]">Conflictos</p>
                      <p
                        className={`font-extrabold tabular-nums ${
                          audit.forbiddenViolationsCount === 0
                            ? 'text-[#15803D]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {audit.forbiddenViolationsCount}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl bg-white p-2 border border-[#1C1917]/[0.06] sm:col-span-1">
                      <p className="text-[10px] text-[#78716C]">Abrieron ya</p>
                      <p className="font-extrabold tabular-nums text-[#D97706]">
                        {audit.claimedCount}/{audit.totalParticipants}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-[11px] text-[#57534E]">
                    {audit.singleCyclePerfect
                      ? `Anillo perfecto de ${audit.totalParticipants} personas · Reglas de exclusión verificadas (0 conflictos).`
                      : `Ciclos detectados: ${audit.cycleLengths.join(', ')}.`}
                  </p>
                </div>

                {/* Acciones rápidas: WhatsApp + Re-sortear */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#166534]"
                  >
                    {copiedInvite ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                    {copiedInvite ? '¡Mensaje copiado!' : 'Copiar invitación WhatsApp'}
                  </button>

                  {!confirmReshuffle ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReshuffle(true)}
                      className="pressable inline-flex items-center gap-1.5 rounded-xl border border-[#1C1917]/15 bg-[#FAF7F2] px-3 py-2.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3EFE6]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Re-sortear
                    </button>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-[#B91C1C]">
                        {audit.claimedCount > 0
                          ? `¡Ojo! ${audit.claimedCount} ya abrieron. ¿Seguro re-sortear?`
                          : '¿Generar nuevo sorteo aleatorio?'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmReshuffle(false)}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#57534E]"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleReshuffle}
                          className="rounded-lg bg-[#D9383A] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          {actionBusy ? 'Sorteando…' : 'Sí, re-sortear'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Lista ciega por participante */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                    Estado por participante ({audit.totalParticipants})
                  </p>
                  <div className="divide-y divide-[#1C1917]/[0.08] rounded-2xl border border-[#1C1917]/10 bg-[#FAF7F2]">
                    {audit.participants.map((p) => {
                      const ok = p.hasValidReceiver && p.hasValidGiver && p.notSelf;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#1C1917]">
                              {p.order}. {p.name}
                            </p>
                            <p className="text-[10px] text-[#57534E]">
                              {ok ? 'Da ✓ · Recibe ✓ (secreto)' : 'Revisar asignación'}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {p.claimed ? (
                              <>
                                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                                  Abrió ✓
                                </span>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => handleUnlockClaim(p.id)}
                                  title="Permitir que vuelva a abrir su nombre si perdió su código (no cambia a quién le tocó)"
                                  className="rounded-lg border border-[#1C1917]/12 bg-white p-1 text-[#57534E] hover:text-[#1C1917]"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                </button>
                              </>
                            ) : (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                                Falta
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="flex items-center gap-1 text-[10px] text-[#78716C]">
                    <Copy className="h-3 w-3 shrink-0" />
                    Si alguien perdió su código y no tomó captura, tocá el ícono de flecha circular para dejarle abrir de nuevo (su amigo asignado no cambia y sigue secreto).
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </ModalPortal>
  );
};
