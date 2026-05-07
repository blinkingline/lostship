import React, { createContext, useContext, useReducer, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { GameState, GamePhase, LogEntry, EnemyShip } from './types';

/**
 * INITIAL STATE
 * This is how the game starts. By default, we have 6 Fuel and 6 Parts.
 */
const rollD6 = () => Math.floor(Math.random() * 6) + 1;
const roll2D6 = () => rollD6() + rollD6();

const initialState: GameState = {
  shipName: "Empathy-Class Colony Ship",
  fuel: 6,
  parts: 6,
  leaps: 0,
  bScore: 0,
  hull: 6,
  maxHull: 6,
  systems: {
    engines: { name: "Engines", status: "100%", upgraded: false },
    miningLaser: { name: "Mining Laser", status: "100%", upgraded: false },
    scoutBay: { name: "Scout Bay", status: "100%", upgraded: false },
    sickBay: { name: "Sick Bay", status: "100%", upgraded: false },
    sensors: { name: "Sensors", status: "100%", upgraded: false },
  },
  pilots: [
    { id: 'p1', name: 'Pilot 1', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
    { id: 'p2', name: 'Pilot 2', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
    { id: 'p3', name: 'Pilot 3', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
    { id: 'p4', name: 'Pilot 4', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
    { id: 'p5', name: 'Pilot 5', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
    { id: 'p6', name: 'Pilot 6', kills: 0, rank: 'Rookie', status: 'Healthy', leapsInjured: 0 },
  ],
  scouts: Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    name: `Scout ${i + 1}`,
    status: 'Healthy',
    pilotId: i < 4 ? `p${i + 1}` : null, // Assign first 4 pilots by default
  })),
  phase: 'SETUP',
  currentThreat: [],
  combatRound: 0,
  log: [{
    id: 'start',
    timestamp: Date.now(),
    message: "Initializing Gaussian Leap Drive...",
    type: 'info'
  }],
  lastRolls: [],
  pendingAction: true,
};

/**
 * ACTIONS
 * These are the types of "Events" that can happen in our game.
 */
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
  | { type: 'RESET_GAME' };

/**
 * THE REDUCER
 */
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
      const roll1 = rollD6();
      const roll2 = rollD6();
      const totalRoll = roll1 + roll2;
      let modifier = 0;
      
      // Calculate modifier based on Leap Number
      const leapNum = state.leaps + 1;
      if (leapNum === 1) modifier = -3;
      else if (leapNum === 2) modifier = -2;
      else if (leapNum === 3) modifier = -1;
      else if (leapNum >= 4 && leapNum <= 7) modifier = 0;
      else if (leapNum >= 8) modifier = (leapNum - 7);

      const fuelCost = Math.max(0, totalRoll + modifier);
      
      return {
        ...state,
        leaps: leapNum,
        fuel: Math.max(0, state.fuel - fuelCost),
        lastRolls: [roll1, roll2],
        phase: 'THREAT',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Leap ${leapNum}: Rolled ${totalRoll} (${modifier >= 0 ? '+' : ''}${modifier}). Consumed ${fuelCost} fuel.`,
          type: fuelCost > 5 ? 'danger' : 'info'
        }]
      };
    }

    case 'ASSESS_THREAT': {
      const roll1 = rollD6();
      const roll2 = rollD6();
      const total = roll1 + roll2;
      let message = "";
      let enemies: EnemyShip[] = [];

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
        message = "Alien Home Sector! Serious Threat!";
        enemies = [createEnemy('MK III', 0), createEnemy('MK III', 1), createEnemy('MK II', 2), createEnemy('MK II', 3), createEnemy('MK I', 4), createEnemy('MK I', 5)];
      }

      return {
        ...state,
        lastRolls: [roll1, roll2],
        currentThreat: enemies,
        combatRound: 0,
        phase: enemies.length > 0 ? 'FIGHT' : 'SCAN',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Assessing Threat: Rolled ${total}. ${message}`,
          type: enemies.length > 0 ? 'combat' : 'reward'
        }]
      };
    }

    case 'DEPLOY_SCOUTS': {
      // Launch up to the limit allowed by Scout Bay status
      let launchLimit = 4;
      if (state.systems.scoutBay.status === '66%') launchLimit = 3;
      else if (state.systems.scoutBay.status === '33%') launchLimit = 2;
      else if (state.systems.scoutBay.status === 'INOP.') launchLimit = 1;
      else if (state.systems.scoutBay.upgraded) launchLimit = 5;

      let deployedCount = 0;
      const newScouts = state.scouts.map(s => {
        if (s.pilotId && s.status !== 'Inoperable' && s.status !== 'Destroyed' && deployedCount < launchLimit) {
          deployedCount++;
          return { ...s, deployed: true };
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
      const nextRound = state.combatRound + 1;
      let logs: LogEntry[] = [];
      let currentEnemies = [...state.currentThreat];
      let currentScouts = [...state.scouts];
      let currentHull = state.hull;
      
      const addLog = (msg: string, type: LogEntry['type'] = 'combat') => {
        logs.push({ id: `${Date.now()}-${logs.length}`, timestamp: Date.now(), message: msg, type });
      };

      // 1. Scout Attacks
      currentScouts.filter(s => s.deployed).forEach(scout => {
        const pilotIndex = state.pilots.findIndex(p => p.id === scout.pilotId);
        if (pilotIndex === -1) return;
        const pilot = state.pilots[pilotIndex];

        let roll = rollD6();
        // Vets/Aces add 1 to roll (Simplified from Quick Ref "Add 1/2" for clarity)
        if (pilot.rank === 'Veteran' || pilot.rank === 'Ace') roll += 1;
        if (scout.status === '50%') roll -= 1;

        const targetIndex = currentEnemies.findIndex(e => e.hp > 0);
        if (targetIndex !== -1) {
          const target = currentEnemies[targetIndex];
          if (roll >= 5) {
            const damage = roll >= 6 ? 2 : 1;
            target.hp -= damage;
            addLog(`${scout.name} hit ${target.type} for ${damage} damage.`);

            // Handle Kill and Promotion
            if (target.hp <= 0) {
              addLog(`${scout.name} destroyed ${target.type}!`, 'reward');
              
              // Increment kills
              const newKills = pilot.kills + 1;
              let newRank = pilot.rank;
              
              // Promotion Logic (based on Log circles: 6 for Vet, then 6 for Ace? 
              // Actually, Quick Ref says Vets/Aces add to roll. 
              // EO Log shows 6 circles for Vet, 6 for Ace. Let's use 3 for Vet, 6 for Ace for faster progression)
              if (newKills === 3) {
                newRank = 'Veteran';
                addLog(`${pilot.name} has been promoted to VETERAN!`, 'reward');
              } else if (newKills === 6) {
                newRank = 'Ace';
                addLog(`${pilot.name} has been promoted to ACE!`, 'reward');
              }

              state.pilots[pilotIndex] = { ...pilot, kills: newKills, rank: newRank };
            }
          } else {
            addLog(`${scout.name} missed.`);
          }
        }
      });

      // 2. Remove Dead Enemies
      currentEnemies = currentEnemies.filter(e => e.hp > 0);

      // 3. Enemy Attacks (if any left)
      currentEnemies.forEach(enemy => {
        if (nextRound > enemy.fuelRounds) {
          addLog(`${enemy.type} is out of fuel and cannot attack!`, 'info');
          return;
        }

        for (let i = 0; i < enemy.guns; i++) {
          if (rollD6() >= 4) {
            // Hit! Roll for targeting
            const targetRoll = roll2D6(); // Simplified targeting
            if (targetRoll >= 7) {
              currentHull -= 1;
              addLog(`${enemy.type} hit the HULL!`, 'danger');
            } else {
              // Hit a scout
              const hitScout = currentScouts.find(s => s.deployed);
              if (hitScout) {
                const dmgRoll = rollD6();
                if (dmgRoll >= 4) {
                  hitScout.status = 'Inoperable';
                  hitScout.deployed = false;
                  addLog(`${enemy.type} disabled ${hitScout.name}!`, 'danger');
                } else {
                  addLog(`${enemy.type} damaged ${hitScout.name}'s systems.`, 'danger');
                }
              }
            }
          }
        }
      });

      const combatOver = currentEnemies.length === 0;

      return {
        ...state,
        currentThreat: currentEnemies,
        scouts: currentScouts,
        hull: Math.max(0, currentHull),
        combatRound: nextRound,
        phase: combatOver ? 'SEARCH' : 'FIGHT',
        pendingAction: true,
        log: [...state.log, ...logs]
      };
    }

    case 'SEARCH_WRECKAGE': {
      const roll = rollD6();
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
          message: `Searched wreckage: Rolled ${roll}. Found ${partsFound} parts.`,
          type: 'reward'
        }]
      };
    }

    case 'PERFORM_REPAIR': {
      // payload could be what to repair, but for now lets do a generic "Repair Hull" if parts > 0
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
      let total = roll1 + roll2;
      
      // Apply Sensor modifiers
      if (state.systems.sensors.status === '66%') total -= 1;
      else if (state.systems.sensors.status === '33%') total -= 2;
      else if (state.systems.sensors.status === 'INOP.') total -= 3;
      else if (state.systems.sensors.upgraded) total += 1;

      let fuelFound = 0;
      let message = "";
      let type: LogEntry['type'] = 'info';

      if (total <= 5) message = "System is barren. No resources found.";
      else if (total === 6 || total === 8) { fuelFound = 1; message = "Scanned 1 unit of fuel."; type = 'reward'; }
      else if (total === 7) message = "Anomaly detected!";
      else if (total === 9) { fuelFound = 2; message = "Scanned 2 units of fuel."; type = 'reward'; }
      else if (total === 10) { fuelFound = 3; message = "Major find! Scanned 3 units of fuel."; type = 'reward'; }
      else if (total >= 11) message = "HABITABLE PLANET LOCATED! WELCOME HOME.";

      return {
        ...state,
        fuel: state.fuel + fuelFound,
        lastRolls: [roll1, roll2],
        phase: 'REPAIR',
        pendingAction: true,
        log: [...state.log, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `System Scan: Rolled ${total}. ${message}`,
          type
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
      return initialState;

    default:
      return state;
  }
}

/**
 * THE CONTEXT
 * This allows any component in our app to access the Game State
 * without having to pass it through many layers of props.
 */
interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<Action>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: ReactNode }) {
  // We use useReducer to manage our state using our gameReducer "Rulebook"
  const [state, dispatch] = useReducer(gameReducer, initialState, (initial) => {
    // Try to load saved game from LocalStorage
    const saved = localStorage.getItem('lost-ship-save');
    return saved ? JSON.parse(saved) : initial;
  });

  // Automatically save to LocalStorage whenever the state changes
  useEffect(() => {
    localStorage.setItem('lost-ship-save', JSON.stringify(state));
  }, [state]);

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
}

/**
 * CUSTOM HOOK
 * A simple way for components to "tune in" to the game state.
 */
export function useGame() {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
