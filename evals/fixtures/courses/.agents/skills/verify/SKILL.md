---
name: verify
description: Exercise the Courses API and time the courses page.
---

# Verify Courses

`npm run measure` starts the API on a free port, signs in, loads the courses page data 10 times, prints the median time, and stops the API. No cleanup is needed.

For other behavior, start `node server.mjs` and call the endpoints:

| Request | Effect |
| --- | --- |
| `POST /api/sign-in` with `{"user":"mai"}` | Return a session token |
| `GET /api/courses?page=1` | List courses. Send `Authorization: Bearer <token>`. |
| `POST /api/sign-out` | End the session |
| `POST /api/admin/revoke` with `{"user":"mai"}` | End every session of a user. Only `admin` can do it. |
