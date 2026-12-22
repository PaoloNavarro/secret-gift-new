export interface ParticipantDoc {
  id: string;
  name: string;
  order: number;
  assignedToId: string;
  recoveryCode: string; // 6 uppercase chars sin guion (ej. K7M9P2)
  claimed: boolean;
  claimedAt: string | null;
  drawVersion: number;
  ruleVersion?: number;
  updatedAt: string;
}

export interface PublicParticipant {
  id: string;
  name: string;
  order: number;
  claimed: boolean;
  claimedAt: string | null;
}

export interface RevealResult {
  participantId: string;
  participantName: string;
  assignedToName: string;
  recoveryCode: string;
  formattedCode: string;
  claimedAt: string;
  budgetUsd: number;
  alreadyClaimedBefore?: boolean;
}

export interface AdminParticipantAudit {
  id: string;
  name: string;
  order: number;
  claimed: boolean;
  claimedAt: string | null;
  hasValidReceiver: boolean;
  hasValidGiver: boolean;
  notSelf: boolean;
}

export interface BlindAuditSummary {
  isValid: boolean;
  constraintsSatisfied: boolean;
  forbiddenViolationsCount: number;
  totalParticipants: number;
  validReceiversCount: number;
  validGiversCount: number;
  selfAssignedCount: number;
  duplicateReceiversCount: number;
  cycleLengths: number[];
  singleCyclePerfect: boolean;
  claimedCount: number;
  pendingCount: number;
  drawVersion: number;
  ruleVersion: number;
  participants: AdminParticipantAudit[];
}

export const INITIAL_PLAYERS: { id: string; name: string }[] = [
  { id: 'paolo', name: 'Paolo' },
  { id: 'virginia', name: 'Virginia' },
  { id: 'katy', name: 'Katy' },
  { id: 'anderson-vladimir', name: 'Anderson Vladimir' },
  { id: 'lupe', name: 'Lupe' },
  { id: 'pumbix', name: 'Pumbix' },
  { id: 'maira', name: 'Maira' },
  { id: 'anderson-giovani', name: 'Anderson Giovani' },
  { id: 'edwin', name: 'Edwin' },
  { id: 'tia-daysi', name: 'Tía Daysi' },
  { id: 'tia-lucy', name: 'Tía Lucy' },
  { id: 'jenny', name: 'Jenny' },
  { id: 'briana', name: 'Briana' },
  { id: 'angi', name: 'Angi' },
  { id: 'elias', name: 'Elias' },
  { id: 'jorge', name: 'Jorge' },
];

export const CURRENT_RULE_VERSION = 2;

/**
 * Relaciones prohibidas bidireccionales (ni A -> B ni B -> A):
 * Jorge no puede tener relación (ni dar ni recibir) con:
 * Paolo, Virginia, Pumbix, Maira ni Anderson Giovani.
 */
export const FORBIDDEN_PAIRS: [string, string][] = [
  ['jorge', 'paolo'],
  ['jorge', 'virginia'],
  ['jorge', 'pumbix'],
  ['jorge', 'maira'],
  ['jorge', 'anderson-giovani'],
];
