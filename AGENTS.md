# Managing Aperture

Use these instructions for installation, updates, rollback or removal on the user's desktop machine. Run only the operation the user requested. There is no Aperture installer, daemon or separate desktop app.

## Identify the target

- Work on the computer running T3 Code desktop. A thread can run on a different server. If you cannot reach the desktop, stop and tell the user which machine you need.
- Read the exact desktop version from About T3 Code or its installed app metadata. On macOS, read CFBundleShortVersionString in Contents/Info.plist of the running bundle. Ignore the CLI and server versions. Preserve a nightly suffix in full. A Beta app with a plain version number uses stable releases.
- Inspect the current custom frontend selection without changing it. Record its path and the installed Aperture release if present. Leave other custom builds and development checkouts alone. Ask before switching away from an unrelated frontend.

## Find and verify a build

1. Use only published [njpatel/aperture releases](https://github.com/njpatel/aperture/releases). Enumerate all pages if necessary. Ignore drafts. Match the asset suffix `-t3-<exact-desktop-version>.zip`. Only use prereleases for a desktop version containing `-nightly.`. Pick the highest matching Aperture version by numeric version parts. Use a specific older version if requested. The newest GitHub release may target another T3 version.
2. If no match exists, leave the current setup alone. Tell the user which version is missing. Offer the bundled frontend if the current build no longer works. Never downgrade T3 or use a nearby nightly as a substitute.
3. Download the ZIP and its adjacent `.zip.sha256` file over HTTPS into a fresh temporary directory. Compare the computed SHA-256 with the single digest for this filename. Compare GitHub's asset digest too when available. Stop on any mismatch.
4. Inspect the archive before extracting. Reject absolute paths, parent traversal, duplicate entries, symlinks and special files. Extract into an empty staging directory. Check every entry in `SHA256SUMS` against its file and reject extra files other than the checksum list itself. Check that `release.json` matches both the GitHub release tag and the T3 tag including the leading v. Require `frontend/index.html`, `frontend/aperture.svg` and `frontend/third-party-licenses.json`. Never run downloaded scripts.
5. Report the verified versions and paths. Checksums detect damage. They do not establish that code is trustworthy.

## Install or update

- Keep each verified release in its own permanent folder. A good default is `~/Aperture/<T3-version>/<Aperture-tag>/` or the equivalent under the user's home on Windows. Move the complete verified directory into place. Keep the manifest beside the frontend. Never overwrite a modified or unrelated directory.
- If the requested version is already selected and verified, finish without reloading. If updating, keep the previous folder intact as a rollback copy. For an older in-place installation, back up its folder and verify the copy before switching.
- Give the user the absolute path to the new **frontend** folder. Ask them to save drafts and choose **View → Use Custom Frontend…**, select that folder and click **Trust and Use** if they trust it. The desktop app reloads. Never accept trust for the user or edit desktop settings to skip this step.
- After selection, check the active path and verify the Aperture sidebar or **Open Channels demo** command. Distinguish a downloaded build from an active one. No real messages are needed. Leave themes, server configuration, app bundles, databases and credentials untouched.

## Roll back or remove

For rollback, verify the last working archive or folder for this exact T3 desktop version and use the same selection step. If the previous build targets a different desktop version, use **View → Restore Bundled Frontend** instead. That menu also works when the page is blank.

For removal, save drafts and use **View → Restore Bundled Frontend**. Confirm the bundled UI is active. Leave downloaded builds and backups in place unless the user explicitly asks to delete them. Never delete T3 data or channel history.

## Development

For source changes and compatibility work, follow [CONTRIBUTING.md](CONTRIBUTING.md). Never publish a release from an installed frontend or a user's working checkout.
