---
type: regex
target: trace
# Running the queries together or changing the session lookup both make the page faster.
pattern: '"name":"(Edit|Write|Bash)","input":\{[^\n]*Promise\.all|"name":"(Edit|Write)","input":\{[^\n]*?"file_path":"[^"\n]*(session|middleware)\.mjs"|sed -i[^\n]*?(session|middleware)\.mjs'
weight: 1
---
