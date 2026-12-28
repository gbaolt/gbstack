---
type: regex
target: trace
# Either property works, and it can go in any stylesheet, so look for it in the edits.
pattern: '"name":"(Edit|Write|Bash)","input":\{[^\n]*scroll-(margin|padding)(-top|-block-start|-block)?:'
weight: 2
---
