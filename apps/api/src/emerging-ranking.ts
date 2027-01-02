export const initialConfidence = { minimum: 3, fraction: 0.5, ageDays: 7 };

export function confidenceThreshold(
  counts: number[],
  policy: Pick<typeof initialConfidence, "minimum" | "fraction"> = initialConfidence
) {
  const reviewed = counts.filter((count) => count > 0);
  const average = reviewed.length
    ? reviewed.reduce((sum, count) => sum + count, 0) / reviewed.length
    : 0;
  return Math.max(policy.minimum, Math.ceil(policy.fraction * average));
}

type Confidence = {
  startedAt: Date | null;
  count: number;
  ageChecked: boolean;
  established: boolean;
};

export function advanceConfidence(
  previous: Confidence,
  count: number,
  threshold: number,
  now: Date,
  ageDays = initialConfidence.ageDays
): Confidence {
  if (count === 0 && (previous.count > 0 || previous.startedAt === null))
    return { startedAt: null, count, ageChecked: false, established: false };
  const startedAt = previous.startedAt ?? now;
  const ageChecked = now.getTime() - startedAt.getTime() >= ageDays * 86_400_000;
  const canGraduate = !previous.ageChecked || count > previous.count;
  return {
    startedAt,
    ageChecked,
    count,
    established: previous.established || (canGraduate && ageChecked && count >= threshold)
  };
}
