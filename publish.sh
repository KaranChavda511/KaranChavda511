#!/usr/bin/env bash
# Puts dist/ on the branch `output` as one single commit, and saves README.md when the project list changed.
set -euo pipefail
git config user.name >/dev/null || git config user.name "github-actions[bot]"
git config user.email >/dev/null || git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

export GIT_INDEX_FILE="$PWD/.git/pictures-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree=dist add -A
commit=$(git commit-tree "$(git write-tree)" -m "Pictures of the page")
unset GIT_INDEX_FILE
git push -q --force origin "$commit:refs/heads/output"

if ! git diff --quiet README.md; then
  git commit -qm "Project list from the portfolio" README.md
  git push -q origin HEAD:main
fi
