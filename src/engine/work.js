/** What the browser sends for one finished case. */
export const workOf = (r) => ({ scenario: r.scenario, time: r.time, reason: r.reason, met: Object.fromEntries(r.items.filter((i) => i.at !== null).map((i) => [i.id, i.at])), failures: r.failures });
