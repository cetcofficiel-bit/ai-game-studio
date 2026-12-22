import { Room, type Client } from '@colyseus/core';
import { move, readInput, readName, RULES, type MoveInput } from '../shared/protocol';
import { ArenaState, Orb, Player } from '../shared/schema';

/** Salle de jeu. Le serveur décide de tout ; les clients n'envoient que des intentions. */
export class ArenaRoom extends Room<{ state: ArenaState }> {
  override maxClients = RULES.maxPlayers;
  override patchRate = 1000 / RULES.tickRate;
  // Un client qui dépasse ce débit est déconnecté par Colyseus.
  override maxMessagesPerSecond = RULES.tickRate * 3;
  override state = new ArenaState();
  private readonly queues = new Map<string, MoveInput[]>();
  private readonly credits = new Map<string, number>();
  private nextColor = 0;

  override onCreate(): void {
    for (let i = 0; i < RULES.orbCount; i += 1) {
      const orb = new Orb();
      this.placeOrb(orb);
      this.state.orbs.push(orb);
    }
    this.onMessage('move', (client: Client, raw: unknown) => {
      const input = readInput(raw);
      const queue = this.queues.get(client.sessionId);
      if (input && queue && queue.length < RULES.maxQueuedInputs) queue.push(input);
    });
    this.setFixedTimestep(() => this.tick(), RULES.tickRate);
  }

  override onJoin(client: Client, options?: { name?: unknown }): void {
    const player = new Player();
    player.name = readName(options?.name);
    player.x = (Math.random() - 0.5) * RULES.arenaHalf;
    player.z = (Math.random() - 0.5) * RULES.arenaHalf;
    player.score = 0;
    player.color = this.nextColor;
    player.connected = true;
    player.lastSeq = 0;
    this.nextColor = (this.nextColor + 1) % 8;
    this.queues.set(client.sessionId, []);
    this.state.players.set(client.sessionId, player);
  }

  /** Coupure réseau : le joueur garde sa place et son score quelques secondes. */
  override async onDrop(client: Client): Promise<void> {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    await this.allowReconnection(client, RULES.reconnectSeconds);
  }

  override onReconnect(client: Client): void {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = true;
  }

  override onLeave(client: Client): void {
    this.queues.delete(client.sessionId);
    this.credits.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
  }

  private tick(): void {
    for (const [id, queue] of this.queues) {
      const player = this.state.players.get(id);
      if (!player) continue;
      // Chaque tick rapporte un crédit, chaque commande en coûte un. Un retard se rattrape (deux par tick),
      // mais en moyenne personne n'avance plus vite que le temps réel, quel que soit son débit d'envoi.
      const credit = Math.min(RULES.maxCredit, (this.credits.get(id) ?? 0) + 1);
      const inputs = queue.splice(0, Math.min(2, credit));
      this.credits.set(id, credit - inputs.length);
      for (const input of inputs) {
        const next = move(player, input);
        player.x = next.x;
        player.z = next.z;
        player.lastSeq = input.seq;
      }
      for (const orb of this.state.orbs) {
        if (Math.hypot(orb.x - player.x, orb.z - player.z) < RULES.pickupRadius) {
          player.score += 1;
          this.placeOrb(orb);
        }
      }
    }
  }

  private placeOrb(orb: Orb): void {
    const span = RULES.arenaHalf * 1.8;
    orb.x = (Math.random() - 0.5) * span;
    orb.z = (Math.random() - 0.5) * span;
  }
}
