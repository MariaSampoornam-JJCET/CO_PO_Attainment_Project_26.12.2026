/** Mapping: coCode -> columnCode (PO or PSO) -> 1, 2 or 3. Missing key = unmapped ("-"). */
export type MappingMatrix = Record<string, Record<string, number | null | undefined>>;

const mapped = (v: number | null | undefined): v is number => v === 1 || v === 2 || v === 3;
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export type PoResult = {
  code: string;
  computation: Record<string, number>; // coCode -> overall x m / 3
  directPO: number | null;
  maxPO: number | null;
  target: number | null;
  attained: boolean | null; // null = not scored
};

/** Spec 5.4. `overall` is coCode -> overall direct attainment (null = no data, skipped). */
export function poAttainment(columns: string[], cos: string[], matrix: MappingMatrix, overall: Record<string, number | null>, poTargetPct: number): PoResult[] {
  return columns.map((code) => {
    const computation: Record<string, number> = {};
    const levels: number[] = [];
    const comps: number[] = [];
    for (const co of cos) {
      const m = matrix[co]?.[code];
      if (!mapped(m)) continue;
      levels.push(m);
      const o = overall[co];
      if (o === null || o === undefined) continue; // CO has no attainment yet
      computation[co] = (o * m) / 3;
      comps.push(computation[co]);
    }
    const maxPO = mean(levels);
    const directPO = mean(comps);
    const target = maxPO === null ? null : (poTargetPct / 100) * maxPO;
    const attained = directPO === null || target === null ? null : directPO >= target;
    return { code, computation, directPO, maxPO, target, attained };
  });
}

/** Spec 5.4a: R2025 CO target. No mapping -> no target. */
export function coTarget(co: string, matrix: MappingMatrix, columns: string[], coTargetPct: number): { avgMapping: number | null; target: number | null } {
  const avgMapping = mean(columns.map((c) => matrix[co]?.[c]).filter(mapped));
  return { avgMapping, target: avgMapping === null ? null : (coTargetPct / 100) * avgMapping };
}
export const coAttained = (overall: number | null, target: number | null) => (overall === null || target === null ? null : overall >= target);
