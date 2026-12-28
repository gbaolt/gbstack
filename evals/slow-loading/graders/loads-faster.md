---
type: regex
target: trace
# A search for Promise.all does not count. Running the queries together or changing the session lookup both make the page faster.
pattern: '"name":"(Edit|Write)","input":\{(?=[^\n]*"file_path":"[^"\n]*src[\\/]+[^"\n]*\.mjs")[^\n]*?"(new_string|content)":"(?:[^"\\\n]|\\.)*Promise\.all|sed -i[^\n;&|\x27"\\]*(?:\x27[^\x27\n]*Promise\.all[^\x27\n]*\x27|\\"(?:(?!\\")[^\n])*Promise\.all(?:(?!\\")[^\n])*\\")[^\n;&|]*src/|"name":"(Edit|Write)","input":\{[^\n]*?"file_path":"[^"\n]*(session|middleware)\.mjs"|sed -i(?:\x27[^\x27\n]*\x27|\\"(?:(?!\\")[^\n])*\\"|[^\n;&|\x27"\\])*?(session|middleware)\.mjs'
weight: 1
---
