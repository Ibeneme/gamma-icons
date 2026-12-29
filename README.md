# tonal-icons-react

SVG icons for React in four styles: outline, solid, duotone and gradient. Typed, tree-shakeable, no runtime dependencies. Works with Next.js App Router, Vite and Remix.

On React Native, use [`tonal-icons-react-native`](https://github.com/Ibeneme/tonal-icons-react-native). It has the same icon names and nearly the same props.

```bash
npm install tonal-icons-react
```

```tsx
import { Bell, Heart, Home, IconProvider } from 'tonal-icons-react';

<Home />
<Home size={32} className="text-blue-500" />
<Heart variant="solid" color="crimson" />
<Bell variant="duotone" secondaryColor="orange" secondaryOpacity={0.4} />
<Home gradient={{ colors: ['#f0f', '#0ff'], angle: 90, applyTo: 'both' }} />

<IconProvider value={{ size: 20, strokeWidth: 1.5, variant: 'duotone' }}>
  <App />
</IconProvider>
```

**Icons:** `ArrowRight` `Bell` `Check` `Heart` `Home` `Lock` `Mail` `Moon` `Plus` `Search` `Settings` `Star` `Sun` `Trash` `User` `X`

## Props

| Prop | Default | Notes |
| --- | --- | --- |
| `size` | `24` | Number or CSS length such as `"2rem"` |
| `color` | `currentColor` | Follows CSS and Tailwind text colours |
| `variant` | `outline` | `outline`, `solid`, `duotone`, `gradient` |
| `strokeWidth` | `2` | |
| `absoluteStrokeWidth` | `false` | Same thickness on screen at every size |
| `strokeLinecap`, `strokeLinejoin` | `round` | |
| `secondaryColor`, `secondaryOpacity` | `color`, `0.3` | Duotone only |
| `gradient` | | `{ type, colors, angle, applyTo }`. Implies the gradient variant |
| `title` | | Accessible name |

Every other SVG prop, and `ref`, goes to the `<svg>`.

- **Gradient `angle`** works as in CSS: 0 points up, 90 points right, 135 is the default. `applyTo` is `stroke` (default), `fill` or `both`. Icons made only of lines, such as `Check`, use their solid shape for `fill`.
- **Bad values** (negative or `NaN` sizes, empty `colors`) fall back to the default. A single colour paints flat.
- **Accessibility:** icons are hidden from screen readers unless you pass `aria-label`, `aria-labelledby` or `title`.
- **Performance:** define a `gradient` object outside the component, or memoize it. An inline one re-renders the icon with its parent.
- **Several React roots on one page:** give each its own `identifierPrefix`, or gradient ids can clash between them.

## Your own icons

```tsx
import { createIcon } from 'tonal-icons-react';

export const Minus = createIcon('Minus', {
  outline: [['path', { d: 'M5 12h14' }]],
  solid: [['path', { d: 'M5 11h14v2H5z' }, 'fill']],
});
```

To add one to this package, put 24x24 files at `icons/outline/<name>.svg` and `icons/solid/<name>.svg`, then run `npm run generate`. Mark areas duotone should tint with `data-tone="fill"`. If there are none, add `icons/duotone/<name>.svg` and mark a line with `data-tone="stroke"`. Cut holes by drawing the inner path in the opposite direction, not with `fill-rule`. The generator only lets shapes and geometry through, so scripts, handlers and links never reach the output.

## Releasing

`npm run verify` runs every check: generate, lint, types, build, tests, audit, publint, attw, bundle size, tarball and consumer checks, and a publish dry run.

**Before you push**

- [ ] `npm run changeset` if users will notice the change (patch for fixes, minor for features, major for breaking changes)
- [ ] `npm run verify` exits with 0
- [ ] `git status` shows nothing unexpected

```bash
git push origin main
```

**First publish.** Trusted Publishing is set up on a package that already exists, so the first one is by hand:

- [ ] Turn on 2FA for your npm account
- [ ] Make the GitHub repository public, which provenance needs

```bash
npm login
npm run verify
npm publish
```

- [ ] On npmjs.com, in the package settings, add a Trusted Publisher: GitHub Actions, this repository, workflow `release.yml`
- [ ] Then set publishing access to require 2FA and disallow tokens

**Every release after that**

```bash
npm run bump
npm run verify
git commit -am "Release vX.Y.Z"
git push origin main
gh release create vX.Y.Z --generate-notes
```

The GitHub release starts `release.yml`, which verifies again and publishes with provenance.

## License

MIT
