export interface ParticipantDoc {
  id: string;
  name: string;
  order: number;
  assignedToId: string;
  recoveryCode: string; // 6 uppercase chars sin guion (ej. K7M9P2)
  claimed: boolean;
  claimedAt: string | null;
  drawVersion: number;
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
