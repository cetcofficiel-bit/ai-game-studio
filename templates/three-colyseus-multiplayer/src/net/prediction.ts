import { move, type MoveInput, type Position } from '../../shared/protocol';

/**
 * Prédiction du joueur local : il bouge tout de suite, puis se recale sur le serveur
 * en rejouant les commandes que celui-ci n'a pas encore traitées.
 */
export class Prediction {
  position: Position;
  private pending: MoveInput[] = [];
  private seq = 0;

  constructor(start: Position) {
    this.position = { x: start.x, z: start.z };
  }

  /** Applique une commande localement et renvoie le message à envoyer. */
  push(x: number, z: number): MoveInput {
    this.seq += 1;
    const input = { seq: this.seq, x, z };
    this.pending.push(input);
    // Garde-fou si le serveur ne répond plus.
    if (this.pending.length > 120) this.pending.shift();
    this.position = move(this.position, input);
    return input;
  }

  reconcile(server: Position, lastSeq: number): void {
    this.pending = this.pending.filter((i) => i.seq > lastSeq);
    this.position = this.pending.reduce<Position>((p, i) => move(p, i), { x: server.x, z: server.z });
  }

  get waiting(): number {
    return this.pending.length;
  }
}
