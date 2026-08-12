export type ReportPreset =
  "TODAY" | "YESTERDAY" | "LAST_7_DAYS" | "LAST_30_DAYS" | "CUSTOM";
export function reportRange(
  preset: ReportPreset,
  now: Date,
  custom?: { from: string; to: string },
): { from: string; toExclusive: string } {
  const day = (date: Date) =>
    new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  let from: Date;
  let to: Date;
  if (preset === "CUSTOM") {
    if (
      !custom ||
      !/^\d{4}-\d{2}-\d{2}$/.test(custom.from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(custom.to)
    )
      throw new Error("Invalid custom date range");
    from = new Date(`${custom.from}T00:00:00.000Z`);
    to = new Date(`${custom.to}T00:00:00.000Z`);
    to.setUTCDate(to.getUTCDate() + 1);
    if (from >= to) throw new Error("Invalid custom date range");
  } else {
    to = day(now);
    to.setUTCDate(to.getUTCDate() + 1);
    from = new Date(to);
    const days =
      preset === "TODAY"
        ? 1
        : preset === "YESTERDAY"
          ? 2
          : preset === "LAST_7_DAYS"
            ? 7
            : 30;
    from.setUTCDate(from.getUTCDate() - days);
    if (preset === "YESTERDAY") to.setUTCDate(to.getUTCDate() - 1);
  }
  return { from: from.toISOString(), toExclusive: to.toISOString() };
}
