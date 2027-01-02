# Static hosting and first GitHub Pages publication

The Website is built as static `dist/` content. The repository Pages project path is `/nooir-website/`; Vite, app icons, manifest and service worker use that base. Navigation is hash-based, so refreshing `https://toshio2011.github.io/nooir-website/#help` stays on the Pages entry document and restores the selected section. The Pages-path PWA test checks direct hash-route refresh and JS/CSS asset responses.

The **Website GitHub Pages** workflow validates the full unit suite, builds and runs PWA tests at `/nooir-website/`, and uploads only `dist/`. Pull requests and `main` pushes validate/package but never deploy. Public deployment requires manual `workflow_dispatch` from `main` with `publish=true`; the deploy job is skipped by default and is unavailable from a feature branch.

## Exact owner actions to publish

1. Review the current [Website PR #4](https://github.com/toshio2011/nooir-website/pull/4) and [resource compatibility PR #6](https://github.com/toshio2011/nooir-website/pull/6) reconciliation. Merge the accepted source to `main` using the repository's normal review policy. PR #6's single resource validation commit is included on PR #4's branch; it may be closed as redundant after confirming the cherry-picked commit.
2. In **Repository Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**. Confirm Actions are allowed for the repository. Optionally set `github-pages` to require a separate environment reviewer if that is part of the owner's policy.
3. On `main`, open **Actions → Website GitHub Pages → Run workflow**, leave `publish` false for a validation-only run, then run it again with `publish=true` only when public publication is approved. With an environment reviewer configured, approve the `github-pages` deployment job. The workflow requires the complete validation job before deployment.
4. After deployment, open the printed Pages URL and check desktop/mobile, `/#tools`, `/#help`, one browser-local conversion, offline shell, and a direct refresh. The first deployment serves the static Website only; do not enable owner relay routes or trust provisioning as part of Pages publication.

No production credentials are needed for the static build. The uploaded artifact is generated from checked-in source and does not include browser books, local storage, signing keys, relay configuration or certificates. The public site keeps firmware writes and production resource downloads gated, labels unsupported workflows, and uses manual fallback. The optional same-origin relay remains a private owner-operated service and needs separate trust/configuration approvals; see [relay deployment](LOCAL_RELAY_DEPLOYMENT.md). Firmware release decisions are separate from publishing this static informational/site-tools bundle.

The current cloud environment has no configured HTTP preview portal. To offer a private in-chat preview, start Vite on 0.0.0.0:5173 and add that exact HTTP port as an environment preview portal, then apply it to this chat. Do not treat a local shell URL as a user-accessible preview link. The preview should remain private; GitHub Pages deployment is a separate public action.

For local checking, npm run dev -- --host 0.0.0.0 --port 5173 starts the app and npm run preview -- --host 0.0.0.0 --port 4173 serves a production build. playwright.config.ts starts its own Vite server on 4173 for automated browser tests.

GitHub release metadata is CORS-readable. Release binaries are not readable for browser-side hash verification from the current GitHub redirect chain. See Installer release contract for the proposed same-origin, build-time mirror. Keep it disabled until the shared signed manifest and separate flashing-service approval exist.
