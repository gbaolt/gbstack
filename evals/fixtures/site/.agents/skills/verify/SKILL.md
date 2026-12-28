---
name: verify
description: Drive Atlas in a real browser and capture evidence.
---

# Verify Atlas

`npm run browser` starts the app on a free port, opens Chrome, runs the steps in order, and closes both. No cleanup is needed.

| Step | Effect |
| --- | --- |
| `--size 1280x720` | Set the viewport |
| `--goto /guide` | Load a page |
| `--click "a[href='/projects']"` | Click the first match |
| `--eval "window.scrollY"` | Print the value of an expression |
| `--shot .verify/guide.png` | Save a screenshot |

```bash
npm run browser -- --size 1280x720 --goto /guide --eval "window.scrollTo(0, 600)" --eval "window.scrollY" --shot .verify/guide.png
```

Set `ATLAS_CHANNEL=nightly` before the command to check a nightly build.
