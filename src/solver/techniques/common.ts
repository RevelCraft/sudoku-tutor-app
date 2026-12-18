import type { CheckResult, Instance, TechniqueId } from '../types';

export const pass = (technique: TechniqueId, instance: Instance): CheckResult => ({
  ok: true, technique, failures: [], instance, score: 1,
  note: instance.elims.length || instance.places.length ? undefined
    : 'The pattern holds, but it removes no candidates on this board.',
});

export const fail = (technique: TechniqueId, failures: string[], score: number): CheckResult => ({
  ok: false, technique, failures, score: Math.max(0, Math.min(0.99, score)),
});

/** Pick the most useful result among attempts: a pass with eliminations, else any pass, else the closest failure. */
export function best(results: CheckResult[], technique: TechniqueId, none: string): CheckResult {
  const passes = results.filter((r) => r.ok);
  if (passes.length) return passes.find((r) => !r.note) ?? passes[0];
  if (!results.length) return fail(technique, [none], 0);
  return results.reduce((a, b) => (b.score > a.score ? b : a));
}

export function selectCount(technique: TechniqueId, name: string, cells: number[], n: number): CheckResult | null {
  if (cells.length === n) return null;
  return fail(technique, [`A ${name} uses exactly ${n} ${n === 1 ? 'cell' : 'cells'}. You selected ${cells.length}.`], 0);
}
