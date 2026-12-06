# Deep abstractions

Applies when you want to extract, wrap, generalize, or add an interface.

Abstract when both of these hold:

- It names a real concept in the domain or the system, such as `Money`, `RetryPolicy`, or a repository for one aggregate.
- Its interface is much smaller than what it hides. Callers learn less than the implementation knows.

Do not abstract in these cases:

- The abstraction has one caller. Inline it.
- It serves a future you are guessing at.
- It only forwards or renames, like a pass-through wrapper.
- The duplication has two copies. Two copies cost less than the wrong abstraction. On the third real case, extract what the cases actually share.

A generic mechanism, such as a plugin system, a factory, or behavior driven by config, needs at least as many real users as the concepts it adds. When an existing abstraction no longer fits its callers, reshape it or inline it. Do not add a parameter to bend it.
