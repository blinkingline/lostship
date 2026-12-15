import { useEffect, useRef, useState } from 'react'
import { reportSolo } from './vendor/geebkit/client'
import { SoloBgg } from './SoloBgg'
import { useGame } from './GameContext'
import './App.css'

const SYS_ORDER = ['engines', 'miningLaser', 'scoutBay', 'sickBay', 'sensors'] as const;
type SysKey = typeof SYS_ORDER[number];

const RANK_ICON: Record<string, string> = { Rookie: '○', Veteran: '◆', Ace: '★' };

function sysBarWidth(status: string): string {
  if (status === '100%') return '100%';
  if (status === '66%')  return '66%';
  if (status === '33%')  return '33%';
  return '6%';
}

function sysBarColor(status: string): string {
  if (status === '100%') return '#4dff4d';
  if (status === '66%')  return '#ffcc00';
  if (status === '33%')  return '#ff8800';
  return '#ff4d4d';
}

function sysLabel(status: string): string {
  if (status === 'INOP.') return 'INOP';
  return status.replace('%', '');
}

function scoutBarWidth(status: string): string {
  if (status === 'Healthy')    return '100%';
  if (status === '50%')        return '50%';
  if (status === 'Inoperable') return '20%';
  return '0%';
}

function scoutBarColor(status: string): string {
  if (status === 'Healthy')    return '#4db8ff';
  if (status === '50%')        return '#ffcc00';
  return '#ff4d4d';
}

const HUB = location.hostname.endsWith('geeb.us') ? 'https://games.geeb.us' : '';

function App() {
  const { state, dispatch } = useGame();
  const reported = useRef(false);
  const [soloId, setSoloId] = useState(''); // the hub's id for the finished run, for the BGG button
  useEffect(() => { // tell the hub once when a run ends, so a signed-in player gets the result by email
    if (state.phase !== 'JOURNEY_END') { reported.current = false; setSoloId(''); return; }
    if (reported.current) return;
    reported.current = true;
    setSoloId(reportSolo(HUB, { game: 'lostship', outcome: state.gameOutcome === 'WIN' ? 'won' : 'lost', detail: `${state.gameOutcome === 'WIN' ? 'Mission accomplished' : 'Ship lost'} after ${state.leaps} leaps. ${state.gameOverMessage}` }));
  }, [state.phase]);
  const [setupName, setSetupName] = useState('USS Empathy');
  const [mobileTab, setMobileTab] = useState<'dashboard' | 'action' | 'log'>('action');

  // ── SETUP SCREEN ──
  if (state.phase === 'SETUP') {
    return (
      <div className="game-container">
        <div className="setup-screen">
          <div className="setup-box">
            <div className="setup-title">LOST SHIP</div>
            <p className="setup-subtitle">A Survival Game</p>
            <div className="setup-form">
              <label className="setup-label">Christen your ship</label>
              <input
                className="setup-input"
                value={setupName}
                onChange={e => setSetupName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    dispatch({ type: 'START_GAME', payload: { shipName: setupName.trim() || 'USS Empathy', fuel: 6, parts: 6 } });
                  }
                }}
                maxLength={32}
                placeholder="USS Empathy"
                autoFocus
              />
              <button
                className="action-btn"
                onClick={() => dispatch({ type: 'START_GAME', payload: { shipName: setupName.trim() || 'USS Empathy', fuel: 6, parts: 6 } })}
              >
                Begin Mission
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── END SCREEN ──
  if (state.phase === 'JOURNEY_END') {
    const pilotsLost = state.pilots.filter(p => p.status === 'KIA').length;
    const totalKills = state.pilots.reduce((sum, p) => sum + p.kills, 0);
    const isWin = state.gameOutcome === 'WIN';
    return (
      <div className="game-container">
        <div className="end-screen-wrap">
          <div className={`end-screen ${isWin ? 'end-win' : 'end-loss'}`}>
            <div className="end-title">{isWin ? 'MISSION ACCOMPLISHED' : 'SHIP LOST'}</div>
            <p className="end-message">{state.gameOverMessage}</p>
            <div className="end-stats">
              <div className="end-stat"><span>Leaps</span><strong>{state.leaps}</strong></div>
              <div className="end-stat"><span>Hull</span><strong>{state.hull}/{state.maxHull}</strong></div>
              <div className="end-stat"><span>Fuel</span><strong>{state.fuel}</strong></div>
              <div className="end-stat"><span>Scout Kills</span><strong>{totalKills}</strong></div>
              <div className="end-stat"><span>Laser Kills</span><strong>{state.miningLaserKills}</strong></div>
              <div className="end-stat"><span>Pilots Lost</span><strong>{pilotsLost}</strong></div>
              <div className="end-stat"><span>B-Score</span><strong>{state.bScore}</strong></div>
            </div>
            <div style={{ marginBottom: 8 }}><SoloBgg game="lostship" id={soloId} objectId={303542} summary={`Lost Ship, played solo. ${state.gameOutcome === 'WIN' ? 'Mission accomplished' : 'Ship lost'} after ${state.leaps} leaps.`} /></div>
            <button className="btn-play-again" onClick={() => dispatch({ type: 'RESET_GAME' })}>
              Play Again
            </button>
            <button className="btn-play-again" style={{ marginLeft: 8 }} onClick={() => { window.location.href = 'https://games.geeb.us'; }}>
              ← Back to Games Hub
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── REPAIR PANEL ──
  const renderRepairPanel = () => {
    const inopScouts = state.scouts.filter(s => s.status === 'Inoperable');
    const destroyedScouts = state.scouts.filter(s => s.status === 'Destroyed');
    const salvageableScouts = state.scouts.filter(s => s.status !== 'Destroyed');
    const repairableSystems = Object.entries(state.systems).filter(
      ([, sys]) => sys.status !== '100%' || !sys.upgraded
    );
    const upgradableSystems = Object.entries(state.systems).filter(
      ([, sys]) => sys.status === '100%' && !sys.upgraded
    );

    return (
      <section className="repair-panel-section">
        <div className="section-header">Make Repairs</div>

        {state.freeUpgradeAvailable && (
          <div className="alert-banner alert-green">★ 5th Leap Milestone — free upgrade ready</div>
        )}

        <div className="repair-section">
          <h4>Hull ({state.hull}/{state.maxHull}{state.hullUpgraded ? ' ★' : ''})</h4>
          <div className="repair-row">
            <span>Repair +1 damage</span>
            <button className="btn-sm" disabled={state.hull >= state.maxHull || state.parts < 1}
              onClick={() => dispatch({ type: 'PERFORM_REPAIR' })}>1 Part</button>
          </div>
          {!state.hullUpgraded && (
            <div className="repair-row">
              <span>Upgrade hull to max 7</span>
              <button className="btn-sm" disabled={state.parts < 4}
                onClick={() => dispatch({ type: 'UPGRADE_HULL' })}>4 Parts</button>
            </div>
          )}
        </div>

        {repairableSystems.length > 0 && (
          <div className="repair-section">
            <h4>Systems</h4>
            {repairableSystems.map(([key, sys]) => (
              <div key={key} className="repair-row">
                <span>{sys.name}: <strong>{sys.status}</strong></span>
                <div className="repair-row-btns">
                  {sys.status !== '100%' && (
                    <button className="btn-sm" disabled={state.parts < 2}
                      onClick={() => dispatch({ type: 'REPAIR_SYSTEM', payload: { systemKey: key } })}>
                      Repair (2 pts)
                    </button>
                  )}
                  {sys.status === '100%' && !sys.upgraded && (
                    <button className="btn-sm" disabled={state.parts < 4}
                      onClick={() => dispatch({ type: 'UPGRADE_SYSTEM', payload: { systemKey: key } })}>
                      Upgrade (4 pts)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {state.freeUpgradeAvailable && upgradableSystems.length > 0 && (
          <div className="repair-section">
            <h4>Free Upgrade</h4>
            {upgradableSystems.map(([key, sys]) => (
              <div key={key} className="repair-row">
                <span>{sys.name}</span>
                <button className="btn-sm btn-free"
                  onClick={() => dispatch({ type: 'FREE_UPGRADE_SYSTEM', payload: { systemKey: key } })}>
                  Upgrade FREE
                </button>
              </div>
            ))}
          </div>
        )}

        {(() => {
          const unassignedScouts = state.scouts.filter(s => s.status !== 'Destroyed' && !s.pilotId);
          const assignedPilotIds = new Set(
            state.scouts.filter(s => s.status !== 'Destroyed' && s.pilotId).map(s => s.pilotId!)
          );
          const availablePilots = state.pilots.filter(p => p.status !== 'KIA' && !assignedPilotIds.has(p.id));
          if (unassignedScouts.length === 0) return null;
          return (
            <div className="repair-section">
              <h4>Assign Pilots</h4>
              {unassignedScouts.map(scout => (
                <div key={scout.id} className="repair-row">
                  <span>{scout.name} — needs pilot</span>
                  {availablePilots.length > 0 ? (
                    <select
                      className="pilot-select"
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) {
                          dispatch({ type: 'ASSIGN_PILOT', payload: { scoutId: scout.id, pilotId: e.target.value } });
                        }
                      }}
                    >
                      <option value="">— select —</option>
                      {availablePilots.map(p => (
                        <option key={p.id} value={p.id}>
                          {RANK_ICON[p.rank]} {p.name}{p.status !== 'Healthy' ? ` (${p.status})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="repair-note">No pilots available</span>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {(inopScouts.length > 0 || destroyedScouts.length > 0) && (
          <div className="repair-section">
            <h4>Scout Repairs</h4>
            {inopScouts.map(scout => (
              <div key={scout.id} className="repair-row">
                <span>{scout.name} — INOP.</span>
                <button className="btn-sm" disabled={state.parts < 1}
                  onClick={() => dispatch({ type: 'REPAIR_SCOUT', payload: { scoutId: scout.id } })}>
                  Repair (1 pt)
                </button>
              </div>
            ))}
            {destroyedScouts.map(scout => (
              <div key={scout.id} className="repair-row">
                <span>{scout.name} — DESTROYED</span>
                <button className="btn-sm" disabled={state.parts < 6}
                  onClick={() => dispatch({ type: 'BUILD_SCOUT', payload: { scoutId: scout.id } })}>
                  Build New (6 pts)
                </button>
              </div>
            ))}
          </div>
        )}

        {salvageableScouts.length > 0 && (
          <div className="repair-section">
            <h4>Scout Salvage</h4>
            {salvageableScouts.map(scout => (
              <div key={scout.id} className="repair-row">
                <span>{scout.name} ({scout.status})</span>
                <button className="btn-sm btn-danger"
                  onClick={() => {
                    if (confirm(`Salvage ${scout.name} for 4 parts? This destroys it permanently.`)) {
                      dispatch({ type: 'SALVAGE_SCOUT', payload: { scoutId: scout.id } });
                    }
                  }}>
                  Salvage (+4)
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  // ── ACTION BUTTON ──
  const renderActionButton = () => {
    switch (state.phase) {
      case 'LEAP':
        return <button className="action-btn" onClick={() => dispatch({ type: 'PERFORM_LEAP' })}>Initiate Leap</button>;
      case 'THREAT':
        return <button className="action-btn" onClick={() => dispatch({ type: 'ASSESS_THREAT' })}>Assess Threat</button>;
      case 'FIGHT':
        return state.combatRound === 0
          ? <button className="action-btn" onClick={() => dispatch({ type: 'DEPLOY_SCOUTS' })}>Deploy Scouts</button>
          : <button className="action-btn" onClick={() => dispatch({ type: 'PERFORM_COMBAT_ROUND' })}>End Round {state.combatRound}</button>;
      case 'SEARCH':
        return <button className="action-btn" onClick={() => dispatch({ type: 'SEARCH_WRECKAGE' })}>Search Wreckage</button>;
      case 'SCAN':
        return <button className="action-btn" onClick={() => dispatch({ type: 'PERFORM_SCAN' })}>Scan System</button>;
      case 'REPAIR':
        return <button className="action-btn" onClick={() => dispatch({ type: 'NEXT_PHASE' })}>Leap Again ▶</button>;
      default:
        return <button className="action-btn" onClick={() => dispatch({ type: 'NEXT_PHASE' })}>Next Phase</button>;
    }
  };

  const rollTotal = state.lastRolls.reduce((a, b) => a + b, 0);
  const hullRatio = state.hull / state.maxHull;
  const hullColor = hullRatio <= 0.33 ? '#ff4d4d' : hullRatio <= 0.66 ? '#ffcc00' : '#4dff4d';

  return (
    <div className="game-container">
      <div className="main-area">

        {/* ── LEFT: DASHBOARD (45%) ── */}
        <div className={`dashboard${mobileTab !== 'dashboard' ? ' mobile-hidden' : ''}`}>

          {/* Ship banner */}
          <div className="ship-banner">
            <div className="ship-image-wrap">
              <img src="/lostshipship.png" alt="ship" className="ship-image" />
            </div>
            <div className="ship-info">
              <h1 className="ship-name">{state.shipName}</h1>
              <div className="ship-stats">
                {state.leaps > 0 && (
                  <div className="stat-item">
                    <span className="stat-label">LEAPS</span>
                    <span className="stat-value">{state.leaps}</span>
                  </div>
                )}
                <div className="stat-item">
                  <span className="stat-label">FUEL</span>
                  <span className="stat-value stat-fuel">{state.fuel}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">PARTS</span>
                  <span className="stat-value">{state.parts}</span>
                </div>
                {state.bScore > 0 && (
                  <div className="stat-item">
                    <span className="stat-label">B-SCORE</span>
                    <span className="stat-value stat-bscore">{state.bScore}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Modules */}
          <section className="modules-section">
            <div className="section-header">Modules</div>

            {/* Hull */}
            <div className="module-row">
              <span className="module-name">Hull{state.hullUpgraded ? <span className="module-star"> ★</span> : ''}</span>
              <span className="module-value" style={{ color: hullColor }}>
                {state.hull}/{state.maxHull}
              </span>
              <div className="module-bar-col">
                <div className="module-bar-track">
                  <div className="module-bar-fill" style={{ width: `${hullRatio * 100}%`, background: hullColor }} />
                </div>
              </div>
            </div>

            {/* Systems */}
            {SYS_ORDER.map((key: SysKey) => {
              const sys = state.systems[key];
              const color = sysBarColor(sys.status);
              return (
                <div key={key} className="module-row">
                  <span className="module-name">
                    {sys.name}{sys.upgraded ? <span className="module-star"> ★</span> : ''}
                  </span>
                  <span className="module-value" style={{ color }}>{sysLabel(sys.status)}</span>
                  <div className="module-bar-col">
                    <div className="module-bar-track">
                      <div className="module-bar-fill" style={{ width: sysBarWidth(sys.status), background: color }} />
                    </div>
                    {key === 'miningLaser' && !sys.upgraded && (
                      <span className="module-kills">{state.miningLaserKills}/5 kills to upgrade</span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Scout Bay */}
          <section className="scouts-section">
            <div className="section-header">Scout Bay</div>
            <div className="scouts-list">
              {state.scouts.map(scout => {
                const pilot = scout.pilotId ? state.pilots.find(p => p.id === scout.pilotId) : null;
                const isDestroyed = scout.status === 'Destroyed';
                return (
                  <div key={scout.id} className={`scout-row ${isDestroyed ? 'scout-destroyed' : ''}`}>
                    <span className="scout-name">{scout.name}</span>
                    <div className="scout-bar-track">
                      {!isDestroyed && (
                        <div className="scout-bar-fill"
                          style={{ width: scoutBarWidth(scout.status), background: scoutBarColor(scout.status) }}
                        />
                      )}
                    </div>
                    <span className="scout-status-txt">{scout.status}</span>
                    <span className="scout-pilot-txt">
                      {pilot
                        ? `${RANK_ICON[pilot.rank]} ${pilot.name}${pilot.status !== 'Healthy' ? ` (${pilot.status})` : ''}`
                        : '—'
                      }
                    </span>
                  </div>
                );
              })}
              {state.recruits.map(recruit => (
                <div key={recruit.id} className="scout-row scout-recruit-row">
                  <span className="scout-name">—</span>
                  <div className="scout-bar-track" />
                  <span className="scout-status-txt">Training</span>
                  <span className="scout-pilot-txt recruit-txt">▸ {recruit.name} ({recruit.leapsRemaining})</span>
                </div>
              ))}
            </div>
          </section>

          {/* Flight Roster */}
          <section className="roster-section">
            <div className="section-header">Flight Roster</div>
            <div className="roster-list">
              {state.pilots.map(pilot => {
                const killsToNext = pilot.rank === 'Rookie' ? 3 : pilot.rank === 'Veteran' ? 6 : null;
                const isKia = pilot.status === 'KIA';
                return (
                  <div key={pilot.id} className={`roster-row${isKia ? ' roster-kia' : ''}`}>
                    <span className="roster-rank">{RANK_ICON[pilot.rank]}</span>
                    <span className="roster-name">{pilot.name}</span>
                    <span className="roster-kills">{pilot.kills}k</span>
                    {killsToNext !== null && !isKia && (
                      <span className="roster-progress">{pilot.kills}/{killsToNext}</span>
                    )}
                    <span className={`roster-status ${pilot.status === 'Healthy' ? 'status-ok' : 'status-bad'}`}>
                      {pilot.status}{pilot.status === 'Injured' && pilot.leapsInjured > 0 ? ` (${pilot.leapsInjured})` : ''}
                    </span>
                  </div>
                );
              })}
              {state.recruits.map(recruit => (
                <div key={recruit.id} className="roster-row roster-recruit">
                  <span className="roster-rank">▸</span>
                  <span className="roster-name">{recruit.name}</span>
                  <span className="roster-kills">—</span>
                  <span className="roster-progress" />
                  <span className="roster-status status-training">Training ({recruit.leapsRemaining})</span>
                </div>
              ))}
            </div>
          </section>

        </div>

        {/* ── MIDDLE: ACTION PANE ── */}
        <div className={`action-pane${mobileTab !== 'action' ? ' mobile-hidden' : ''}`}>
            <div className="pane-header">
              <div className="pane-phase-pip" />
              <span className="pane-phase-name">{state.phase.replace('_', ' ')}</span>
              <button className="reset-btn" onClick={() => {
                if (confirm('Reset the game? All progress will be lost.')) {
                  dispatch({ type: 'RESET_GAME' });
                }
              }}>↺ Reset</button>
            </div>

            {/* Enemy fleet (combat) */}
            {state.currentThreat.length > 0 && (
              <div className="pane-enemies">
                <div className="pane-sub-label">⚠ Enemy Fleet</div>
                <div className="enemies-container">
                  {state.currentThreat.map(enemy => (
                    <div key={enemy.id} className="enemy-card">
                      <span className="enemy-type">{enemy.type}</span>
                      <div className="hp-bar">
                        <div className="hp-fill" style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }} />
                      </div>
                      <span className="enemy-detail">{enemy.hp}/{enemy.maxHp} HP · {enemy.fuelRounds}rd fuel</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Repair panel (REPAIR phase) */}
            {state.phase === 'REPAIR' && renderRepairPanel()}

            {/* Badges */}
            {(state.gravityWellActive || (state.freeUpgradeAvailable && state.phase !== 'REPAIR')) && (
              <div className="pane-badges">
                {state.gravityWellActive && (
                  <span className="console-badge badge-warn">⚠ GRAVITY WELL +2 FUEL</span>
                )}
                {state.freeUpgradeAvailable && state.phase !== 'REPAIR' && (
                  <span className="console-badge badge-good">★ FREE UPGRADE READY</span>
                )}
              </div>
            )}

            {/* Roll result */}
            {state.lastRolls.length > 0 && (
              <div className="pane-rolls">
                <span className="roll-dice">{state.lastRolls.join(' + ')}</span>
                <span className="roll-eq"> = </span>
                <span className="roll-total">{rollTotal}</span>
              </div>
            )}

            {/* Action button */}
            <div className="pane-action">
              {renderActionButton()}
            </div>
          </div>

        {/* ── RIGHT: MISSION LOG ── */}
        <section className={`log${mobileTab !== 'log' ? ' mobile-hidden' : ''}`}>
          <div className="section-header log-header">Mission Log</div>
          <ul>
            {[...state.log].reverse().map(entry => (
              <li key={entry.id} className={entry.type}>
                <small>{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</small>
                {' '}{entry.message}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* ── MOBILE TAB BAR ── */}
      <nav className="mobile-tabs">
        <button className={`mobile-tab${mobileTab === 'dashboard' ? ' active' : ''}`} onClick={() => setMobileTab('dashboard')}>
          <span className="mobile-tab-icon">⚙</span>
          <span>Ship</span>
        </button>
        <button className={`mobile-tab${mobileTab === 'action' ? ' active' : ''}`} onClick={() => setMobileTab('action')}>
          <span className="mobile-tab-icon">◎</span>
          <span>{state.phase.replace('_', ' ')}</span>
        </button>
        <button className={`mobile-tab${mobileTab === 'log' ? ' active' : ''}`} onClick={() => setMobileTab('log')}>
          <span className="mobile-tab-icon">≡</span>
          <span>Log</span>
        </button>
      </nav>
    </div>
  );
}

export default App
