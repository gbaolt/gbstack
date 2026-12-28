// Decides which tasks can start, pause, or deliver. references/dependencies.md documents the ledger.
import { isDeepStrictEqual } from "node:util";

const NEEDS = ["contract", "behavior"];
const STATUSES = ["contract-ready", "done", "blocked", "needs-decision", "review-pending"];
const OUTCOMES = ["pass", "fail", "stale", "inconclusive", "not-applicable"];
const CONFIDENCES = ["high", "medium", "low"];
const ACTIONS = ["launch", "pause", "resume", "integrate"];
const REVISION = /^[0-9a-f]{40}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isCount(value) {
  return Number.isInteger(value) && value > 0;
}

function matches(value, pattern) {
  return typeof value === "string" && pattern.test(value);
}

function isUnique(values) {
  return new Set(values).size === values.length;
}

function isContract(value) {
  return isCount(value?.contractRevision) && matches(value.inputDigest, DIGEST);
}

function isUsedContract(value) {
  return isContract(value) && matches(value.head, REVISION) && typeof value.live === "boolean";
}

function checkIssues(check) {
  if (!isText(check?.checkId)) return ["each check needs a checkId"];
  const issues = [];
  for (const field of ["owner", "command"]) {
    if (!isText(check[field])) issues.push(`${check.checkId}: ${field} must be text`);
  }
  if (!matches(check.revision, REVISION)) issues.push(`${check.checkId}: revision must be a full commit SHA`);
  if (!matches(check.inputDigest, DIGEST)) issues.push(`${check.checkId}: inputDigest must be a sha256 digest`);
  if (!OUTCOMES.includes(check.outcome)) {
    issues.push(`${check.checkId}: outcome must be one of ${OUTCOMES.join(", ")}`);
  }
  if (["pass", "fail"].includes(check.outcome) && !isText(check.evidencePath)) {
    issues.push(`${check.checkId}: a pass or a fail needs an evidencePath`);
  }
  return issues;
}

function callbackIssues(callback, tasks) {
  if (!tasks.includes(callback?.task)) return ["task must name a task in the ledger"];
  const issues = [];
  if (!isCount(callback.sequence)) issues.push("sequence must be a positive integer");
  if (!STATUSES.includes(callback.status)) issues.push(`status must be one of ${STATUSES.join(", ")}`);
  if (!isText(callback.branch)) issues.push("branch must be text");
  if (!matches(callback.head, REVISION)) issues.push("head must be a full commit SHA");
  if (callback.inputDigest !== null && !matches(callback.inputDigest, DIGEST)) {
    issues.push("inputDigest must be null or a sha256 digest");
  }
  if (callback.contract !== null && !isContract(callback.contract)) {
    issues.push("contract must be null or have a contractRevision and an inputDigest");
  }
  if (!isObject(callback.contracts) || !Object.values(callback.contracts).every(isUsedContract)) {
    issues.push("contracts must map each producer to a contractRevision, an inputDigest, a head, and live");
  }
  if (!isObject(callback.reviews) || !Object.values(callback.reviews).every((value) => OUTCOMES.includes(value))) {
    issues.push("reviews must map each review to an outcome");
  }
  if (!CONFIDENCES.includes(callback.confidence)) {
    issues.push(`confidence must be one of ${CONFIDENCES.join(", ")}`);
  }
  if (!Array.isArray(callback.checks)) {
    issues.push("checks must be a list");
  } else {
    issues.push(...callback.checks.flatMap(checkIssues));
    if (!isUnique(callback.checks.map((check) => check?.checkId))) issues.push("a checkId appears twice");
  }
  return issues;
}

function dependencyIssues(dependency, tasks) {
  const { producer, consumer, contractRevision, acceptanceChecks, needs } = dependency ?? {};
  const issues = [];
  if (!tasks.includes(producer) || !tasks.includes(consumer)) {
    issues.push("producer and consumer must name tasks in the ledger");
  }
  if (!isCount(contractRevision)) issues.push("contractRevision must be a positive integer");
  if (!Array.isArray(acceptanceChecks) || acceptanceChecks.length === 0 || !acceptanceChecks.every(isText)) {
    issues.push("acceptanceChecks must list at least one check ID");
  }
  if (!NEEDS.includes(needs)) issues.push(`needs must be one of ${NEEDS.join(", ")}`);
  return issues;
}

// Removes the dependencies whose producer waits for nothing. Only a cycle leaves a remainder.
function hasCycle(dependencies) {
  let remaining = dependencies;
  for (;;) {
    const waiting = remaining.filter(({ producer }) =>
      remaining.some(({ consumer }) => consumer === producer)
    );
    if (waiting.length === remaining.length) return waiting.length > 0;
    remaining = waiting;
  }
}

function assertLedger(ledger) {
  for (const field of ["tasks", "dependencies", "callbacks", "sent", "merged"]) {
    if (!Array.isArray(ledger?.[field])) throw new Error(`the ledger is invalid: ${field} must be a list`);
  }
  const { tasks, dependencies, callbacks, sent, merged } = ledger;
  const issues = [];
  if (!tasks.every(isText) || !isUnique(tasks)) issues.push("tasks must be unique task IDs");
  if (!merged.every((task) => tasks.includes(task))) issues.push("merged must name tasks in the ledger");

  const label = (name, list) => list.map((issue) => `${name}: ${issue}`);
  dependencies.forEach((dependency, index) => {
    issues.push(...label(`dependencies[${index}]`, dependencyIssues(dependency, tasks)));
  });
  callbacks.forEach((callback, index) => {
    issues.push(...label(`callbacks[${index}]`, callbackIssues(callback, tasks)));
  });
  sent.forEach((action, index) => {
    const needsContracts = ACTIONS.includes(action?.type) && action.type !== "pause";
    if (!ACTIONS.includes(action?.type) || !tasks.includes(action.task)) {
      issues.push(`sent[${index}]: copy an action from the output without changes`);
    } else if (needsContracts && !isObject(action.contracts)) {
      issues.push(`sent[${index}]: ${action.type} needs contracts`);
    }
  });
  if (issues.length > 0) throw new Error(`the ledger is invalid: ${issues.join("; ")}`);

  if (!isUnique(dependencies.map(({ producer, consumer }) => JSON.stringify([producer, consumer])))) {
    issues.push("a producer and a consumer can share only one dependency");
  }
  if (hasCycle(dependencies)) issues.push("the dependencies form a cycle");
  callbacks.forEach((callback, index) => {
    const conflicts = callbacks
      .slice(0, index)
      .some(
        (earlier) =>
          earlier.task === callback.task &&
          earlier.sequence === callback.sequence &&
          !isDeepStrictEqual(earlier, callback)
      );
    if (conflicts) {
      issues.push(`${callback.task} sent two different callbacks with sequence ${callback.sequence}`);
    }
  });
  if (issues.length > 0) throw new Error(`the ledger is invalid: ${issues.join("; ")}`);
}

function sameContract(left, right) {
  return left?.contractRevision === right?.contractRevision && left?.inputDigest === right?.inputDigest;
}

function isAccepted({ status, confidence, reviews, inputDigest }) {
  const cleanReviews = reviews.code === "pass" && ["pass", "not-applicable"].includes(reviews.ui);
  return status === "done" && confidence === "high" && cleanReviews && inputDigest !== null;
}

/** Returns the actions that are due, the state of each dependency, and what blocks each delivery. */
export function nextStep(ledger) {
  assertLedger(ledger);
  const { tasks, dependencies, callbacks, sent, merged } = ledger;

  // Callbacks can arrive late or twice, so the sequence decides which one is current.
  const reports = new Map(
    tasks.map((task) => [
      task,
      callbacks.filter((callback) => callback.task === task).sort((a, b) => b.sequence - a.sequence),
    ])
  );
  const producersOf = (task) => dependencies.filter(({ consumer }) => consumer === task);
  const publication = (producer) => reports.get(producer).find(({ contract }) => contract !== null);

  function contractBlocker({ producer, contractRevision, acceptanceChecks }) {
    const contract = publication(producer)?.contract;
    if (!contract) return `${producer} has not published a contract`;
    if (contract.contractRevision !== contractRevision) {
      return `${producer} published contract revision ${contract.contractRevision}, and revision ${contractRevision} is approved`;
    }
    const reused = reports
      .get(producer)
      .some(
        (report) =>
          report.contract?.contractRevision === contractRevision && !sameContract(report.contract, contract)
      );
    if (reused) return `${producer} changed contract revision ${contractRevision} without a new number`;

    const results = reports.get(producer).flatMap(({ checks }) => checks);
    const missing = acceptanceChecks.filter((checkId) => {
      const newest = results.find(
        (check) => check.checkId === checkId && check.inputDigest === contract.inputDigest
      );
      return newest?.outcome !== "pass";
    });
    return missing.length > 0 ? `${producer} has no pass for ${missing.join(", ")}` : null;
  }

  function integrationBlocker({ producer, consumer }) {
    if (!isDeliverable(producer)) return `${producer} is not ready to deliver`;
    const report = reports.get(consumer)[0];
    // The coordinator checks ancestry only for a done callback, and records a failed check as blocked.
    if (report?.status !== "done") return `${consumer} has not reported a result that contains ${producer}`;
    const current = publication(producer);
    const used = report.contracts[producer];
    if (!sameContract(used, current.contract) || used.head !== current.head) {
      return `the result does not use ${producer} at ${current.head}`;
    }
    // The producer can deliver the commit that it published, so an equal head does not prove integration.
    if (!used.live) return `the result used only the types and fixtures of ${producer}`;
    const checkId = `verify:integration-${producer}`;
    const check = report.checks.find((entry) => entry.checkId === checkId);
    const fresh = check?.outcome === "pass" && check.inputDigest === report.inputDigest;
    return fresh ? null : `${checkId} has no pass for the delivered candidate`;
  }

  const blockersByTask = new Map();
  function deliveryBlockers(task) {
    if (!blockersByTask.has(task)) {
      const report = reports.get(task)[0];
      const blockers = [];
      if (!report) {
        blockers.push("no callback");
      } else {
        if (!isAccepted(report)) {
          blockers.push("the newest callback is not done with high confidence, clean reviews, and an inputDigest");
        }
        const consumed = dependencies.filter(({ producer }) => producer === task);
        if (consumed.length > 0 && report.contract === null) {
          blockers.push("the newest callback does not repeat the contract");
        }
        blockers.push(...consumed.map(contractBlocker), ...producersOf(task).map(integrationBlocker));
      }
      blockersByTask.set(task, [...new Set(blockers.filter(Boolean))]);
    }
    return blockersByTask.get(task);
  }

  function isDeliverable(task) {
    return deliveryBlockers(task).length === 0;
  }

  // Returns why the consumer cannot work against this dependency, or null when it can.
  function startBlocker(dependency) {
    const blocker = contractBlocker(dependency);
    if (blocker || dependency.needs === "contract" || isDeliverable(dependency.producer)) return blocker;
    return `${dependency.producer} has not delivered the behavior`;
  }

  function currentContracts(task) {
    return Object.fromEntries(
      producersOf(task).map(({ producer }) => {
        const { contract, branch, head } = publication(producer);
        const { contractRevision, inputDigest } = contract;
        return [producer, { contractRevision, inputDigest, branch, head, live: isDeliverable(producer) }];
      })
    );
  }

  const sentTo = (task) => sent.filter((action) => action.task === task);
  const isLaunched = (task) => sentTo(task).some(({ type }) => type === "launch");
  // The contracts that the thread last received from the coordinator.
  const knownContracts = (task) => sentTo(task).findLast(({ contracts }) => contracts)?.contracts ?? {};

  function dueAction(task) {
    if (merged.includes(task)) return null;
    const blockers = producersOf(task).map(startBlocker).filter(Boolean);
    const paused = sentTo(task).at(-1)?.type === "pause";
    if (blockers.length > 0) {
      return isLaunched(task) && !paused ? { type: "pause", task, reasons: blockers } : null;
    }

    const contracts = currentContracts(task);
    if (!isLaunched(task)) {
      const stackOn = Object.entries(contracts)
        .filter(([producer]) => !merged.includes(producer))
        .map(([, { branch }]) => branch);
      return { type: "launch", task, stackOn, contracts };
    }

    const known = knownContracts(task);
    const entries = Object.entries(contracts);
    if (paused || entries.some(([producer, contract]) => !sameContract(known[producer], contract))) {
      return { type: "resume", task, contracts };
    }
    const newlyLive = entries.some(
      ([producer, { live, head }]) => live && !(known[producer].live && known[producer].head === head)
    );
    return newlyLive ? { type: "integrate", task, contracts } : null;
  }

  function dependencyState(dependency) {
    const { producer, consumer } = dependency;
    const blocker = startBlocker(dependency);
    if (isLaunched(consumer)) {
      const known = knownContracts(consumer)[producer];
      if (blocker || !sameContract(known, publication(producer).contract)) return "stale";
    }
    if (blocker) return "blocked";
    return integrationBlocker(dependency) ? "ready" : "integrated";
  }

  return {
    actions: tasks.map(dueAction).filter(Boolean),
    dependencies: dependencies.map((dependency) => ({ ...dependency, state: dependencyState(dependency) })),
    tasks: tasks.map((task) => ({
      task,
      deliverable: isDeliverable(task),
      autoMergeAllowed:
        isDeliverable(task) &&
        !merged.includes(task) &&
        producersOf(task).every(({ producer }) => merged.includes(producer)),
      blockers: deliveryBlockers(task),
    })),
  };
}
