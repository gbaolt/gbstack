# Fix root causes

Applies when you debug, or when a check fails.

- Reproduce the failure before you fix it, and confirm the reproduction passes after.
- Trace the symptom back to the first place the system went wrong, and fix it there.
- A guard, such as a null check, a `try`/`catch`, a retry, or a fallback, is a fix only when the state it handles is legitimate. Otherwise it hides the bug.
- If two fixes that rest on the same assumption both fail, stop. Write the assumption down and test it directly before you try a third fix.
- When the same mistake can happen elsewhere and a type or a shared function can rule it out cheaply, rule it out.
