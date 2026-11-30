#!/usr/bin/env bash
# PreToolUse(Bash) guard: block an agent from switching the git hooks off.
#   [1] `git ... --no-verify`: skips the hooks of a commit or a push (pre-push runs the gitleaks
#       secret scan; pre-push was decoupled deliberately, not so it could be skipped). Matched with
#       quotes deleted and with the unique prefixes git accepts (`--no-veri`, `--no-verif`).
#   [2] (2026-10-08) the ways past the protected-trunk wall that git itself cannot stop, all plain
#       text checks: a core.hooksPath override that does not point at a real `.husky` hooks dir (it
#       disables .husky/reference-transaction and .husky/pre-commit together), HUSKY=0 (skips the
#       pre-commit's staged-file checks), and the operator's ALLOW_TRUNK_COMMIT hatch.
#
# WHY [2] HAS NO `-n` CHECK. The trunk is enforced by .husky/reference-transaction, which git runs
# on every ref update and which `-n` / `--no-verify` cannot skip. An earlier version parsed shell
# text to find `-n` on a commit; three review rounds found it leaking in more spellings each time
# (continuation lines, subshells, `$(...)`, value-taking options) while changing 0 of 8,454 real
# verdicts. Records: docs/agent-ops/adversarial-passes/2026-10-08-mystifying-hofstadter-782110*.md.
#
# NOT COVERED: a hooksPath change persisted in an EARLIER call (`git config [--worktree] ...`,
# `--file`, include.path, chmod/mv of the hooks dir, an edited config file), a hooksPath key spelled
# with quotes inside it, `HUSKY=$'0'`, and eval / `bash -c` / scripts. Each is a deliberate act
# against AGENTS.md Contract item 6, and a trunk commit made that way still cannot be pushed.
# Fail-OPEN on internal error.
#
# Shared occurrence counter (.claude/hooks/lib/occurrence.sh). The stubs MUST be defined HERE and
# not in the lib: a source that fails cannot define its own fallback, and an unguarded call would
# print a bare error every turn while reading as correctly wired — the #2156 symptom. Enforced by
# check-hook-portability.mjs rule 5.
. "${BASH_SOURCE[0]%/*}/lib/occurrence.sh" 2>/dev/null || true
command -v occurrence_record >/dev/null 2>&1 || { occurrence_record() { :; }; occurrence_note() { :; }; }

input="$(cat)"
cmd="$(printf '%s' "$input" | jq -r '.tool_input.command // ""' 2>/dev/null)" || exit 0
[ -z "$cmd" ] && exit 0

# Pure-bash prefilter: almost every Bash call exits here without spawning a process.
case "$cmd" in
  *git*) ;;
  *) exit 0 ;;
esac
printf '%s' "$cmd" | grep -Eq '(^|[^[:alnum:]])git([^[:alnum:]]|$)' || exit 0

deny() { # deny <occurrence-key> <reason>
  # RECORD ONLY — the count never reaches permissionDecisionReason, so no defect in the counter
  # can weaken the block. ⚠️ Never pass $cmd or any part of it: the blocked command is the
  # likeliest place in this estate for a secret to appear, and the record schema is closed at
  # <epoch>TAB<session>. Read the tally with `bash .claude/hooks/lib/occurrence.sh --report`.
  local sid
  sid="$(printf '%s' "$input" | jq -r '.session_id // empty' 2>/dev/null)" || sid=""
  occurrence_record "$1" "$sid" >/dev/null 2>&1 || true
  jq -nc --arg r "$2" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}' 2>/dev/null
  exit 0
}

# ── [1] --no-verify, in every spelling git accepts ───────────────────────────────────────────────────
# Quotes, backslashes, braces and backticks are deleted first: git reads `--no-'veri'fy`,
# `--no-ver\ify` and brace-expanded splices as the flag. Then the flag or a unique prefix of it:
# `--no-v` .. `--no-ver` are ambiguous with --no-verbose and git refuses them (pinned by a control),
# `--no-veri` onward is accepted. A leading `=` or `(` is allowed (`x=--no-verify; git push $x`),
# and anything but a letter, digit or `-` may follow (`--no-verify>/dev/null`), so
# `--no-verify-signatures` stays allowed. Residual: a flag assembled from `$VAR` or `$(...)` pieces.
# A commit message naming the flag is denied too (an accepted over-block): use `git commit -F <file>`.
unquoted="$(printf '%s' "$cmd" | tr -d "'\"\\\\{}\`")"
if printf '%s' "$unquoted" | grep -Eq '(^|[[:space:]=(])--no-veri(f|fy)?([^[:alnum:]-]|$)'; then
  deny no-verify-blocked "Blocked: --no-verify skips the git hooks: on a commit, the staged-file checks; on a push, the gitleaks secret scan. Fix the failing hook instead of skipping it; if a hook is genuinely wrong, raise it rather than working around it (rules 05 / git hygiene)."
fi

# ── [2] ways past the protected-trunk wall ─────────────────────────────────────────────────────────────
# Prefilter on the de-quoted text, so `ALLOW_TRUNK_''COMMIT` cannot hide the name.
case "$unquoted" in
  *ALLOW_TRUNK_COMMIT* | *[Hh][Oo][Oo][Kk][Ss][Pp][Aa][Tt][Hh]* | *HUSKY*) ;;
  *) exit 0 ;;
esac

wall="The protected-trunk check is .husky/reference-transaction (and .husky/pre-commit before it): main, master and develop may only move to commits already on origin. If it refused you, read what it printed and do that instead: in your own worktree, git switch -c claude/<topic>."

# The operator's hatch, on ANY git command: the wall honours it for merges and resets too. The bare
# NAME is enough, on the de-quoted text: `+=`, `declare -x`, `read`, `printf -v` and quoted or
# escaped `=` all set it without the literal `ALLOW_TRUNK_COMMIT=`.
if printf '%s' "$unquoted" | grep -Eq '(^|[^[:alnum:]_])ALLOW_TRUNK_COMMIT([^[:alnum:]_]|$)'; then
  deny hook-bypass-commit-blocked "Blocked: ALLOW_TRUNK_COMMIT is the operator's override for the protected-trunk check and is not available to agents. $wall"
fi

# The rest only matters on a command that can create a commit, move a branch, or push (a hooksPath
# override on push skips the gitleaks pre-push). `reset`, `branch`, `checkout`, `switch`, `fetch`
# and `symbolic-ref` move a trunk too (`reset --hard X`, `branch -f`, `checkout -B`, `fetch . X:main`).
printf '%s' "$unquoted" | grep -Eq '(^|[^[:alnum:]_-])(commit|merge|cherry-pick|revert|pull|am|rebase|update-ref|reset|branch|checkout|switch|fetch|push|symbolic-ref)([^[:alnum:]_-]|$)' || exit 0

if printf '%s' "$unquoted" | grep -Eq '(^|[^[:alnum:]_])HUSKY\+?=0([^[:alnum:]]|$)'; then
  deny hook-bypass-commit-blocked "Blocked: HUSKY=0 switches the repository's git hooks off, including the staged-file checks. Fix what the hook reports instead of skipping it. A commit message naming it needs git commit -F <file>."
fi

# Judge every hooksPath MENTION on the de-quoted text (git reads `core.hooksPath"=x"`,
# `"core.hooksPath"=x` and GIT_CONFIG_PARAMETERS' `'core.hooksPath'='x'` as the key): each must be
# a read or an exempt value, and any mention left unaccounted for (`GIT_CONFIG_KEY_0=core.hooksPath;`
# with its value set elsewhere) counts as an override. A value is exempt only when it names a
# `.husky` or `.husky/_` directory that EXISTS with an executable pre-commit AND
# reference-transaction: that is this repo's hook chain with the wall in it,
# and `git -c core.hooksPath="$PWD/.husky/_" ...` is how a branch exercises its own edited hooks
# (hook-activation-guard.mjs prints it). Relative values resolve against the payload cwd's
# worktree top, which is where git resolves them; an earlier `cd` in the same command is not
# followed (a residual). A bare `git config core.hooksPath` or `--get` is a READ and passes.
# Everything else (/dev/null, .git/hooks, an env-var name via --config-env, GIT_CONFIG_* pairs, an
# empty `=`) disables the wall.
payload_cwd="$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)" || payload_cwd=""
[ -n "$payload_cwd" ] || payload_cwd="$PWD"
hooks_top="$(git -C "$payload_cwd" rev-parse --show-toplevel 2>/dev/null)" || hooks_top="$payload_cwd"
bad_hooks=0
ok_mentions=0
all_mentions="$(printf '%s' "$unquoted" | grep -oi 'hookspath' 2>/dev/null | grep -c . 2>/dev/null)" || all_mentions=0
while IFS= read -r m; do
  [ -n "$m" ] || continue
  sep="${m:9:1}"                        # the character after the 9-letter key: '=' or blank
  val="${m:10}"
  val="${val#"${val%%[![:space:]]*}"}"   # trim leading blanks
  val="${val//\"/}"; val="${val//\'/}"
  if [ -z "$val" ]; then
    [ "$sep" = "=" ] && { bad_hooks=1; continue; }  # `hooksPath=` (empty) runs no hooks
    ok_mentions=$((ok_mentions + 1)); continue      # a bare key is a read
  fi
  case "$val" in -*) ok_mentions=$((ok_mentions + 1)); continue ;; esac  # `--show-origin`: a read
  case "$val" in
    *..*) bad_hooks=1; continue ;;
    '$PWD/'* | '${PWD}/'*) path="$payload_cwd/${val#*/}" ;;
    /*) path="$val" ;;
    *) path="$hooks_top/$val" ;;
  esac
  path="${path%/}"
  case "$path" in
    */.husky | */.husky/_)
      if [ -x "$path/pre-commit" ] && [ -x "$path/reference-transaction" ]; then
        ok_mentions=$((ok_mentions + 1))
      else
        bad_hooks=1
      fi ;;
    *) bad_hooks=1 ;;
  esac
done <<EOF
$(printf '%s' "$unquoted" | grep -oiE "hookspath(=|[[:space:]]+)[^[:space:];&|)]*" 2>/dev/null)
EOF
[ "$ok_mentions" -lt "${all_mentions:-0}" ] && [ "$bad_hooks" = 0 ] && bad_hooks=1

if [ "$bad_hooks" = 1 ]; then
  deny hook-bypass-commit-blocked "Blocked: this command points core.hooksPath away from the repository's hooks, which switches off the protected-trunk check and the staged-file checks. $wall A scratch repo outside this one has no hooks to skip, so drop the override there. A commit message that names hooksPath needs git commit -F <file>."
fi
exit 0
