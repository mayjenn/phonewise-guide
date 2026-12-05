#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
git -C "$work" init --quiet --initial-branch=observations
git -C "$work" remote add origin "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY.git"
# The checkout action stores its scoped authentication on the source checkout.
config_key="http.$GITHUB_SERVER_URL/.extraheader"
auth=$(git config --local --get "$config_key")
git -C "$work" config --local "$config_key" "$auth"
if git -C "$work" ls-remote --exit-code --heads origin observations > /dev/null; then
  git -C "$work" fetch -q --depth=1 origin observations
  git -C "$work" reset --mixed FETCH_HEAD
fi
cp -R dist/feeds "$work/feeds"
cp dist/data.json dist/market.json dist/health.json dist/latest-report.json "$work/"
git -C "$work" config user.name phonewise-maintenance
git -C "$work" config user.email github-actions[bot]@users.noreply.github.com
git -C "$work" add -A
if ! git -C "$work" diff --cached --quiet; then
  git -C "$work" commit -q -m "Publish verified market snapshot"
  git -C "$work" push -q origin HEAD:observations
fi

