// Global render semaphore: no matter how many visitors generate at once,
// at most MAX chunk renders run on this VPS at a time (it also runs
// payments/messaging). Extra renders wait FIFO instead of piling on.
const MAX = 3;
let active = 0;
const waiters = [];

export async function withRenderSlot(fn) {
  if (active >= MAX) await new Promise(res => waiters.push(res));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    const next = waiters.shift();
    if (next) next();
  }
}
export const renderQueueStats = () => ({ active, waiting: waiters.length, max: MAX });
