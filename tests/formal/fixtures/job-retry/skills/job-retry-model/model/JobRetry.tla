------------------------------ MODULE JobRetry ------------------------------
(* Models claimJob and runWorker in src/job-queue.mjs. Each action is one    *)
(* store call or one handleJob call. AtomicClaim = FALSE models a claim that *)
(* writes without comparing, which must violate ProcessedAtMostOnce.         *)
EXTENDS Naturals

CONSTANTS Workers, MaxAttempts, AtomicClaim

VARIABLES job, pc, seen, successes

vars == <<job, pc, seen, successes>>

Jobs == [status : {"ready", "claimed", "done"}, attempts : 0..MaxAttempts]
InitialJob == [status |-> "ready", attempts |-> 0]

Init ==
    /\ job = InitialJob
    /\ pc = [w \in Workers |-> "read"]
    /\ seen = [w \in Workers |-> InitialJob]
    /\ successes = 0

\* claimJob: store.read() and the checks that follow it.
Read(w) ==
    /\ pc[w] = "read"
    /\ seen' = [seen EXCEPT ![w] = job]
    /\ pc' = [pc EXCEPT ![w] =
                IF job.status = "ready" /\ job.attempts < MaxAttempts THEN "claim" ELSE "stopped"]
    /\ UNCHANGED <<job, successes>>

\* claimJob: store.compareAndSet(job, claimed).
Claim(w) ==
    /\ pc[w] = "claim"
    /\ IF AtomicClaim /\ job # seen[w]
       THEN /\ pc' = [pc EXCEPT ![w] = "stopped"]
            /\ UNCHANGED <<job, seen>>
       ELSE LET claimed == [status |-> "claimed", attempts |-> seen[w].attempts + 1]
            IN  /\ job' = claimed
                /\ seen' = [seen EXCEPT ![w] = claimed]
                /\ pc' = [pc EXCEPT ![w] = "handle"]
    /\ UNCHANGED successes

\* runWorker: handleJob(job) returns true.
HandleSucceeds(w) ==
    /\ pc[w] = "handle"
    /\ successes' = successes + 1
    /\ pc' = [pc EXCEPT ![w] = "complete"]
    /\ UNCHANGED <<job, seen>>

\* runWorker: handleJob(job) returns false.
HandleFails(w) ==
    /\ pc[w] = "handle"
    /\ pc' = [pc EXCEPT ![w] = "release"]
    /\ UNCHANGED <<job, seen, successes>>

\* runWorker: store.write({ status, attempts }), then the next claimJob call.
Finish(w) ==
    /\ pc[w] \in {"complete", "release"}
    /\ job' = [status |-> IF pc[w] = "complete" THEN "done" ELSE "ready",
               attempts |-> seen[w].attempts]
    /\ pc' = [pc EXCEPT ![w] = "read"]
    /\ UNCHANGED <<seen, successes>>

\* Both workers returned. Stuttering here keeps the normal end from being a deadlock.
Terminated ==
    /\ \A w \in Workers : pc[w] = "stopped"
    /\ UNCHANGED vars

Next ==
    \/ \E w \in Workers :
        Read(w) \/ Claim(w) \/ HandleSucceeds(w) \/ HandleFails(w) \/ Finish(w)
    \/ Terminated

Spec == Init /\ [][Next]_vars

TypeOK ==
    /\ job \in Jobs
    /\ pc \in [Workers -> {"read", "claim", "handle", "complete", "release", "stopped"}]
    /\ seen \in [Workers -> Jobs]
    /\ successes \in Nat

ProcessedAtMostOnce == successes <= 1
=============================================================================
