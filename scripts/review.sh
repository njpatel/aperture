#!/usr/bin/env bash
set -euo pipefail
branch="compat/$KIND"
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
title="Check Aperture against T3 $T3_TAG"
body="The [compatibility build]($run) reported $BUILD_RESULT. See CONTRIBUTING.md for the local check. Review the changes and rerun tests before merging."
if [[ "$(gh pr list --state open --head "$branch" --json number --jq length)" != 0 ]]; then
  echo "An open $branch PR already tracks this work." >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
git switch -c "$branch"
args=()
if [[ "$KIND" == upgrade ]]; then
  jq --arg tag "$T3_TAG" --arg commit "$T3_SHA" --arg version "${RELEASE#v}" \
    '.stable = {tag: $tag, commit: $commit} | .aperture = $version' upstream.json > proposed.json
  mv proposed.json upstream.json
  git add upstream.json
else
  jq -n --arg tag "$T3_TAG" --arg commit "$T3_SHA" '{tag: $tag, commit: $commit}' > nightly.json
  git add nightly.json
fi
if [[ "$BUILD_RESULT" != success ]]; then args+=(--draft); fi
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git commit -m "$title"
git push origin "HEAD:refs/heads/$branch"
gh pr create --head "$branch" --base main --title "$title" --body "$body" "${args[@]}"
