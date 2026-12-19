// Duplicate handling for relayed messages. A message can arrive twice while a
// client swaps broker connections, so receivers must be idempotent.

/** Remembers recent message ids. Messages without an id (older clients) are always new. */
export class SeenIds {
  private ids = new Set<string>();
  constructor(private readonly limit = 200) {}

  isNew(id: string | undefined): boolean {
    if (id === undefined) return true;
    if (this.ids.has(id)) return false;
    this.ids.add(id);
    if (this.ids.size > this.limit) this.ids.delete(this.ids.values().next().value as string);
    return true;
  }

  reset(): void {
    this.ids.clear();
  }
}

export interface RemoteMove {
  sb: number;
  cell: number;
  /** Move number within the match, starting at 1. Absent in messages from older clients. */
  n?: number;
}

/** Orders incoming moves by move number: drops repeats and holds back a move that arrives early. */
export class MoveInbox {
  private early = new Map<number, RemoteMove>();

  /** The moves to apply now, in order, given how many moves the game already has. */
  accept(applied: number, move: RemoteMove): RemoteMove[] {
    if (move.n === undefined) return [move];
    if (move.n <= applied) return [];
    this.early.set(move.n, move);
    const ready: RemoteMove[] = [];
    let next = applied + 1;
    for (let m = this.early.get(next); m; m = this.early.get(next)) {
      ready.push(m);
      this.early.delete(next);
      next += 1;
    }
    for (const n of this.early.keys()) if (n < next) this.early.delete(n);
    return ready;
  }

  reset(): void {
    this.early.clear();
  }
}
