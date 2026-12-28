// Scores the aiming test in aim.html. A trial is { pointer, round, dot, ms, misses }; every round is done once with every pointer.

const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

export const typical = (trials, pointer) => Math.exp(mean(trials.filter(t => t.pointer === pointer).map(t => Math.log(t.ms))));
export const misses = (trials, pointer) => trials.filter(t => t.pointer === pointer).reduce((sum, t) => sum + t.misses, 0);

// How much longer a click takes with `pointer` than with the arrow, in percent, with the 95% range for six rounds.
// The range comes from how much the rounds disagree. Clicks in one round share its luck, so counting each click would look too sure.
export function slower(trials, pointer) {
  const log = (name, round) => mean(trials.filter(t => t.pointer === name && t.round === round).map(t => Math.log(t.ms)));
  const rounds = [...new Set(trials.map(t => t.round))].map(round => log(pointer, round) - log('arrow', round)), middle = mean(rounds);
  const reach = 2.571 * Math.sqrt(rounds.reduce((sum, r) => sum + (r - middle) ** 2, 0) / 5 / 6);          // Student's t for 6 rounds
  const percent = x => (Math.exp(x) - 1) * 100;
  return { percent: percent(middle), low: percent(middle - reach), high: percent(middle + reach) };
}
