/** Runs callbacks on simulation time, so pause and slow motion apply to everything. */
interface Job { at: number; fn: () => void; group: number }

export class Scheduler {
  private jobs: Job[] = [];
  now = 0;
  /** Jobs inherit the group of the job that scheduled them, so a whole show can be cancelled at once. */
  current = 0;
  static readonly MAX_JOBS = 4000;

  at(time: number, fn: () => void, group = this.current): void {
    if (this.jobs.length >= Scheduler.MAX_JOBS) return;
    const job = { at: time, fn, group };
    let lo = 0;
    let hi = this.jobs.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.jobs[mid]!.at <= time) lo = mid + 1;
      else hi = mid;
    }
    this.jobs.splice(lo, 0, job);
  }

  after(delay: number, fn: () => void, group = this.current): void { this.at(this.now + delay, fn, group); }

  advance(dt: number): void {
    const end = this.now + dt;
    while (this.jobs.length && this.jobs[0]!.at <= end) {
      const job = this.jobs.shift()!;
      this.now = Math.max(this.now, job.at);
      this.current = job.group;
      job.fn();
    }
    this.current = 0;
    this.now = end;
  }

  cancel(group: number): void { this.jobs = this.jobs.filter((j) => j.group !== group); }
  clear(): void { this.jobs = []; }
  get size(): number { return this.jobs.length; }
}
