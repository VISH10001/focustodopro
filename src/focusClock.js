// Wall-clock based timing, independent of interval callback frequency.
// Advance the anchor by whole seconds so fractional time survives delayed callbacks.
export function takeElapsedSeconds(clock, now = Date.now()) {
  if (clock.anchor === null) return 0;
  if (now < clock.anchor) { clock.anchor = now; return 0; }
  const seconds = Math.floor((now - clock.anchor) / 1000);
  clock.anchor += seconds * 1000;
  return seconds;
}
export function resumeStatus(requested, previous, phase) {
  return requested === 'running' && previous === 'paused' && phase === 'break' ? 'break' : requested;
}
export function nextCountdownCycle(phase, settings) {
  if (phase === 'running' && !settings.disableBreak && settings.autoStartBreak)
    return { status: 'break', seconds: settings.shortBreakLength * 60 };
  // A manually started next focus must start at the full focus duration, not break duration.
  return { status: settings.autoStartNext && (phase === 'break' || settings.disableBreak) ? 'running' : 'idle', seconds: settings.pomodoroLength * 60 };
}
