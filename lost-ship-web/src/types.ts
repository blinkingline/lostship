/**
 * This file defines the "Blueprints" (Interfaces) for our game data.
 * In TypeScript, interfaces help us ensure that our data always has the
 * expected structure, which prevents many common bugs.
 */

export type Rank = 'Rookie' | 'Veteran' | 'Ace';
export type PilotStatus = 'Healthy' | 'Injured' | 'KIA';
export type ScoutStatus = 'Healthy' | '50%' | 'Inoperable' | 'Destroyed';
export type SystemStatus = '100%' | '66%' | '33%' | 'INOP.';

export interface Recruit {
  id: string;
  name: string;
  leapsRemaining: number;
}

export interface Pilot {
  id: string;
  name: string;
  kills: number;
  rank: Rank;
  status: PilotStatus;
  leapsInjured: number; // How many leaps remaining until healed
}

export interface Scout {
  id: number; // Position 1-6
  name: string;
  status: ScoutStatus;
  pilotId: string | null; // The ID of the pilot assigned to this scout
  deployed?: boolean;
}

export interface ShipSystem {
  name: string;
  status: SystemStatus;
  upgraded: boolean;
}

export interface EnemyShip {
  id: string;
  type: 'MK I' | 'MK II' | 'MK III';
  hp: number;
  maxHp: number;
  guns: number;
  fuelRounds: number; // Rounds until it runs out of fuel
}

/**
 * The Phase represents where we are in the "Order of Play".
 */
export type GamePhase = 
  | 'LEAP'            // Moment 1: Leap into system
  | 'THREAT'          // Moment 2: Assess threat
  | 'FIGHT'           // Moment 3: Combat rounds
  | 'SEARCH'          // Moment 4: Search wreckage
  | 'SCAN'            // Moment 5: Scan the system
  | 'REPAIR'          // Moment 6: Make repairs
  | 'JOURNEY_END'     // Game Over / Win state
  | 'SETUP';          // Initial game configuration

export interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
  type: 'info' | 'combat' | 'reward' | 'danger';
}

export interface GameState {
  shipName: string;
  fuel: number;
  parts: number;
  leaps: number;
  bScore: number;
  gameOutcome: 'WIN' | 'LOSS' | null;
  gameOverMessage: string;
  gravityWellActive: boolean;
  hull: number;
  maxHull: number;
  hullUpgraded: boolean;
  alienHomeWorld: boolean;
  freeUpgradeAvailable: boolean;
  miningLaserKills: number;
  recruits: Recruit[];
  systems: {
    engines: ShipSystem;
    miningLaser: ShipSystem;
    scoutBay: ShipSystem;
    sickBay: ShipSystem;
    sensors: ShipSystem;
  };
  pilots: Pilot[];
  scouts: Scout[];
  phase: GamePhase;
  currentThreat: EnemyShip[];
  combatRound: number;
  log: LogEntry[];
  lastRolls: number[];
  pendingAction: boolean;
}
