import { CpModel, CpSat, LinearExpr, type BoolVar } from "cp-sat-wasm";

type Candidate = { profileId: string; workload: number; alreadyServingThatDay: boolean; preferred?: boolean };
export type OpenPosition = {
  id: string; startsAt: string; day: string; massId: string;
  helpsMinimum: boolean; clergy: boolean; thurifer?: boolean; candidates: Candidate[];
};

let solving = false;

export async function proposeAssignments(positions: OpenPosition[]) {
  if (positions.length > 400 || positions.reduce((sum, position) => sum + position.candidates.length, 0) > 18000) {
    throw new Error("The solver request is too large. Choose a smaller date range.");
  }
  if (!positions.some((position) => position.candidates.length)) return { assignments: [], status: "OPTIMAL" };
  if (solving) throw new Error("A scheduling proposal is already running. Try again shortly.");
  solving = true;
  try {
    const model = new CpModel();
    const options = positions.flatMap((position) => position.candidates.map((candidate) => ({
      position, candidate, chosen: model.newBoolVar(),
    })));
    // Start CP-SAT from the same constrained-first assignment policy used
    // as the baseline for comparison and for a solver reaching its time limit.
    const occupied = new Set<string>();
    const servedDays = new Set<string>();
    const added = new Map<string, number>();
    const baseline = new Set<BoolVar>();
    const instantKey = (option: typeof options[number]) => JSON.stringify([option.candidate.profileId, option.position.startsAt]);
    const dayKey = (option: typeof options[number]) => JSON.stringify([option.candidate.profileId, option.position.day]);
    const byPosition = new Map<string, typeof options>();
    for (const option of options) {
      const choices = byPosition.get(option.position.id);
      if (choices) choices.push(option);
      else byPosition.set(option.position.id, [option]);
    }
    const rank = (option: typeof options[number]) => option.candidate.workload + (added.get(option.candidate.profileId) ?? 0) +
      (option.candidate.alreadyServingThatDay || servedDays.has(dayKey(option)) ? positions.length : 0) - Number(option.candidate.preferred ?? false);
    for (const position of [...positions].sort((a, b) => a.startsAt.localeCompare(b.startsAt) ||
        a.candidates.length - b.candidates.length || Number(b.thurifer ?? false) - Number(a.thurifer ?? false))) {
      const choices = byPosition.get(position.id) ?? [];
      const choice = choices.filter((option) => !occupied.has(instantKey(option)))
        .sort((a, b) => rank(a) - rank(b) || a.candidate.profileId.localeCompare(b.candidate.profileId))[0];
      if (!choice) continue;
      baseline.add(choice.chosen);
      occupied.add(instantKey(choice));
      servedDays.add(dayKey(choice));
      added.set(choice.candidate.profileId, (added.get(choice.candidate.profileId) ?? 0) + 1);
    }
    const hintCount = (vars: BoolVar[]) => vars.filter((variable) => baseline.has(variable)).length;
    let baselineScore = 0;
    const bySlot = new Map<string, BoolVar[]>();
    const byInstant = new Map<string, BoolVar[]>();
    const byDay = new Map<string, BoolVar[]>();
    const byMinimum = new Map<string, BoolVar[]>();
    const byPerson = new Map<string, BoolVar[]>();
    const workloads = new Map<string, number>();
    const optionsObjective = [];

    const group = (groups: Map<string, BoolVar[]>, key: string, item: BoolVar) => {
      const members = groups.get(key);
      if (members) members.push(item);
      else groups.set(key, [item]);
    };

    const n = positions.length;
    // Bound each lower-tier objective so it cannot outweigh one higher-tier improvement.
    const maxLoad = Math.max(...options.map(({ candidate }) => candidate.workload));
    const thuriferWeight = n * (2 * maxLoad + 5 * n + 4) + 1;
    const coverageWeight = thuriferWeight * (n + 1);
    const ordinaryWeight = coverageWeight * (n + 1);
    const minimumWeight = ordinaryWeight * (n + 1);
    for (const { position, candidate, chosen } of options) {
      group(bySlot, position.id, chosen);
      group(byInstant, JSON.stringify([candidate.profileId, position.startsAt]), chosen);
      group(byDay, JSON.stringify([candidate.profileId, position.day]), chosen);
      group(byPerson, candidate.profileId, chosen);
      workloads.set(candidate.profileId, candidate.workload);
      if (position.helpsMinimum) group(byMinimum, position.massId, chosen);
      const weight = (position.clergy ? coverageWeight : ordinaryWeight) + (position.thurifer ? thuriferWeight : 0) - (candidate.alreadyServingThatDay ? n : 0);
      const preferenceBonus = Number(candidate.preferred ?? false);
      model.addHint(chosen, Number(baseline.has(chosen)));
      optionsObjective.push(chosen.times(weight + preferenceBonus));
      if (baseline.has(chosen)) baselineScore += weight + preferenceBonus;
    }
    for (const vars of [...bySlot.values(), ...byInstant.values()]) model.addAtMostOne(vars);
    for (const vars of byMinimum.values()) {
      const met = model.newBoolVar();
      model.add(LinearExpr.from(LinearExpr.sum(vars)).ge(met));
      const hint = Number(hintCount(vars) > 0);
      model.addHint(met, hint);
      baselineScore += hint * minimumWeight;
      optionsObjective.push(met.times(minimumWeight));
    }
    for (const vars of byDay.values()) {
      const extra = model.newIntVar(0, Math.min(n, vars.length));
      model.add(LinearExpr.from(LinearExpr.sum(vars)).minus(extra).le(1));
      const hint = Math.max(0, hintCount(vars) - 1);
      model.addHint(extra, hint);
      baselineScore -= hint * n;
      optionsObjective.push(extra.times(-n));
    }
    for (const [id, vars] of byPerson) {
      const count = model.newIntVar(0, Math.min(n, vars.length));
      model.addEquality(count, LinearExpr.sum(vars));
      // A convex workload penalty encourages spreading new assignments among eligible people.
      const square = model.newIntVar(0, n * n);
      model.addMultiplicationEquality(square, [count, count]);
      const hint = hintCount(vars);
      const workload = workloads.get(id)!;
      model.addHint(count, hint);
      model.addHint(square, hint * hint);
      baselineScore -= 2 * workload * hint + hint * hint;
      optionsObjective.push(count.times(-2 * workload), square.times(-1));
    }
    model.maximize(LinearExpr.sum(optionsObjective));
    const result = await CpSat.solve(model, { numWorkers: 1, executor: "worker", randomSeed: 1, maxTimeInSeconds: 8 });
    const useSolver = result.hasSolution && Number(result.objectiveValue) >= baselineScore;
    return {
      status: useSolver ? String(result.status) : "BASELINE",
      assignments: options.filter(({ chosen }) => useSolver ? Number(result.value(chosen)) === 1 : baseline.has(chosen))
        .map(({ position, candidate }) => ({ slotId: position.id, profileId: candidate.profileId })),
    };
  } finally {
    solving = false;
  }
}
