#!/usr/bin/env bash
# S7c · Encrypted, restore-tested database backups (docs/RUNBOOK.md "Backups").
#
# One script, used three ways, so the path tested in CI is the path that runs on Production:
#   .github/workflows/db-backup.yml  nightly 02:30 IST + "Run workflow" + called by db-push.yml before migrations
#   .github/workflows/ci.yml         job "Backup path (local database)" with a throwaway passphrase
#   by hand                          docs/RUNBOOK.md, "Look at a backup" (decrypt + look at it locally)
#
# Method = Supabase's documented CLI backup and restore
# (https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore):
#   supabase db dump --role-only · schema · --data-only --use-copy  →  psql --single-transaction
#   --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql
# pg_dump and psql run inside Supabase's own Postgres image for the server's major version (never the runner's
# older psql), and the restore goes into a throwaway local Supabase (auth + storage schemas included).
#
# Never prints rows, emails or phone numbers: only table names and row counts, and with BACKUP_QUIET=1 (the job on
# Production, whose log is public) no row counts either. The passphrase comes from the
# BACKUP_PASSPHRASE environment variable and is passed to gpg on stdin, never on a command line.
#
# Subcommands:
#   prepare <dir> <major>             make a throwaway Supabase project in <dir> (Postgres <major>, ports 253xx)
#   major <db-url>                    print the server's Postgres major version (e.g. 17)
#   dump <project-dir> <db-url> <out> roles.sql + schema.sql + data.sql + counts.tsv (rows per table in the dump)
#   encrypt <in-dir> <out.tar.gz.gpg> tar + gzip + gpg --symmetric AES256; deletes <in-dir> afterwards
#   decrypt <file.gpg> <out-dir>      the reverse
#   restore-check <project-dir> <dir> start the throwaway Supabase, restore <dir> into it, compare row counts per
#                                     table with counts.tsv; exit 1 on any difference. Writes counts to
#                                     $GITHUB_STEP_SUMMARY when set.
#   stop <project-dir>                stop the throwaway Supabase
set -euo pipefail

die() { echo "::error::$*" >&2; exit 1; }
need_pass() { [ -n "${BACKUP_PASSPHRASE:-}" ] || die "BACKUP_PASSPHRASE is not set."; }
summary() { if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then cat >> "$GITHUB_STEP_SUMMARY"; else cat; fi; }
# The throwaway project's id; its database container is supabase_db_<id>.
RESTORE_ID="aangan-restore"

cmd="${1:-}"; shift || true
case "$cmd" in
  prepare)
    dir="$1"; major="$2"
    [[ "$major" =~ ^1[5-9]$ ]] || die "Unexpected Postgres major version: $major"
    mkdir -p "$dir"
    (cd "$dir" && supabase init --force >/dev/null)
    cfg="$dir/supabase/config.toml"
    sed -i -E "s/^project_id = .*/project_id = \"$RESTORE_ID\"/" "$cfg"
    sed -i -E "s/^major_version = .*/major_version = $major/" "$cfg"
    # Own ports (253xx): next to the repo's local Supabase in CI, and below Linux's 32768–60999 range of
    # temporary ports, which a busy runner may already be using (nightly backup 15 Dec: 55322 "already in use").
    sed -i -E 's/= 543([0-9]{2})$/= 253\1/' "$cfg"
    echo "Throwaway project ready (Postgres $major)."
    ;;

  pin)
    # Start the throwaway project with Production's own Auth and Storage versions. Their tables are restored
    # from the dump, so a newer Production (an added column) must not meet an older local schema.
    dir="$1"; auth="${2:-}"; storage="${3:-}"
    mkdir -p "$dir/supabase/.temp"
    for pair in "gotrue-version:$auth" "storage-version:$storage"; do
      f="${pair%%:*}"; v="${pair#*:}"
      # Storage reports e.g. "1.100.1-version.1"; the image tag is the leading x.y.z.
      [[ "$v" =~ ^v?([0-9]+\.[0-9]+\.[0-9]+) ]] && v="${BASH_REMATCH[1]}"
      if [[ "$v" =~ ^v?[0-9]+\.[0-9]+\.[0-9]+$ ]]; then v="v${v#v}"; echo "$v" > "$dir/supabase/.temp/$f"; echo "Pinned $f $v."
      else echo "::warning::Couldn't read Production's $f; the restore check uses the CLI default."; fi
    done
    ;;

  major)
    url="$1"
    v=$(psql "$url" -X -q -t -A -c "show server_version_num") || die "Couldn't read the server version."
    echo $(( v / 10000 ))
    ;;

  dump)
    proj="$1"; url="$2"; out="$3"
    mkdir -p "$out"
    (
      cd "$proj"
      supabase db dump --remote="$url" -f "$out/roles.sql" --role-only
      supabase db dump --remote="$url" -f "$out/schema.sql"
      supabase db dump --remote="$url" -f "$out/data.sql" --use-copy --data-only \
        -x "storage.buckets_vectors" -x "storage.vector_indexes"
    ) >/dev/null 2>"$out/dump.err" || { grep -v -iE 'password|postgres(ql)?://' "$out/dump.err" | tail -20 >&2; die "The dump failed."; }
    rm -f "$out/dump.err"
    # Rows per table as written in the dump (COPY text format: one row per line, ended by "\.").
    awk '
      /^COPY / { t = $2; n = 0; inside = 1; next }
      inside && /^\\\.$/ { print t "\t" n; inside = 0; next }
      inside { n++ }
    ' "$out/data.sql" | tr -d '"' | sort > "$out/counts.tsv"
    tables=$(wc -l < "$out/counts.tsv"); rows=$(awk -F'\t' '{ s += $2 } END { print s + 0 }' "$out/counts.tsv")
    [ "$tables" -gt 0 ] || die "The dump has no tables."
    if [ -n "${BACKUP_QUIET:-}" ]; then echo "Dumped $tables tables."; else echo "Dumped $tables tables, $rows rows."; fi
    ;;

  encrypt)
    need_pass; in="$1"; out="$2"
    tar -C "$in" -czf "$out.tar.gz" .
    printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 \
      --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 -o "$out" "$out.tar.gz"
    rm -f "$out.tar.gz"; rm -rf "$in"
    echo "Encrypted: $(basename "$out") ($(du -h "$out" | cut -f1))."
    ;;

  decrypt)
    need_pass; in="$1"; out="$2"
    mkdir -p "$out"
    printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 0 \
      -d -o "$out/backup.tar.gz" "$in" || die "Couldn't decrypt: wrong passphrase or damaged file."
    tar -C "$out" -xzf "$out/backup.tar.gz"; rm -f "$out/backup.tar.gz"
    for f in roles.sql schema.sql data.sql counts.tsv; do [ -f "$out/$f" ] || die "The backup is missing $f."; done
    echo "Decrypted."
    ;;

  restore-check)
    proj="$1"; dir="$2"
    (cd "$proj" && supabase start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,postgres-meta,supavisor,mailpit >/dev/null)
    db="supabase_db_$RESTORE_ID"
    docker exec "$db" mkdir -p /tmp/restore
    for f in roles.sql schema.sql data.sql; do docker cp "$dir/$f" "$db:/tmp/restore/$f" >/dev/null; done
    # Exactly the documented restore, run by the image's own psql (same major as the dump).
    if ! docker exec "$db" psql -U postgres -d postgres -X -q --single-transaction --variable ON_ERROR_STOP=1 \
        --file /tmp/restore/roles.sql --file /tmp/restore/schema.sql \
        --command 'SET session_replication_role = replica' --file /tmp/restore/data.sql >"$proj/restore.log" 2>&1; then
      # Errors only, with any key values masked (they could hold an email or a phone number).
      grep -E 'ERROR|psql:' "$proj/restore.log" | sed -E 's/\(([^)]*)\)=\([^)]*\)/(\1)=(…)/g' | head -5 >&2
      die "The restore failed: nothing was restored (single transaction)."
    fi
    docker exec "$db" rm -rf /tmp/restore
    bad=0; n=0
    {
      echo "### Restore check"
      echo
      if [ -z "${BACKUP_QUIET:-}" ]; then
        echo "| Table | Rows in backup | Rows restored | |"
        echo "|---|---:|---:|---|"
      fi
    } > "$proj/summary.md"
    while IFS=$'\t' read -r table want; do
      schema="${table%%.*}"; name="${table#*.}"
      got=$(docker exec "$db" psql -U postgres -d postgres -X -q -t -A \
        -c "select count(*) from \"$schema\".\"$name\"" 2>/dev/null || echo "missing")
      n=$((n + 1))
      if [ "$got" = "$want" ]; then mark="✓"; else mark="✗ differs"; bad=$((bad + 1)); fi
      if [ -z "${BACKUP_QUIET:-}" ]; then echo "| \`$table\` | $want | $got | $mark |" >> "$proj/summary.md"
      elif [ "$got" != "$want" ]; then echo "- \`$table\` $mark" >> "$proj/summary.md"; fi
    done < "$dir/counts.tsv"
    echo >> "$proj/summary.md"
    if [ "$bad" -eq 0 ]; then
      echo "**Restored and checked: $n tables, counts match.**" >> "$proj/summary.md"
    else
      echo "**Restore check FAILED: $bad of $n tables differ.**" >> "$proj/summary.md"
    fi
    summary < "$proj/summary.md"
    [ "$bad" -eq 0 ] || die "Restore check failed: $bad of $n tables differ."
    echo "Restored and checked: $n tables, counts match."
    ;;

  stop)
    (cd "$1" && supabase stop --no-backup >/dev/null) || true
    ;;

  *)
    sed -n '2,30p' "$0"; exit 2 ;;
esac
