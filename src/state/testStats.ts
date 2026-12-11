// Test Mode maths and CSV export.
import type { TestRow } from "./storage";

/** Did the app's label agree with the tester's label? */
export function isMatch(row: TestRow): boolean | null {
  if (row.trueLabel === null) return null;
  if (row.trueLabel === "good") return row.appLabel === "good";
  if (row.trueLabel === "bad") return row.appLabel === "issue";
  return false; // fake rep or missed rep = the app got it wrong
}

export interface TestTally {
  detected: number;        // reps the app counted
  labelled: number;        // of those, how many the tester labelled good/bad
  matched: number;
  accuracy: number | null; // matched / labelled, as %
  falsePositives: number;  // app said bad, actually good
  falseNegatives: number;  // app said good, actually bad
  missed: number;          // real reps the app didn't count
  extra: number;           // fake reps the app counted
}

export function tally(rows: TestRow[]): TestTally {
  const counted = rows.filter((r) => r.appLabel !== "not_counted");
  const labelled = counted.filter((r) => r.trueLabel === "good" || r.trueLabel === "bad");
  const matched = labelled.filter((r) => isMatch(r)).length;
  return {
    detected: counted.length,
    labelled: labelled.length,
    matched,
    accuracy: labelled.length ? Math.round((matched / labelled.length) * 1000) / 10 : null,
    falsePositives: labelled.filter((r) => r.appLabel === "issue" && r.trueLabel === "good").length,
    falseNegatives: labelled.filter((r) => r.appLabel === "good" && r.trueLabel === "bad").length,
    missed: rows.filter((r) => r.trueLabel === "missed").length,
    extra: rows.filter((r) => r.trueLabel === "fake").length,
  };
}

const TRUE_LABEL_TEXT = { good: "good", bad: "bad", fake: "fake rep", missed: "real rep (missed)" } as const;

/** CSV columns: timestamp, exercise, rep #, app label, issues detected, true label, match yes/no */
export function toCsv(rows: TestRow[]): string {
  const header = ["timestamp", "exercise", "rep #", "app label", "issues detected", "true label", "match"];
  const lines = rows.map((r) => {
    const m = isMatch(r);
    return [
      r.timestamp,
      r.exercise,
      r.repNumber ?? "",
      r.appLabel === "not_counted" ? "not counted" : r.appLabel,
      r.issues.join("; "),
      r.trueLabel ? TRUE_LABEL_TEXT[r.trueLabel] : "",
      m === null ? "" : m ? "yes" : "no",
    ]
      .map(csvCell)
      .join(",");
  });
  return [header.join(","), ...lines].join("\n");
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(rows: TestRow[]) {
  const blob = new Blob([toCsv(rows)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `formfit-test-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
