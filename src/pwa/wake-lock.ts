type Sentinel = { release(): Promise<void> };
export type WakeLockNavigator = { wakeLock?: { request(type: "screen"): Promise<Sentinel> } };

export function wakeLockSupported(nav: WakeLockNavigator): boolean {
  return typeof nav.wakeLock?.request === "function";
}

/** Holds one screen wake lock. `toggle` resolves to whether the lock is now held. */
export function createWakeLockToggle(nav: WakeLockNavigator) {
  let lock: Sentinel | null = null;
  return {
    async toggle(): Promise<boolean> {
      if (lock) {
        const held = lock;
        lock = null;
        await held.release().catch(() => {});
        return false;
      }
      try {
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        lock = null;
      }
      return lock !== null;
    },
  };
}
