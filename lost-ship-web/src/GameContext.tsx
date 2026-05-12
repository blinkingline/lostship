import React, { createContext, useContext, useReducer, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { GameState, GamePhase, LogEntry, EnemyShip, ScoutStatus, SystemStatus, PilotStatus, Pilot } from './types';

const rollD6 = () => Math.floor(Math.random() * 6) + 1;
const roll2D6 = () => rollD6() + rollD6();

const degradeSystem = (status: SystemStatus): SystemStatus => {
  if (status === '100%') return '66%';
  if (status === '66%') return '33%';
  return 'INOP.';
};

const PILOT_NAMES = [
  'Ayo', 'Bex', 'Cleo', 'Dario', 'Ekua', 'Finn', 'Gus', 'Hana',
  'Ikaika', 'Jin', 'Kira', 'Lev', 'Maya', 'Noa', 'Ora', 'Pax',
  'Quinn', 'Rue', 'Sol', 'Tam', 'Uri', 'Vex', 'Wren', 'Xan', 'Yara', 'Zev',
];

const SCOUT_NAMES = [
  'Raptor', 'Viper', 'Hawk', 'Dart', 'Cobra', 'Ghost',
  'Shadow', 'Wraith', 'Falcon', 'Eagle', 'Nova', 'Blaze',
  'Ember', 'Bolt', 'Gale', 'Void', 'Shard', 'Prism',
  'Arc', 'Dusk', 'Cinder', 'Frost', 'Quasar', 'Omen',
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateRecruitName(taken: string[]): string {
  const available = PILOT_NAMES.filter(n => !taken.includes(n));
  if (available.length > 0) return available[Math.floor(Math.random() * available.length)];
  return `Cadet-${Date.now().toString().slice(-4)}`;
}

function resolveAnomaly(state: GameState, scanRoll1: number, scanRoll2: number, scanTotal: number): GameState {
  const anomalyRoll = roll2D6();
  const logs: LogEntry[] = [];
  const addLog = (msg: string, type: LogEntry['type'] = 'danger') =>
    logs.push({ id: `${Date.now()}-${logs.length}`, timestamp: Date.now(), message: msg, type });

  addLog(`System Scan: Rolled ${scanTotal}. ANOMALY DETECTED! Anomaly roll: ${anomalyRoll}.`);

  const newPilots = state.pilots.map(p => ({ ...p }));
  const newScouts = state.scouts.map(s => ({ ...s }));
  const newSystems = {
    engines:     { ...state.systems.engines },
    miningLaser: { ...state.systems.miningLaser },
    scoutBay:    { ...state.systems.scoutBay },
    sickBay:     { ...state.systems.sickBay },
    sensors:     { ...state.systems.sensors },
  };
  let newHull = state.hull;
  let newParts = state.parts;
  let gravityWellActive = state.gravityWellActive;
  let hullUpgraded = state.hullUpgraded;
  let maxHull = state.maxHull;
  let gameOutcome: GameState['gameOutcome'] = state.gameOutcome;
  let gameOverMessage = state.gameOverMessage;
  let phase: GamePhase = 'REPAIR';
  const newRecruits = state.recruits.map(r => ({ ...r }));

  const alivePilots = newPilots.filter(p => p.status !== 'KIA');
  const deadPilots  = newPilots.filter(p => p.status === 'KIA');
  const pickRandom  = <T,>(arr: T[]): T | null => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

  const sysKey = (roll: number): keyof typeof newSystems | null => {
    if (roll === 8) return 'engines';
    if (roll === 9) return 'miningLaser';
    if (roll === 10) return 'scoutBay';
    if (roll === 11) return 'sickBay';
    if (roll === 12) return 'sensors';
    return null;
  };

  const addRecruit = () => {
    const takenNames = [...newPilots.map(p => p.name), ...newRecruits.map(r => r.name)];
    const name = generateRecruitName(takenNames);
    newRecruits.push({ id: `recruit-${Date.now()}-${newRecruits.length}`, name, leapsRemaining: 2 });
    addLog(`Recruit ${name} begins training. (Ready in 2 leaps)`, 'info');
  };

  switch (anomalyRoll) {
    case 2: {
      const pilot = pickRandom(alivePilots);
      if (!pilot) { addLog('Space Madness — no pilots to affect.', 'info'); break; }
      const rogueScout = newScouts.find(s => s.pilotId === pilot.id && s.status !== 'Destroyed' && s.status !== 'Inoperable');
      addLog(`SPACE MADNESS! ${pilot.name} has gone rogue!`);
      if (rogueScout) {
        const runs = rollD6();
        let hits = 0;
        for (let i = 0; i < runs; i++) { if (rollD6() >= 4) hits++; }
        newHull = Math.max(0, newHull - hits);
        rogueScout.status = 'Destroyed';
        addLog(`${pilot.name} made ${runs} attack run(s) — ${hits} hull damage. Scout destroyed.`);
      } else {
        const orphan = newScouts.find(s => s.pilotId === pilot.id && s.status !== 'Destroyed');
        if (orphan) orphan.pilotId = null;
        addLog(`${pilot.name} found no operable scout.`);
      }
      pilot.status = 'KIA';
      addLog(`${pilot.name} — KIA.`);
      addRecruit();
      break;
    }
    case 3: {
      const roll = rollD6();
      const damage = roll <= 2 ? 1 : roll <= 4 ? 2 : 3;
      newHull = Math.max(0, newHull - damage);
      addLog(`ASTEROID FIELD! Hull takes ${damage} damage. (Rolled ${roll})`);
      break;
    }
    case 4: {
      gravityWellActive = true;
      addLog('GRAVITY WELL! Leaving this system costs 2 extra fuel.', 'info');
      break;
    }
    case 5: {
      const lost = Math.min(3, newParts);
      newParts = Math.max(0, newParts - 3);
      addLog(`AIRLOCK MISHAP! Lost ${lost} parts.`);
      break;
    }
    case 6: {
      const pilot = pickRandom(alivePilots);
      if (!pilot) { addLog('Away Mission — no pilots to affect.', 'info'); break; }
      pilot.status = 'KIA';
      const orphan = newScouts.find(s => s.pilotId === pilot.id && s.status !== 'Destroyed');
      if (orphan) orphan.pilotId = null;
      addLog(`AWAY MISSION: ${pilot.name} did not return.`);
      addRecruit();
      break;
    }
    case 7: {
      const targetRoll = rollD6() + 6;
      addLog(`ION STORM! Targeting roll: ${targetRoll}.`);
      if (targetRoll === 7) {
        newHull = Math.max(0, newHull - 2);
        addLog('Ion Storm struck the HULL — 2 damage.');
      } else {
        const key = sysKey(targetRoll);
        if (key) {
          newSystems[key].status = degradeSystem(degradeSystem(newSystems[key].status));
          addLog(`Ion Storm struck ${newSystems[key].name} — now ${newSystems[key].status}!`);
        }
      }
      break;
    }
    case 8: {
      const pilot = pickRandom(alivePilots);
      if (!pilot) { addLog('Away Mission — no pilots to affect.', 'info'); break; }
      if (pilot.rank === 'Rookie') {
        pilot.rank = 'Veteran';
        addLog(`AWAY MISSION: ${pilot.name} returns decorated — promoted to VETERAN!`, 'reward');
      } else if (pilot.rank === 'Veteran') {
        pilot.rank = 'Ace';
        addLog(`AWAY MISSION: ${pilot.name} returns with honors — promoted to ACE!`, 'reward');
      } else {
        addLog(`AWAY MISSION: ${pilot.name} returns safely. Already an Ace.`, 'reward');
      }
      break;
    }
    case 9: {
      newParts += 3;
      addLog('SHIP GRAVEYARD! Found 3 parts.', 'reward');
      break;
    }
    case 10: {
      const targetRoll = rollD6() + 6;
      addLog(`ALIEN TECHNOLOGY! Targeting roll: ${targetRoll}.`);
      if (targetRoll === 7) {
        hullUpgraded = true;
        maxHull = 7;
        newHull = maxHull;
        addLog('Alien tech reinforced the HULL — upgraded and fully repaired!', 'reward');
      } else {
        const key = sysKey(targetRoll);
        if (key) {
          newSystems[key].status = '100%';
          newSystems[key].upgraded = true;
          addLog(`Alien tech upgraded ${newSystems[key].name} — 100% and enhanced!`, 'reward');
        }
      }
      break;
    }
    case 11: {
      newHull = maxHull;
      addLog('A HEALING FIELD! Hull fully repaired.', 'reward');
      break;
    }
    case 12: {
      const pilot = pickRandom(deadPilots);
      if (!pilot) { addLog('Back from the Dead — no pilots have been lost. A lucky omen.', 'reward'); break; }
      pilot.status = 'Healthy';
      pilot.leapsInjured = 0;
      addLog(`BACK FROM THE DEAD! ${pilot.name} found alive and well!`, 'reward');
      const lostScout = newScouts.find(s => s.pilotId === pilot.id && s.status === 'Destroyed');
      if (lostScout) {
        lostScout.status = 'Healthy';
        addLog(`${pilot.name}'s scout has also been recovered!`, 'reward');
      }
      break;
    }
    default:
      addLog(`Anomaly ${anomalyRoll}: Strange interference — no lasting effect.`, 'info');
  }

  if (newHull <= 0) {
    gameOutcome = 'LOSS';
    gameOverMessage = 'Hull integrity reached zero during an anomaly.';
    phase = 'JOURNEY_END';
    addLog('MISSION FAILED: Hull destroyed.', 'danger');
  }

  return {
    ...state,
    hull: Math.max(0, newHull),
    maxHull,
    hullUpgraded,
    parts: newParts,
    pilots: newPilots,
    scouts: newScouts,
    systems: newSystems,
    gravityWellActive,
    lastRolls: [scanRoll1, scanRoll2],
    phase,
    pendingAction: true,
    gameOutcome,
    gameOverMessage,
    recruits: newRecruits,
    log: [...state.log, ...logs],
  };
}

function createInitialState(): GameState {
  const pilotNames = shuffle(PILOT_NAMES).slice(0, 6);
  const scoutNames = shuffle(SCOUT_NAMES).slice(0, 6);
  return {
    shipName: 'USS Empathy',
    fuel: 6,
    parts: 6,
    leaps: 0,
    bScore: 0,
    gameOutcome: null,
    gameOverMessage: '',
    gravityWellActive: false,
    hull: 6,
    maxHull: 6,
    hullUpgraded: false,
    alienHomeWorld: false,
    freeUpgradeAvailable: false,
    miningLaserKills: 0,
    recruits: [],
    systems: {
      engines:     { name: 'Engines',      status: '100%', upgraded: false },
      miningLaser: { name: 'Mining Laser', status: '100%', upgraded: false },
      scoutBay:    { name: 'Scout Bay',    status: '100%', upgraded: false },
      sickBay:     { name: 'Sick Bay',     status: '100%', upgraded: false },
      sensors:     { name: 'Sensors',      status: '100%', upgraded: false },
    },
    pilots: pilotNames.map((name, i) => ({
      id: `p${i + 1}`,
      name,
      kills: 0,
      rank: 'Rookie' as const,
      status: 'Healthy' as const,
      leapsInjured: 0,
    })),
    scouts: scoutNames.map((name, i) => ({
      id: i + 1,
      name,
      status: 'Healthy' as ScoutStatus,
      pilotId: `p${i + 1}`,
    })),
    phase: 'SETUP',
    currentThreat: [],
    combatRound: 0,
    log: [{ id: 'start', timestamp: Date.now(), message: 'Initializing Gaussian Leap Drive...', type: 'info' }],
    lastRolls: [],
    pendingAction: true,
  };
}

type Action =
  | { type: 'START_GAME'; payload: { shipName: string; fuel: number; parts: number } }
  | { type: 'NEXT_PHASE' }
  | { type: 'ADD_LOG'; payload: string; logType?: LogEntry['type'] }
  | { type: 'PERFORM_LEAP' }
  | { type: 'ASSESS_THREAT' }
  | { type: 'DEPLOY_SCOUTS' }
  | { type: 'PERFORM_COMBAT_ROUND' }
  | { type: 'SEARCH_WRECKAGE' }
  | { type: 'PERFORM_SCAN' }
  | { type: 'PERFORM_REPAIR' }
  | { type: 'REPAIR_SCOUT'; payload: { scoutId: number } }
  | { type: 'BUILD_SCOUT'; payload: { scoutId: number } }
  | { type: 'SALVAGE_SCOUT'; payload: { scoutId: number } }
  | { type: 'REPAIR_SYSTEM'; payload: { systemKey: string } }
  | { type: 'UPGRADE_SYSTEM'; payload: { systemKey: string } }
  | { type: 'FREE_UPGRADE_SYSTEM'; payload: { systemKey: string } }
  | { type: 'UPGRADE_HULL' }
  | { type: 'ASSIGN_PILOT'; payload: { scoutId: number; pilotId: string } }
  | { type: 'RESET_GAME' };

function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START_GAME':
      return {
        ...state,
        shipName: action.payload.shipName,
        fuel: action.payload.fuel,
        parts: action.payload.parts,
        phase: 'LEAP',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Mission Start: ${action.payload.shipName} is underway.`,
          type: 'info'
        }]
      };

    case 'PERFORM_LEAP': {
      // #7: Engines INOP = cannot leap
      if (state.systems.engines.status === 'INOP.') {
        return {
          ...state,
          phase: 'JOURNEY_END',
          gameOutcome: 'LOSS',
          gameOverMessage: 'Engines are inoperable. The ship cannot leap.',
          log: [...state.log, {
            id: Date.now().toString(), timestamp: Date.now(),
            message: 'MISSION FAILED: Engines are inoperable.',
            type: 'danger'
          }]
        };
      }

      // Leap costs 1 fuel flat; gravity well costs 2 extra
      const gravityExtra = state.gravityWellActive ? 2 : 0;
      const fuelCost = 1 + gravityExtra;

      if (state.fuel < fuelCost) {
        return {
          ...state,
          phase: 'JOURNEY_END',
          gameOutcome: 'LOSS',
          gameOverMessage: 'No fuel remains for another leap. The ship drifts cold and silent.',
          log: [...state.log, {
            id: Date.now().toString(), timestamp: Date.now(),
            message: 'MISSION FAILED: Fuel exhausted. The ship cannot leap.',
            type: 'danger'
          }]
        };
      }

      const leapNum = state.leaps + 1;
      const gravityNote = gravityExtra > 0 ? ` (+${gravityExtra} Gravity Well)` : '';

      const leapLogs: LogEntry[] = [{
        id: Date.now().toString(),
        timestamp: Date.now(),
        message: `Leap ${leapNum}: Consumed ${fuelCost} fuel.${gravityNote}`,
        type: 'info'
      }];

      // #10: Free upgrade every 5th leap
      const earnedFreeUpgrade = leapNum % 5 === 0;
      if (earnedFreeUpgrade) {
        leapLogs.push({
          id: `${Date.now()}-free`,
          timestamp: Date.now(),
          message: `Leap ${leapNum} milestone — free system upgrade earned!`,
          type: 'reward'
        });
      }

      // #5: Sick Bay healing — decrement leapsInjured for all injured pilots
      const healedPilots = state.pilots.map(p => {
        if (p.status === 'Injured') {
          const remaining = p.leapsInjured - 1;
          if (remaining <= 0) {
            leapLogs.push({
              id: `${Date.now()}-heal-${p.id}`,
              timestamp: Date.now(),
              message: `${p.name} has recovered and returned to duty.`,
              type: 'info'
            });
            return { ...p, status: 'Healthy' as PilotStatus, leapsInjured: 0 };
          }
          return { ...p, leapsInjured: remaining };
        }
        return { ...p };
      });

      // #12: Recruit graduation
      const graduating = state.recruits.filter(r => r.leapsRemaining <= 1);
      const remainingRecruits = state.recruits
        .filter(r => r.leapsRemaining > 1)
        .map(r => ({ ...r, leapsRemaining: r.leapsRemaining - 1 }));

      const newPilots = [...healedPilots];
      const newScouts = state.scouts.map(s => ({ ...s }));

      graduating.forEach(recruit => {
        const newPilot: Pilot = {
          id: `pilot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: recruit.name,
          kills: 0,
          rank: 'Rookie',
          status: 'Healthy',
          leapsInjured: 0,
        };
        newPilots.push(newPilot);
        // Assign to a scout that has no active pilot
        const orphan = newScouts.find(s =>
          s.status !== 'Destroyed' &&
          (!s.pilotId || newPilots.find(p => p.id === s.pilotId)?.status === 'KIA')
        );
        if (orphan) orphan.pilotId = newPilot.id;
        leapLogs.push({
          id: `${Date.now()}-grad-${newPilot.id}`,
          timestamp: Date.now(),
          message: `${recruit.name} completes training and joins the flight roster!`,
          type: 'reward'
        });
      });

      return {
        ...state,
        leaps: leapNum,
        fuel: state.fuel - fuelCost,
        gravityWellActive: false,
        lastRolls: [],
        phase: 'THREAT',
        pendingAction: true,
        freeUpgradeAvailable: state.freeUpgradeAvailable || earnedFreeUpgrade,
        pilots: newPilots,
        scouts: newScouts,
        recruits: remainingRecruits,
        log: [...state.log, ...leapLogs],
      };
    }

    case 'ASSESS_THREAT': {
      const roll1 = rollD6();
      const roll2 = rollD6();
      // Apply leap modifier to threat roll
      let threatMod = 0;
      if (state.leaps === 1) threatMod = -3;
      else if (state.leaps === 2) threatMod = -2;
      else if (state.leaps === 3) threatMod = -1;
      else if (state.leaps >= 8) threatMod = state.leaps - 7;
      const total = roll1 + roll2 + threatMod;
      const modNote = threatMod !== 0 ? ` (${threatMod >= 0 ? '+' : ''}${threatMod})` : '';
      let message = "";
      let enemies: EnemyShip[] = [];
      let alienHomeWorld = false;

      const createEnemy = (type: 'MK I' | 'MK II' | 'MK III', index: number): EnemyShip => {
        const id = `${type}-${Date.now()}-${index}`;
        if (type === 'MK I') return { id, type, hp: 2, maxHp: 2, guns: 1, fuelRounds: 3 };
        if (type === 'MK II') return { id, type, hp: 5, maxHp: 5, guns: 2, fuelRounds: 4 };
        return { id, type, hp: 8, maxHp: 8, guns: 4, fuelRounds: 5 };
      };

      if (total <= 3) {
        message = "No threat detected. Area clear.";
      } else if (total === 4) {
        message = "Threat: 4 MK I Fighters";
        enemies = Array.from({ length: 4 }, (_, i) => createEnemy('MK I', i));
      } else if (total === 5) {
        message = "Threat: 5 MK I Fighters";
        enemies = Array.from({ length: 5 }, (_, i) => createEnemy('MK I', i));
      } else if (total === 6) {
        message = "Threat: 6 MK I Fighters";
        enemies = Array.from({ length: 6 }, (_, i) => createEnemy('MK I', i));
      } else if (total === 7) {
        message = "Threat: 1 MK II Cruiser";
        enemies = [createEnemy('MK II', 0)];
      } else if (total === 8) {
        message = "Threat: 1 MK II Cruiser + 2 MK I Fighters";
        enemies = [createEnemy('MK II', 0), createEnemy('MK I', 1), createEnemy('MK I', 2)];
      } else if (total === 9) {
        message = "Threat: 1 MK II Cruiser + 3 MK I Fighters";
        enemies = [createEnemy('MK II', 0), createEnemy('MK I', 1), createEnemy('MK I', 2), createEnemy('MK I', 3)];
      } else if (total === 10) {
        message = "Threat: 2 MK II Cruisers";
        enemies = [createEnemy('MK II', 0), createEnemy('MK II', 1)];
      } else if (total === 11) {
        message = "Threat: 2 MK II Cruisers + 2 MK I Fighters";
        enemies = [createEnemy('MK II', 0), createEnemy('MK II', 1), createEnemy('MK I', 2), createEnemy('MK I', 3)];
      } else if (total === 12) {
        message = "Threat: 1 MK III Battleship";
        enemies = [createEnemy('MK III', 0)];
      } else if (total === 13) {
        message = "Threat: 1 MK III Battleship + 3 MK I Fighters";
        enemies = [createEnemy('MK III', 0), createEnemy('MK I', 1), createEnemy('MK I', 2), createEnemy('MK I', 3)];
      } else if (total === 14) {
        message = "Threat: 1 MK III Battleship + 1 MK II Cruiser";
        enemies = [createEnemy('MK III', 0), createEnemy('MK II', 1)];
      } else {
        // #8: Alien Home World
        message = "ALIEN HOME WORLD! Destroy them to claim victory!";
        enemies = [
          createEnemy('MK III', 0), createEnemy('MK III', 1),
          createEnemy('MK II', 2), createEnemy('MK II', 3),
          createEnemy('MK I', 4), createEnemy('MK I', 5),
        ];
        alienHomeWorld = true;
      }

      return {
        ...state,
        lastRolls: [roll1, roll2],
        currentThreat: enemies,
        combatRound: 0,
        alienHomeWorld,
        phase: enemies.length > 0 ? 'FIGHT' : 'SCAN',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Assessing Threat: Rolled ${roll1}+${roll2}${modNote}=${total}. ${message}`,
          type: enemies.length > 0 ? 'combat' : 'reward'
        }]
      };
    }

    case 'DEPLOY_SCOUTS': {
      let launchLimit = 4;
      if (state.systems.scoutBay.upgraded) launchLimit = 5;
      else if (state.systems.scoutBay.status === '66%') launchLimit = 3;
      else if (state.systems.scoutBay.status === '33%') launchLimit = 2;
      else if (state.systems.scoutBay.status === 'INOP.') launchLimit = 1;

      let deployedCount = 0;
      const newScouts = state.scouts.map(s => {
        if (s.pilotId && s.status !== 'Inoperable' && s.status !== 'Destroyed' && deployedCount < launchLimit) {
          const pilot = state.pilots.find(p => p.id === s.pilotId);
          if (pilot && pilot.status !== 'KIA') {
            deployedCount++;
            return { ...s, deployed: true };
          }
        }
        return { ...s, deployed: false };
      });

      return {
        ...state,
        scouts: newScouts,
        combatRound: 1,
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Combat Round 1: Deployed ${deployedCount} scouts.`,
          type: 'combat'
        }]
      };
    }

    case 'PERFORM_COMBAT_ROUND': {
      const logs: LogEntry[] = [];
      const newEnemies = state.currentThreat.map(e => ({ ...e }));
      const newScouts = state.scouts.map(s => ({ ...s }));
      const newPilots = state.pilots.map(p => ({ ...p }));
      const newSystems = {
        engines:     { ...state.systems.engines },
        miningLaser: { ...state.systems.miningLaser },
        scoutBay:    { ...state.systems.scoutBay },
        sickBay:     { ...state.systems.sickBay },
        sensors:     { ...state.systems.sensors },
      };
      let newHull = state.hull;
      let newMiningLaserKills = state.miningLaserKills;
      const newRecruits = state.recruits.map(r => ({ ...r }));
      const allTakenNames = [...newPilots.map(p => p.name), ...newRecruits.map(r => r.name)];

      const addLog = (msg: string, type: LogEntry['type'] = 'combat') =>
        logs.push({ id: `${Date.now()}-${logs.length}`, timestamp: Date.now(), message: msg, type });

      const killPilot = (pilot: typeof newPilots[0]) => {
        pilot.status = 'KIA';
        const orphan = newScouts.find(s => s.pilotId === pilot.id && s.status !== 'Destroyed');
        if (orphan) orphan.pilotId = null;
        const name = generateRecruitName(allTakenNames);
        allTakenNames.push(name);
        newRecruits.push({ id: `recruit-${Date.now()}-${newRecruits.length}`, name, leapsRemaining: 2 });
        addLog(`Recruit ${name} begins training. (Ready in 2 leaps)`, 'info');
      };

      // --- SCOUT ATTACKS ---
      newScouts.filter(s => s.deployed).forEach(scout => {
        const pilot = newPilots.find(p => p.id === scout.pilotId);
        if (!pilot || pilot.status === 'KIA') return;

        let roll = rollD6();
        if (pilot.rank === 'Veteran') roll += 1;
        if (pilot.rank === 'Ace') roll += 2;
        if (scout.status === '50%') roll -= 1;

        const target = newEnemies.find(e => e.hp > 0);
        if (!target) return;

        if (roll >= 5) {
          let damage = roll >= 6 ? 2 : 1;
          if (pilot.status === 'Injured') damage = 1;
          target.hp -= damage;
          addLog(`${scout.name} hit ${target.type} for ${damage} damage.`);
          if (target.hp <= 0) {
            addLog(`${scout.name} destroyed ${target.type}!`, 'reward');
            pilot.kills += 1;
            if (pilot.kills >= 6 && pilot.rank === 'Veteran') {
              pilot.rank = 'Ace';
              addLog(`${pilot.name} promoted to ACE!`, 'reward');
            } else if (pilot.kills >= 3 && pilot.rank === 'Rookie') {
              pilot.rank = 'Veteran';
              addLog(`${pilot.name} promoted to VETERAN!`, 'reward');
            }
          }
        } else {
          addLog(`${scout.name} missed.`);
        }
      });

      // #1: Mining Laser fires from round 2 onward
      if (state.combatRound >= 2 && newSystems.miningLaser.status !== 'INOP.') {
        let laserRoll = rollD6();
        if (newSystems.miningLaser.upgraded) laserRoll += 1;
        else if (newSystems.miningLaser.status === '66%') laserRoll -= 1;
        else if (newSystems.miningLaser.status === '33%') laserRoll -= 2;

        const laserTarget = newEnemies.find(e => e.hp > 0);
        if (!laserTarget) {
          addLog(`Mining Laser fired — no targets remaining.`, 'info');
        } else if (laserRoll <= 3) {
          addLog(`Mining Laser fired — missed. (Rolled ${laserRoll})`);
        } else {
          const laserDmg = laserRoll <= 5 ? 1 : laserRoll === 6 ? 2 : 3;
          laserTarget.hp -= laserDmg;
          addLog(`Mining Laser hit ${laserTarget.type} for ${laserDmg} damage. (Rolled ${laserRoll})`);
          if (laserTarget.hp <= 0) {
            newMiningLaserKills += 1;
            addLog(`Mining Laser destroyed ${laserTarget.type}! (${newMiningLaserKills}/5 kills)`, 'reward');
            // #13: Auto-upgrade at 5 kills
            if (newMiningLaserKills >= 5 && !newSystems.miningLaser.upgraded) {
              newSystems.miningLaser.upgraded = true;
              if (newSystems.miningLaser.status !== '100%') newSystems.miningLaser.status = '100%';
              addLog('Mining Laser auto-upgraded after 5 kills!', 'reward');
            }
          }
        }
      }

      // #2: Fuel-exhausted enemies are destroyed (no kill credit)
      const survivingEnemies = newEnemies.filter(e => e.hp > 0);
      survivingEnemies.forEach(enemy => {
        if (state.combatRound > enemy.fuelRounds) {
          addLog(`${enemy.type} runs out of fuel and breaks off.`, 'info');
          enemy.hp = 0;
        }
      });

      // Enemies that still have fuel and HP attack
      const activeEnemies = newEnemies.filter(e => e.hp > 0);

      const isRound1 = state.combatRound === 1;
      let enginesModifier = 0;
      if (newSystems.engines.upgraded)              enginesModifier = -1;
      else if (newSystems.engines.status === '66%') enginesModifier =  1;
      else if (newSystems.engines.status === '33%') enginesModifier =  2;
      else if (newSystems.engines.status === 'INOP.') enginesModifier = 3;

      const deployedScouts = newScouts.filter(s => s.deployed);

      activeEnemies.forEach(enemy => {
        for (let gun = 0; gun < enemy.guns; gun++) {
          if (rollD6() < 4) continue;

          const targetRoll = isRound1
            ? rollD6()
            : Math.max(1, roll2D6() + enginesModifier);

          if (targetRoll <= 1) {
            addLog(`${enemy.type} fired — superficial.`);
          } else if (targetRoll <= 6) {
            const scoutIndex = 6 - targetRoll;
            const hitScoutRef = deployedScouts[scoutIndex];
            if (!hitScoutRef) { addLog(`${enemy.type} targeted empty position.`); continue; }
            const scout = newScouts.find(s => s.id === hitScoutRef.id)!;
            if (!scout.deployed) { addLog(`${enemy.type} targeted empty position.`); continue; }
            const pilot = scout.pilotId ? newPilots.find(p => p.id === scout.pilotId) ?? null : null;
            const dmg = rollD6();

            if (dmg === 1) {
              addLog(`${enemy.type} — superficial hit on ${scout.name}.`);
            } else if (dmg === 2) {
              // #4: Injured pilot hit again → KIA
              if (!pilot) {
                addLog(`${enemy.type} hit ${scout.name} — no pilot aboard.`);
              } else if (pilot.status === 'Injured') {
                scout.deployed = false;
                killPilot(pilot);
                addLog(`${enemy.type} — ${pilot.name} was already injured, now KIA!`, 'danger');
              } else if (newSystems.sickBay.status === 'INOP.') {
                scout.deployed = false;
                killPilot(pilot);
                addLog(`${enemy.type} wounded ${pilot.name} — Sick Bay INOP., pilot KIA!`, 'danger');
              } else if (newSystems.sickBay.upgraded) {
                addLog(`${enemy.type} wounded ${pilot.name} — Sick Bay heals immediately.`, 'info');
              } else {
                pilot.status = 'Injured';
                pilot.leapsInjured = newSystems.sickBay.status === '100%' ? 1
                  : newSystems.sickBay.status === '66%' ? 2 : 3;
                addLog(`${enemy.type} wounded ${pilot.name}! Injured for ${pilot.leapsInjured} leap(s).`, 'danger');
              }
            } else if (dmg === 3) {
              scout.deployed = false;
              if (pilot) killPilot(pilot);
              addLog(`${enemy.type} — ${pilot?.name ?? 'pilot'} KIA!`, 'danger');
            } else if (dmg === 4) {
              // #3: 50% scout hit again → Inoperable
              if (scout.status === '50%') {
                scout.status = 'Inoperable';
                scout.deployed = false;
                addLog(`${enemy.type} — ${scout.name} was at 50%, now INOPERABLE!`, 'danger');
              } else {
                scout.status = '50%';
                addLog(`${enemy.type} damaged ${scout.name} — operating at 50%.`, 'danger');
              }
            } else if (dmg === 5) {
              scout.status = 'Inoperable';
              scout.deployed = false;
              addLog(`${enemy.type} — ${scout.name} INOPERABLE! Returning to bay.`, 'danger');
            } else {
              scout.status = 'Destroyed';
              scout.deployed = false;
              if (pilot) killPilot(pilot);
              addLog(`${enemy.type} DESTROYED ${scout.name}! ${pilot?.name ?? 'Pilot'} KIA!`, 'danger');
            }
          } else if (targetRoll === 7 || targetRoll >= 13) {
            newHull--;
            addLog(`${enemy.type} hit the HULL!`, 'danger');
          } else if (targetRoll === 8) {
            newSystems.engines.status = degradeSystem(newSystems.engines.status);
            addLog(`${enemy.type} hit ENGINES — now ${newSystems.engines.status}!`, 'danger');
          } else if (targetRoll === 9) {
            newSystems.miningLaser.status = degradeSystem(newSystems.miningLaser.status);
            addLog(`${enemy.type} hit MINING LASER — now ${newSystems.miningLaser.status}!`, 'danger');
          } else if (targetRoll === 10) {
            newSystems.scoutBay.status = degradeSystem(newSystems.scoutBay.status);
            addLog(`${enemy.type} hit SCOUT BAY — now ${newSystems.scoutBay.status}!`, 'danger');
          } else if (targetRoll === 11) {
            newSystems.sickBay.status = degradeSystem(newSystems.sickBay.status);
            addLog(`${enemy.type} hit SICK BAY — now ${newSystems.sickBay.status}!`, 'danger');
          } else if (targetRoll === 12) {
            newSystems.sensors.status = degradeSystem(newSystems.sensors.status);
            addLog(`${enemy.type} hit SENSORS — now ${newSystems.sensors.status}!`, 'danger');
          }
        }
      });

      const stillAlive = newEnemies.filter(e => e.hp > 0);
      const combatOver = stillAlive.length === 0;

      // #6: 50% scouts auto-repair for free after battle
      if (combatOver) {
        newScouts.forEach(s => {
          if (s.status === '50%') {
            s.status = 'Healthy';
            addLog(`${s.name} repaired to 100% after battle.`, 'info');
          }
        });
      }

      if (newHull <= 0) {
        return {
          ...state,
          hull: 0,
          pilots: newPilots,
          scouts: newScouts,
          systems: newSystems,
          currentThreat: stillAlive,
          combatRound: state.combatRound + 1,
          miningLaserKills: newMiningLaserKills,
          recruits: newRecruits,
          phase: 'JOURNEY_END',
          gameOutcome: 'LOSS',
          gameOverMessage: 'Hull integrity reached zero. The ship is lost with all hands.',
          log: [...state.log, ...logs, {
            id: Date.now().toString(), timestamp: Date.now(),
            message: 'MISSION FAILED: Hull destroyed.',
            type: 'danger'
          }]
        };
      }

      // #8: Defeating Alien Home World = WIN
      if (combatOver && state.alienHomeWorld) {
        return {
          ...state,
          hull: Math.max(0, newHull),
          pilots: newPilots,
          scouts: newScouts,
          systems: newSystems,
          currentThreat: [],
          combatRound: state.combatRound + 1,
          miningLaserKills: newMiningLaserKills,
          recruits: newRecruits,
          phase: 'JOURNEY_END',
          gameOutcome: 'WIN',
          gameOverMessage: 'The alien home world is defeated. Humanity claims a new home among the stars.',
          log: [...state.log, ...logs, {
            id: Date.now().toString(), timestamp: Date.now(),
            message: 'VICTORY! The alien fleet is destroyed. A new era begins.',
            type: 'reward'
          }]
        };
      }

      return {
        ...state,
        currentThreat: stillAlive,
        scouts: newScouts,
        pilots: newPilots,
        hull: Math.max(0, newHull),
        systems: newSystems,
        combatRound: state.combatRound + 1,
        miningLaserKills: newMiningLaserKills,
        recruits: newRecruits,
        phase: combatOver ? 'SEARCH' : 'FIGHT',
        pendingAction: true,
        log: [...state.log, ...logs]
      };
    }

    case 'SEARCH_WRECKAGE': {
      // Bonus based on enemy types fought this leap: +1 MK II, +2 MK III, +3 both
      const recentThreatLog = [...state.log].reverse().find(e => e.message.startsWith('Assessing Threat:'));
      const hadMkII = recentThreatLog?.message.includes('MK II') ?? false;
      const hadMkIII = recentThreatLog?.message.includes('MK III') ?? false;
      const searchBonus = (hadMkII && hadMkIII) ? 3 : hadMkIII ? 2 : hadMkII ? 1 : 0;
      const bonusNote = searchBonus > 0 ? ` (+${searchBonus} for enemy type)` : '';

      const baseRoll = rollD6();
      const roll = Math.min(6, baseRoll + searchBonus);
      let partsFound = 0;
      if (roll === 3) partsFound = 1;
      else if (roll === 4) partsFound = 2;
      else if (roll === 5) partsFound = 3;
      else if (roll >= 6) partsFound = 4;

      return {
        ...state,
        parts: state.parts + partsFound,
        phase: 'SCAN',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Searched wreckage: Rolled ${baseRoll}${bonusNote}=${roll}. Found ${partsFound} parts.`,
          type: 'reward'
        }]
      };
    }

    case 'PERFORM_REPAIR': {
      if (state.parts > 0 && state.hull < state.maxHull) {
        return {
          ...state,
          parts: state.parts - 1,
          hull: state.hull + 1,
          log: [...state.log, {
            id: Date.now().toString(),
            timestamp: Date.now(),
            message: "Repaired 1 Hull damage using 1 part.",
            type: 'reward'
          }]
        };
      }
      return state;
    }

    case 'PERFORM_SCAN': {
      const roll1 = rollD6();
      const roll2 = rollD6();

      // Leap modifier (caps at +1 for leaps 8+)
      let leapMod = 0;
      if (state.leaps === 1) leapMod = -3;
      else if (state.leaps === 2) leapMod = -2;
      else if (state.leaps === 3) leapMod = -1;
      else if (state.leaps >= 8) leapMod = 1;

      // Sensor modifier
      let sensorMod = 0;
      if (state.systems.sensors.upgraded) sensorMod = 1;
      else if (state.systems.sensors.status === '66%') sensorMod = -1;
      else if (state.systems.sensors.status === '33%') sensorMod = -2;
      else if (state.systems.sensors.status === 'INOP.') sensorMod = -3;

      let total = roll1 + roll2 + leapMod + sensorMod;

      if (total >= 11) {
        return {
          ...state,
          lastRolls: [roll1, roll2],
          phase: 'JOURNEY_END',
          gameOutcome: 'WIN',
          gameOverMessage: 'A habitable planet has been found. Humanity has a new home.',
          log: [...state.log, {
            id: Date.now().toString(), timestamp: Date.now(),
            message: `System Scan: Rolled ${total}. HABITABLE PLANET LOCATED!`,
            type: 'reward'
          }]
        };
      }

      if (total === 7) return resolveAnomaly(state, roll1, roll2, total);

      let fuelFound = 0;
      let message = "";
      let logType: LogEntry['type'] = 'info';

      if (total <= 5) message = "System is barren. No resources found.";
      else if (total === 6 || total === 8) { fuelFound = 1; message = "Scanned 1 unit of fuel."; logType = 'reward'; }
      else if (total === 9) { fuelFound = 2; message = "Scanned 2 units of fuel."; logType = 'reward'; }
      else if (total === 10) { fuelFound = 3; message = "Major find! Scanned 3 units of fuel."; logType = 'reward'; }

      // #9: B-Score — roll d6 per fuel unit from uninhabitable planets
      let newBScore = state.bScore;
      const bRolls: number[] = [];
      for (let i = 0; i < fuelFound; i++) {
        const bRoll = rollD6();
        newBScore += bRoll;
        bRolls.push(bRoll);
      }

      const bScoreNote = fuelFound > 0 ? ` B-Score +${bRolls.join('+')}=${bRolls.reduce((a,b)=>a+b,0)} (total: ${newBScore}).` : '';

      return {
        ...state,
        fuel: state.fuel + fuelFound,
        bScore: newBScore,
        lastRolls: [roll1, roll2],
        phase: 'REPAIR',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `System Scan: Rolled ${total}. ${message}${bScoreNote}`,
          type: logType
        }]
      };
    }

    case 'REPAIR_SCOUT': {
      if (state.parts < 1) return state;
      const target = state.scouts.find(s => s.id === action.payload.scoutId);
      if (!target || target.status !== 'Inoperable') return state;
      return {
        ...state,
        parts: state.parts - 1,
        scouts: state.scouts.map(s =>
          s.id === action.payload.scoutId ? { ...s, status: 'Healthy' as ScoutStatus } : s
        ),
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Repaired ${target.name} (1 part).`,
          type: 'reward'
        }]
      };
    }

    case 'BUILD_SCOUT': {
      if (state.parts < 6) return state;
      const target = state.scouts.find(s => s.id === action.payload.scoutId);
      if (!target || target.status !== 'Destroyed') return state;
      return {
        ...state,
        parts: state.parts - 6,
        scouts: state.scouts.map(s =>
          s.id === action.payload.scoutId
            ? { ...s, status: 'Healthy' as ScoutStatus, pilotId: null }
            : s
        ),
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Built a new ${target.name} (6 parts). Needs a pilot assigned.`,
          type: 'reward'
        }]
      };
    }

    // #11: Destroy a scout for 4 parts
    case 'SALVAGE_SCOUT': {
      const target = state.scouts.find(s => s.id === action.payload.scoutId);
      if (!target || target.status === 'Destroyed') return state;
      return {
        ...state,
        parts: state.parts + 4,
        scouts: state.scouts.map(s =>
          s.id === action.payload.scoutId
            ? { ...s, status: 'Destroyed' as ScoutStatus, pilotId: null, deployed: false }
            : s
        ),
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `${target.name} salvaged for 4 parts.`,
          type: 'reward'
        }]
      };
    }

    case 'REPAIR_SYSTEM': {
      const sysKey = action.payload.systemKey as keyof typeof state.systems;
      const sys = state.systems[sysKey];
      if (sys.status === '100%' || state.parts < 2) return state;
      return {
        ...state,
        parts: state.parts - 2,
        systems: {
          ...state.systems,
          [sysKey]: { ...sys, status: '100%' as SystemStatus }
        },
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Repaired ${sys.name} to 100% (2 parts).`,
          type: 'reward'
        }]
      };
    }

    case 'UPGRADE_SYSTEM': {
      const sysKey = action.payload.systemKey as keyof typeof state.systems;
      const sys = state.systems[sysKey];
      if (sys.upgraded || sys.status !== '100%' || state.parts < 4) return state;
      return {
        ...state,
        parts: state.parts - 4,
        systems: {
          ...state.systems,
          [sysKey]: { ...sys, upgraded: true }
        },
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Upgraded ${sys.name} (4 parts)!`,
          type: 'reward'
        }]
      };
    }

    // #10: Free upgrade from 5th-leap milestone
    case 'FREE_UPGRADE_SYSTEM': {
      if (!state.freeUpgradeAvailable) return state;
      const sysKey = action.payload.systemKey as keyof typeof state.systems;
      const sys = state.systems[sysKey];
      if (sys.upgraded) return state;
      const updatedSys = { ...sys, status: '100%' as SystemStatus, upgraded: true };
      return {
        ...state,
        freeUpgradeAvailable: false,
        systems: { ...state.systems, [sysKey]: updatedSys },
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Free upgrade applied to ${sys.name}!`,
          type: 'reward'
        }]
      };
    }

    case 'ASSIGN_PILOT': {
      const { scoutId, pilotId } = action.payload;
      const scout = state.scouts.find(s => s.id === scoutId);
      const pilot = state.pilots.find(p => p.id === pilotId);
      if (!scout || !pilot || scout.status === 'Destroyed' || pilot.status === 'KIA') return state;
      return {
        ...state,
        scouts: state.scouts.map(s =>
          s.id === scoutId ? { ...s, pilotId } : s
        ),
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `${pilot.name} assigned to ${scout.name}.`,
          type: 'info'
        }]
      };
    }

    case 'UPGRADE_HULL': {
      if (state.hullUpgraded || state.parts < 4) return state;
      return {
        ...state,
        parts: state.parts - 4,
        hullUpgraded: true,
        maxHull: 7,
        log: [...state.log, {
          id: Date.now().toString(), timestamp: Date.now(),
          message: `Upgraded hull reinforcement (4 parts). Hull can now absorb 7 damage.`,
          type: 'reward'
        }]
      };
    }

    case 'NEXT_PHASE': {
      const phaseOrder: GamePhase[] = ['LEAP', 'THREAT', 'FIGHT', 'SEARCH', 'SCAN', 'REPAIR'];
      const currentIndex = phaseOrder.indexOf(state.phase);
      let nextPhase: GamePhase = 'LEAP';

      if (currentIndex !== -1 && currentIndex < phaseOrder.length - 1) {
        nextPhase = phaseOrder[currentIndex + 1];
      } else if (state.phase === 'REPAIR') {
        nextPhase = 'LEAP';
      }

      return { ...state, phase: nextPhase, pendingAction: true };
    }

    case 'RESET_GAME':
      return createInitialState();

    default:
      return state;
  }
}

interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<Action>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => {
    const saved = localStorage.getItem('lost-ship-save');
    const fresh = createInitialState();
    return saved ? { ...fresh, ...JSON.parse(saved) } : fresh;
  });

  useEffect(() => {
    localStorage.setItem('lost-ship-save', JSON.stringify(state));
  }, [state]);

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
