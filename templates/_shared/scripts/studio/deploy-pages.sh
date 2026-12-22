#!/usr/bin/env bash
# Publie un dossier dans la branche gh-pages, ou en retire un.
#   deploy-pages.sh publish <dossier-source> <cible>   cible : "." (racine) ou previews/pr-12
#   deploy-pages.sh remove <cible>
# Plusieurs publications simultanées sont possibles : en cas de conflit de push, on recommence.
set -euo pipefail

action="${1:?action manquante}"
branch="gh-pages"
remote="${PAGES_REMOTE:-$(git remote get-url origin)}"
case "$action" in
  publish) source_dir="$(cd "${2:?dossier source manquant}" && pwd)"; target="${3:?cible manquante}" ;;
  remove) target="${2:?cible manquante}" ;;
  *) echo "Action inconnue : $action" >&2; exit 2 ;;
esac
if [[ ! "$target" =~ ^(\.|develop|previews/pr-[0-9]+)$ ]]; then
  echo "Cible refusée : $target" >&2
  exit 2
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git_auth=()
if [[ -n "${PAGES_TOKEN:-}" ]]; then
  basic="$(printf 'x-access-token:%s' "$PAGES_TOKEN" | base64 | tr -d '\n')"
  git_auth=(-c "http.extraheader=AUTHORIZATION: basic $basic")
fi

for attempt in 1 2 3 4 5; do
  rm -rf "$work/site"
  if git "${git_auth[@]}" ls-remote --exit-code --heads "$remote" "$branch" >/dev/null 2>&1; then
    git "${git_auth[@]}" clone --quiet --depth 1 --branch "$branch" "$remote" "$work/site"
  else
    git init --quiet --initial-branch="$branch" "$work/site"
    git -C "$work/site" remote add origin "$remote"
  fi
  cd "$work/site"
  touch .nojekyll

  if [[ "$target" == "." ]]; then
    # La racine est remplacée, les préversions sont conservées.
    find . -mindepth 1 -maxdepth 1 ! -name .git ! -name .nojekyll ! -name previews ! -name develop -exec rm -rf {} +
  else
    rm -rf "./$target"
  fi
  if [[ "$action" == "publish" ]]; then
    mkdir -p "$target"
    cp -R "$source_dir/." "$target/"
  fi

  git add --all
  if git diff --cached --quiet; then
    echo "Rien à publier."
    exit 0
  fi
  git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    -c commit.gpgsign=false commit --quiet -m "$action $target"
  if git "${git_auth[@]}" push --quiet origin "HEAD:$branch"; then
    echo "Fait : $action $target"
    exit 0
  fi
  cd - >/dev/null
  sleep "$attempt"
done
echo "Publication impossible après 5 essais." >&2
exit 1
