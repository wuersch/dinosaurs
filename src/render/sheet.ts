/** How large a sheet the picture is painted on. A weak GPU gets a smaller one rather than lost frames. Late frames alone prove nothing, a 30 Hz display is just as slow with a tiny sheet, so every change is a trial: what does not help is taken back. */
const LEAST = 0.65,
  STEP = 0.12,
  BEAT = 16.7;
export class Sheet {
  scale = 1;
  /** the interval that counts as normal here, ms: 60 Hz until a trial has shown that smaller sheets do not make it faster */ usual =
    BEAT;
  private late = 0;
  private sum = 0;
  private n = 0;
  private calm = 0;
  /** calm ms before a larger sheet is tried again; doubles each time it was too much */ private wait = 10000;
  private trial: { from: number; before: number; t: number; up: boolean } | null = null;
  private mean() {
    return this.sum / Math.max(1, this.n);
  }
  private begin(to: number, trial: Sheet['trial']) {
    this.trial = trial;
    this.scale = to;
    this.late = this.sum = this.n = this.calm = 0;
  }
  /** One frame took ms. True when the sheet has changed size. */
  frame(ms: number): boolean {
    this.late = ms > this.usual * 1.2 ? this.late + 1 : Math.max(0, this.late - 0.25);
    const q = this.trial;
    if (q) q.t += ms;
    if (!q || q.t > 500) {
      this.sum += ms;
      this.n++;
    } /* the first half second pays for the change itself */
    if (q?.up) {
      if (this.late > 12) {
        this.wait = Math.min(320000, this.wait * 2);
        this.begin(q.from, null);
        return true;
      }
      if (q.t > 4000) this.begin(this.scale, null);
      return false;
    }
    if (q) {
      if (q.t < 1500) return false;
      if (this.mean() < q.before * 0.93) {
        this.begin(this.scale, null);
        return false;
      }
      if (this.scale > q.from - 1.5 * STEP && this.scale > LEAST) {
        this.begin(Math.max(LEAST, this.scale - STEP), { ...q, t: 0 });
        return true;
      }
      this.usual = Math.max(BEAT, q.before);
      this.begin(q.from, null);
      return true;
    }
    if (this.late > 45) {
      if (this.scale > LEAST) {
        this.begin(Math.max(LEAST, this.scale - STEP), { from: this.scale, before: this.mean(), t: 0, up: false });
        return true;
      }
      this.late = 45;
    }
    if (this.late > 5) {
      this.calm = 0;
      return false;
    }
    if (this.late === 0 && this.sum > 1000) {
      if (this.mean() < this.usual * 0.9) this.usual = Math.max(BEAT, this.mean());
      this.sum = this.n = 0;
    }
    this.calm += ms;
    if (this.scale < 1 && this.calm > this.wait) {
      this.begin(Math.min(1, this.scale + STEP), { from: this.scale, before: 0, t: 0, up: true });
      return true;
    }
    return false;
  }
}
