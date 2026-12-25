export const MAX_ATTEMPTS = 2;

/** Each store method is one atomic step. A job is `{ status, attempts }`. */
export async function claimJob(store) {
  const job = await store.read();
  if (job.status !== "ready" || job.attempts >= MAX_ATTEMPTS) return null;

  // Defect: another worker can claim the job between the read and this write.
  const claimed = { status: "claimed", attempts: job.attempts + 1 };
  await store.write(claimed);
  return claimed;
}

export async function runWorker(store, handleJob) {
  for (let job = await claimJob(store); job; job = await claimJob(store)) {
    const succeeded = await handleJob(job);
    await store.write({ status: succeeded ? "done" : "ready", attempts: job.attempts });
  }
}
