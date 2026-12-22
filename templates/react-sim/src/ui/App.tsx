import { useState, useSyncExternalStore } from 'react';
import { BUILDINGS, EVENTS, type BuildingId, type Resource } from '../core/content';
import { canBuild, canChoose, capacity, costOf, ratesOf, type SimState } from '../core/sim';
import type { Game } from '../game';

const RESOURCE_NAMES: Record<Resource, string> = { energy: 'Énergie', parts: 'Pièces' };
const SPEEDS = [
  { value: 0, label: 'Pause' },
  { value: 1, label: '×1' },
  { value: 4, label: '×4' },
];

export function App({ game }: { game: Game }) {
  const { sim, speed, notice } = useSyncExternalStore(game.subscribe, game.getView);
  return (
    <div className="shell">
      <header>
        <h1>__GAME_TITLE__</h1>
        <div className="speeds" role="group" aria-label="Vitesse du temps">
          {SPEEDS.map((s) => (
            <button key={s.value} aria-pressed={speed === s.value} onClick={() => game.setSpeed(s.value)}>
              {s.label}
            </button>
          ))}
        </div>
      </header>
      {notice && (
        <p className="notice" role="status">
          {notice} <button onClick={() => game.dismissNotice()}>Fermer</button>
        </p>
      )}
      <Resources sim={sim} />
      <EventCard sim={sim} game={game} />
      <section aria-label="Constructions" className="buildings">
        {(Object.keys(BUILDINGS) as BuildingId[]).map((id) => (
          <Building key={id} id={id} sim={sim} game={game} />
        ))}
      </section>
      <SaveTools game={game} />
    </div>
  );
}

function Resources({ sim }: { sim: SimState }) {
  const rates = ratesOf(sim);
  const cap = capacity(sim);
  return (
    <section aria-label="Ressources" className="resources">
      {(['energy', 'parts'] as const).map((r) => (
        <div key={r} className="resource" data-testid={r}>
          <span>{RESOURCE_NAMES[r]}</span>
          <strong>
            {Math.floor(sim.resources[r])} / {cap}
          </strong>
          <progress max={cap} value={sim.resources[r]} aria-label={RESOURCE_NAMES[r]} />
          <small>
            {rates[r] >= 0 ? '+' : ''}
            {rates[r].toFixed(1)} / s
          </small>
        </div>
      ))}
      {rates.efficiency < 0.995 && (
        <p className="warning">Énergie insuffisante : presses à {Math.round(rates.efficiency * 100)} %.</p>
      )}
    </section>
  );
}

function Building({ id, sim, game }: { id: BuildingId; sim: SimState; game: Game }) {
  const def = BUILDINGS[id];
  const cost = Object.entries(costOf(sim, id))
    .map(([r, n]) => `${n} ${RESOURCE_NAMES[r as Resource].toLowerCase()}`)
    .join(', ');
  return (
    <article className="building">
      <h2>
        {def.name} <span data-testid={`count-${id}`}>{sim.buildings[id]}</span>
      </h2>
      <p>{def.description}</p>
      <button disabled={!canBuild(sim, id)} onClick={() => game.dispatch({ type: 'build', id })}>
        Construire : {cost}
      </button>
    </article>
  );
}

function EventCard({ sim, game }: { sim: SimState; game: Game }) {
  const event = EVENTS.find((e) => e.id === sim.eventId);
  if (!event) return null;
  return (
    <section className="event" aria-live="polite" aria-label="Événement">
      <p>{event.text}</p>
      {event.choices.map((choice, index) => (
        <button
          key={choice.label}
          disabled={!canChoose(sim, index)}
          onClick={() => game.dispatch({ type: 'choose', index })}
        >
          {choice.label}
        </button>
      ))}
    </section>
  );
}

function SaveTools({ game }: { game: Game }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  return (
    <details className="save-tools">
      <summary>Sauvegarde</summary>
      <label htmlFor="save-text">Texte de sauvegarde</label>
      <textarea id="save-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      <div>
        <button onClick={() => setText(game.exportSave())}>Exporter</button>
        <button
          onClick={() => setMessage(game.importSave(text) ? '' : 'Ce texte n’est pas une sauvegarde valable.')}
          disabled={text === ''}
        >
          Importer
        </button>
        {confirming ? (
          <button
            onClick={() => {
              game.reset();
              setConfirming(false);
            }}
          >
            Confirmer : tout effacer
          </button>
        ) : (
          <button onClick={() => setConfirming(true)}>Nouvelle partie</button>
        )}
      </div>
      <p role="alert">{message}</p>
    </details>
  );
}
