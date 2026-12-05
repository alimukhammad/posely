# Posely

A camera coach that shows you how to pose and tells you, live, which body part
to fix. Pose detection runs on the device with MediaPipe; camera frames never
leave it. Specs are in [`docs/`](docs/).

## Status: web MVP, day 1

- `packages/pose-engine` — pure TypeScript engine (no DOM): One Euro smoothing,
  visibility gate, 19 features, scoring with hysteresis, one-cue-at-a-time
  picker, framing checks, ghost alignment, voice scheduling. Fully unit-tested.
- `packages/poses` — 30 poses (3 free) as JSON (`data/core.json`), JSON Schema,
  runtime validator. Poses are authored as stick figures in `src/specs.ts`
  and generated, so the ghost and the target angles always agree.
  **Angles are starting values and still need tuning against real photos.**
- `apps/web` — React 18 + Vite: welcome + neutral age screen, library with
  shot-type and context filters, camera permission, live coach (skeleton,
  ghost, score ring, cue banner, voice, mute, shot toggle, prev/next).

Next (day 2): capture + review, Stripe Payment Link paywall with unlock code,
privacy page, deploy.

## Run it

Requires Node 22.

```bash
npm install
scripts/fetch-model.sh        # downloads the 5.5 MB pose model (once)
npm run dev                   # http://localhost:5173
```

In dev builds, add `?pro` to the URL to try the Pro poses.

Keyboard on the coach screen: **M** mute, **←/→** change pose, **Esc** back.

## Checks

```bash
npm test             # all unit tests
npm run coverage     # pose-engine coverage (≥ 90% enforced)
npm run typecheck
npm run build        # apps/web/dist (stops if the pose model is missing or its hash doesn't match)
```

Edit poses in `packages/poses/src/specs.ts`, then regenerate the JSON:

```bash
npm run build:poses -w @posely/poses
```

The pose tests fail if a pose is too easy or too similar to another:
standing normally must not match any pose, no two poses of the same shot type
may match each other, and every pose must still match with tracking noise.
Give each pose a few defining features with real weight (`w` 1.5–2.5) and tight
tolerances; features that sit at their neutral value add nothing.

## Hosting

**Live site: https://posely.grader.uz** (GitHub Pages). Every push to `master` runs
`.github/workflows/deploy.yml`: install, fetch the model, typecheck, test, build,
publish. One-time setup:

1. GitHub → repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Same page, **Custom domain: `posely.grader.uz`** → Save.
3. DNS (Eskiz → DNS hosting → grader.uz → + Add): Name `posely`, Type `CNAME`,
   TTL `3600`, Record `alimukhammad.github.io.`
4. When the DNS check turns green (minutes, sometimes up to an hour), tick
   **Enforce HTTPS**. The camera only works over HTTPS.

Pin the model hash once: run `scripts/fetch-model.sh` locally and commit
`apps/web/src/generated/model-hash.ts`. From then on every build fails if
Google's file changes (re-pin on purpose with `--update`).

GitHub Pages cannot send custom HTTP headers, so the CSP ships as a `<meta>` tag
(already built in); `Permissions-Policy` and `frame-ancestors` from
[`deploy/headers.md`](deploy/headers.md) apply only on hosts that support headers.

### Other hosts


Run `scripts/fetch-model.sh` in the build step first: production builds refuse
to ship without the model and its pinned SHA-256. (`POSELY_ALLOW_MISSING_MODEL=1`
skips the check for UI-only builds; the coach won't work in them.)

`npm run build` produces a static site in `apps/web/dist` with relative paths,
so it works from a sub-path (GitHub Pages) or a domain root (Eskiz). HTTPS is
required for the camera. See [`deploy/headers.md`](deploy/headers.md) for the
security headers.
