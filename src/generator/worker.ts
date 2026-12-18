// Runs puzzle generation off the main thread. Posts progress every 250ms.
import { attempt, matches, mulberry, type Target } from './generate';

export type ToWorker = { target: Target; seed: number; timeLimitMs: number };
export type FromWorker =
  | { type: 'progress'; attempts: number; elapsedMs: number }
  | { type: 'found'; givens: number[]; used: string[]; level: string | null; attempts: number; elapsedMs: number }
  | { type: 'gave-up'; attempts: number; elapsedMs: number };

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const { target, seed, timeLimitMs } = e.data;
  const rand = mulberry(seed);
  const t0 = performance.now();
  let lastPost = t0, attempts = 0;
  const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);
  for (;;) {
    const { givens, rating } = attempt(rand, target);
    attempts++;
    const now = performance.now();
    if (matches(rating, target)) {
      post({ type: 'found', givens, used: rating.used, level: rating.level, attempts, elapsedMs: now - t0 });
      return;
    }
    if (now - t0 > timeLimitMs) { post({ type: 'gave-up', attempts, elapsedMs: now - t0 }); return; }
    if (now - lastPost > 250) { post({ type: 'progress', attempts, elapsedMs: now - t0 }); lastPost = now; }
  }
};
