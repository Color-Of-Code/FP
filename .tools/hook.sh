#!/bin/sh
set -eu

common=$(git rev-parse --path-format=absolute --git-common-dir)
hook=$common/hooks/pre-commit
case "$1" in
    install-hook)
        path=$(git config --default '' --get core.hooksPath)
        if [ -n "$path" ] && [ ! -f "$path/.forwards-git-hooks" ]; then
            echo "Custom core.hooksPath: $path. Configure pre-commit manually." >&2
            exit 1
        fi
        if [ -L "$hook" ] || [ -e "$hook" ]; then
            if [ ! -L "$hook" ] && [ -x "$hook" ] && cmp -s pre-commit "$hook"; then exit 0; fi
            echo "Refusing to overwrite $hook." >&2
            exit 1
        fi
        mkdir -p "$common/hooks"
        (set -C; cat pre-commit > "$hook")
        chmod +x "$hook"
        ;;
    uninstall-hook)
        if [ ! -e "$hook" ]; then exit 0; fi
        if [ -L "$hook" ] || ! cmp -s pre-commit "$hook"; then
            echo "Refusing to remove a different pre-commit hook." >&2
            exit 1
        fi
        rm "$hook"
        ;;
    *) exit 2 ;;
esac
