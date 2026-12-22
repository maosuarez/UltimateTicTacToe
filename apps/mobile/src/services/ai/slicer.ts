// JavaScript runs on one thread here, with no worker to move the search to. The search
// runs in short slices instead and hands the thread back between them, so touches and
// animations keep going while a bot thinks.
const SLICE_MS = 10;

export class Slicer {
  private sliceStart = Date.now();
  private readonly deadline: number;

  constructor(budgetMs: number, private readonly isCancelled: () => boolean = () => false) {
    this.deadline = this.sliceStart + budgetMs;
  }

  /** True once the search must stop: no time left, or nobody waits for the move. */
  get over(): boolean {
    return this.isCancelled() || Date.now() >= this.deadline;
  }

  /** Whether the current slice is used up; then `await rest()`. */
  get due(): boolean {
    return Date.now() - this.sliceStart >= SLICE_MS;
  }

  async rest(): Promise<void> {
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    this.sliceStart = Date.now();
  }
}
