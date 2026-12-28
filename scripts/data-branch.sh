#!/usr/bin/env bash
# pull: copy the data branch into ./data
# commit: make one parentless commit from ./data and point the local data branch at it
# push: the same, but replace the branch on origin (used by the workflow)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
branch=data

make_commit() {
  test -s data/tools.json || { echo "data/tools.json is missing" >&2; exit 1; }
  local git_dir index tree
  git_dir=$(git rev-parse --absolute-git-dir)
  index=$(mktemp -d)/index
  tree=$(cd data && GIT_DIR="$git_dir" GIT_WORK_TREE="$PWD" GIT_INDEX_FILE="$index" sh -c 'git add -A -f . && git write-tree')
  git commit-tree "$tree" -m "Data $(date -u +%Y-%m-%dT%H:%MZ)"
}

case "${1:-}" in
  pull)
    status=0
    git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1 || status=$?
    if [ "$status" = 0 ]; then
      git fetch --quiet --depth=1 origin "+refs/heads/$branch:refs/remotes/origin/$branch"
      ref=refs/remotes/origin/$branch
    elif git show-ref --verify --quiet "refs/heads/$branch"; then
      ref=refs/heads/$branch
    elif [ "$status" = 2 ] && [ "${2:-}" = --allow-missing ]; then
      echo "No data branch yet"; exit 0
    else
      echo "No data branch found (git exit code $status)" >&2; exit 1
    fi
    mkdir -p data
    git archive "$ref" | tar -x -C data
    echo "Data copied from $ref"
    ;;
  commit)
    git update-ref "refs/heads/$branch" "$(make_commit)"
    echo "Local branch $branch now holds ./data"
    ;;
  push)
    # Fails, instead of overwriting, when another run changed the branch since it was pulled.
    seen=$(git rev-parse --verify --quiet "refs/remotes/origin/$branch" || true)
    git push --force-with-lease="refs/heads/$branch:$seen" origin "$(make_commit):refs/heads/$branch"
    ;;
  *) echo "usage: $0 pull [--allow-missing] | commit | push" >&2; exit 2 ;;
esac
