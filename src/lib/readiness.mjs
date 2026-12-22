export function readiness(stats) {
  const goals = [
    ["Registration", "Registration", 98],
    ["Sign in", "Sign in", 98],
    ["AI generation", "generate-", 95],
    ["Word preparation", "Word preparation", 98],
    ["PDF preparation", "PDF preparation", 98],
    ["Homepage under 2.5 s", "LCP ", 75],
    ["Mobile homepage under 2.5 s", "LCP mobile ", 75]
  ];
  return goals.map(([label,prefix,target]) => {
    const rows = stats.filter(row => row.feature.startsWith(prefix));
    const total = rows.reduce((n,row) => n + row.requests, 0);
    const success = rows.reduce((n,row) => n + row.good, 0);
    const rate = total ? 100 * success / total : null;
    return {label, target, total, rate, met:rate !== null && rate >= target};
  });
}
