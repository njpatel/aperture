# Building Aperture

The release is a static frontend. Use a separate folder for each build so an experiment cannot reload your desktop app. The commands below use Python 3.10 or newer, Git, Bash and [Vite+](https://viteplus.dev/). Use the Node and pnpm versions specified by the prepared checkout.

## Reproduce the stable build

```sh
python3 -m unittest discover -s scripts
python3 scripts/prepare.py .build/stable
(
  cd .build/stable
  vp install --frozen-lockfile
  node apps/web/node_modules/playwright/cli.js install --only-shell chromium
)
bash scripts/check.sh .build/stable
```

The result is in `.build/stable/apps/web/dist`. To try it, follow the desktop trust steps in the [README](README.md). Use fictional demo data for screenshots. Check that no machine names, account information, private threads or terminal processes are visible.

## Change the frontend

- `overlay/apps/web` holds Aperture's own source files. Edit those files here and copy your changes into a prepared checkout for testing.
- `integration.patch` connects those files to existing T3 components. The top-level tag and commit in `upstream.json` identify the original patch base. Keep the full Git blob IDs in the patch for three-way application.
- `translations.json` holds additions to T3's dictionaries. Existing upstream keys take precedence.

To update a patch, edit the prepared checkout and regenerate the diff for the affected tracked files against the original base. Exclude the generated translations, removed public icons and new overlay files. Verify the result in an empty build directory. Keep changes to the server and desktop app out of this repository.

## Follow T3 releases

The workflow checks published T3 releases at 14 and 44 minutes past the hour, on pushes to main and on manual dispatch. It selects the newest published nightly ahead of stable. It skips builds already published for the current Aperture version. Each job resolves and verifies a full upstream commit before it applies the patch.

For a local compatibility check, replace the two values below with the published T3 tag and its full commit SHA.

```sh
python3 scripts/prepare.py .build/candidate "$T3_TAG" "$T3_SHA"
git -C .build/candidate diff --name-only --diff-filter=U
```

If Git reports conflicts, inspect the files in that disposable checkout. The upstream version appears under ours and Aperture's changes under theirs. Preserve new upstream behavior when porting the integration points. When moving the patch base, regenerate the patch against the new tag and update its top-level tag and commit together. Repeat the clean build and tests before merging.

## Publish a release

GitHub Actions needs permission to create pull requests for automatic review branches. Enable that option in the repository's Actions settings if desired. A failed check never publishes its ZIP. Review the Actions logs if GitHub blocks the PR.

- **Nightly.** A successful build publishes a prerelease such as `v0.1.0-nightly.20261218.6431`. A failed one proposes a draft tracking PR with the exact target in `nightly.json`. Resolve the incompatibilities and remove the tracking file before merging. A later nightly can supersede the draft.
- **Stable.** A newer T3 stable release triggers a test build and a PR proposing a new `stable` target and the next Aperture patch version in `upstream.json`. Review the target and version. Conflicting upgrades stay in draft. After merge, the workflow retests the pinned version and publishes a GitHub release such as `v0.1.1`.
- **Aperture changes on the same T3 version.** Bump `aperture` in `upstream.json` when the changes are ready. Keep earlier releases available for rollback. Never reuse a published tag.

For either channel, test installing in a fresh folder, opening the demo, switching threads, using the composer and returning to the bundled UI. The automatic Chromium launch checks the built JavaScript. It cannot confirm every desktop bridge or remote server combination.
