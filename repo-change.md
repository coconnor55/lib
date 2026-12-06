# Repo change: version rule

Core rule 15 says a repo with no version does not get one. `lib` is the exception, by the owner's direction.

- `lib` has one version: `package.json` `version`. This is the only version owner.
- You set `x` and `y`. Each shipped change bumps `z` by 1.
- Each release gets a git tag named `v<version>`, for example `v0.1.0`. A tag never moves. Do not force-push or retag.
- Consumers pin the tag: `npm i github:coconnor55/lib#v<version>`.
- Any change to the logger is a shipped change, so it bumps `lib`'s version.
