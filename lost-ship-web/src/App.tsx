import { useGame } from './GameContext'
import './App.css'

function App() {
  const { state, dispatch } = useGame();

  const renderPhaseAction = () => {
    switch (state.phase) {
      case 'SETUP':
        return (
          <button onClick={() => dispatch({ type: 'START_GAME', payload: { shipName: "USS Empathy", fuel: 6, parts: 6 } })}>
            Start Mission
          </button>
        );
      case 'LEAP':
        return (
          <button onClick={() => dispatch({ type: 'PERFORM_LEAP' })}>
            Initiate Leap
          </button>
        );
      case 'THREAT':
        return (
          <button onClick={() => dispatch({ type: 'ASSESS_THREAT' })}>
            Assess Threat
          </button>
        );
      case 'FIGHT':
        if (state.combatRound === 0) {
          return (
            <button onClick={() => dispatch({ type: 'DEPLOY_SCOUTS' })}>
              Deploy Scouts
            </button>
          );
        }
        return (
          <button onClick={() => dispatch({ type: 'PERFORM_COMBAT_ROUND' })}>
            End Round {state.combatRound}
          </button>
        );
      case 'SEARCH':
        return (
          <button onClick={() => dispatch({ type: 'SEARCH_WRECKAGE' })}>
            Search Wreckage
          </button>
        );
      case 'REPAIR':
        return (
          <div className="repair-controls">
            <button onClick={() => dispatch({ type: 'PERFORM_REPAIR' })} disabled={state.parts === 0 || state.hull === state.maxHull}>
              Repair Hull (1 Part)
            </button>
            <button onClick={() => dispatch({ type: 'NEXT_PHASE' })}>
              Finish Repairs
            </button>
          </div>
        );
      case 'SCAN':
        return (
          <button onClick={() => dispatch({ type: 'PERFORM_SCAN' })}>
            Scan System
          </button>
        );
      default:
        return (
          <button onClick={() => dispatch({ type: 'NEXT_PHASE' })}>
            Next Phase
          </button>
        );
    }
  };

  return (
    <div className="game-container">
      <header>
        <h1>{state.shipName}</h1>
        <div className="stats">
          <span>Fuel: {state.fuel}</span>
          <span>Parts: {state.parts}</span>
          <span>Hull: {state.hull}/{state.maxHull}</span>
          <span>Leaps: {state.leaps}</span>
        </div>
      </header>

      <main>
        <div className="left-column">
          <section className="phase-display">
            <h2>Phase: {state.phase}</h2>
            {renderPhaseAction()}
            {state.lastRolls.length > 0 && (
              <div className="roll-display">
                Last Rolls: {state.lastRolls.join(' + ')} = {state.lastRolls.reduce((a, b) => a + b, 0)}
              </div>
            )}
          </section>

          {state.currentThreat.length > 0 && (
            <section className="enemy-fleet">
              <h3>Enemy Fleet</h3>
              <div className="enemies-container">
                {state.currentThreat.map(enemy => (
                  <div key={enemy.id} className="enemy-card">
                    <span className="enemy-type">{enemy.type}</span>
                    <span className="enemy-hp">HP: {enemy.hp}/{enemy.maxHp}</span>
                    <div className="hp-bar">
                      <div className="hp-fill" style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="systems-grid">
            <h3>Ship Systems</h3>
            <div className="systems-container">
              {Object.values(state.systems).map(sys => (
                <div key={sys.name} className={`system-card ${sys.status === 'INOP.' ? 'inop' : ''}`}>
                  <span className="sys-name">{sys.name}</span>
                  <span className="sys-status">{sys.status}</span>
                  {sys.upgraded && <span className="sys-upgraded">⭐</span>}
                </div>
              ))}
            </div>
          </section>

          <section className="pilots-list">
            <h3>Flight Roster</h3>
            <div className="pilots-container">
              {state.pilots.map(pilot => (
                <div key={pilot.id} className="pilot-row">
                  <span>{pilot.name} ({pilot.rank})</span>
                  <span>Kills: {pilot.kills}</span>
                  <span className={pilot.status === 'Healthy' ? 'status-good' : 'status-bad'}>{pilot.status}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="log">
          <h3>Mission Log</h3>
          <ul>
            {[...state.log].reverse().map(entry => (
              <li key={entry.id} className={entry.type}>
                <small>[{new Date(entry.timestamp).toLocaleTimeString()}]</small> {entry.message}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="controls">
        <button className="reset-btn" onClick={() => {
          if (confirm("Reset the game? All progress will be lost.")) {
            dispatch({ type: 'RESET_GAME' });
          }
        }}>
          Reset Game
        </button>
      </div>
    </div>
  )
}

export default App
