# Readable code

Applies to every line, and most of all when code is hard to trace.

- Name things for what they are in the domain, such as `invoiceTotal`, not `data2` or `result`. Name a function for what it returns or does.
- Keep one level of abstraction per function. A function that runs steps calls them. It does not also parse bytes.
- Count what a reader must hold in mind: layers, hidden state, and mutable variables in scope. Collapse wrappers with one caller, narrow the scope of mutable state, and prefer return values to mutation.
- Write direct, boring code. Use a plain call where metaprogramming, reflection, or a trick would also work.
- Put code in the module that owns its concept. Feature logic stays out of shared modules.
- Prefer early returns to nested conditionals.
- A comment explains a non-obvious why. If a comment explains what the code does, rename or restructure until it doesn't need to.
