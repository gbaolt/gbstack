function duration(event) {
  return Date.parse(event.end) - Date.parse(event.start);
}

// Returns the time during which at least `depth` of the intervals are open.
function coveredMs(events, depth = 1) {
  const edges = events
    .flatMap(({ start, end }) => [
      { at: Date.parse(start), change: 1 },
      { at: Date.parse(end), change: -1 },
    ])
    .sort((a, b) => a.at - b.at);

  let open = 0;
  let previous = 0;
  let total = 0;
  for (const { at, change } of edges) {
    if (open >= depth) total += at - previous;
    open += change;
    previous = at;
  }
  return total;
}

function describe(event) {
  const { spanId, kind, phase, owner, attempt, start } = event;
  return {
    spanId,
    kind,
    phase,
    owner,
    attempt,
    start,
    ...(event.check && { checkId: event.check.checkId }),
  };
}

function repeatedChecks(checks) {
  const groups = new Map();
  for (const { check } of checks) {
    const { checkId, revision, inputDigest } = check;
    const key = JSON.stringify([checkId, revision, inputDigest]);
    const group = groups.get(key) ?? { checkId, revision, inputDigest, runs: 0 };
    group.runs += 1;
    groups.set(key, group);
  }
  return [...groups.values()].filter(({ runs }) => runs > 1);
}

function summarizeRun(runId, events) {
  const run = events.find(({ kind }) => kind === "run");
  const spans = events.filter(({ kind }) => kind !== "run");
  const closed = spans.filter(({ end }) => end !== null);
  const missingEnds = events.filter(({ end }) => end === null);
  const ofKind = (list, kind) => list.filter((event) => event.kind === kind);
  const rework = spans.filter(({ kind, attempt }) => kind === "phase" && attempt > 1);

  return {
    runId,
    taskClass: events[0].taskClass,
    ...(run?.run ?? { workflow: null }),
    outcome: run?.outcome ?? null,
    complete: run !== undefined && missingEnds.length === 0,
    wallMs: run && run.end !== null ? duration(run) : null,
    elapsedMs: coveredMs(closed),
    humanWaitMs: coveredMs(ofKind(closed, "human-wait")),
    ciWaitMs: coveredMs(ofKind(closed, "ci-wait")),
    overlapMs: {
      agent: coveredMs(ofKind(closed, "agent"), 2),
      check: coveredMs(ofKind(closed, "check"), 2),
    },
    agentStarts: ofKind(spans, "agent").length,
    checkRuns: ofKind(spans, "check").length,
    repeatedChecks: repeatedChecks(ofKind(spans, "check")),
    reviewRounds: spans.filter(({ kind, phase }) => kind === "phase" && phase === "review").length,
    failures: events.filter(({ outcome }) => outcome === "fail").map(describe),
    rework: {
      phases: rework.length,
      elapsedMs: coveredMs(rework.filter(({ end }) => end !== null)),
    },
    missingEnds: missingEnds.map(describe),
  };
}

export function summarize({ events, problems }) {
  const runs = Map.groupBy(events, ({ runId }) => runId);
  return {
    runs: [...runs].map(([runId, runEvents]) => summarizeRun(runId, runEvents)),
    problems,
  };
}
