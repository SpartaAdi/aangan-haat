#!/usr/bin/env bash
# R2a · CI only: Linux picks the port of every outgoing connection from 32768-60999, and our local Supabase uses ports
# in that range. A download that happened to hold one of them stopped the tests before they began (main, 25 Dec 2026).
# This keeps them out of that pick, so it runs before the first download. Changes only this throwaway machine.
set -uo pipefail
[ -n "${CI:-}" ] || { echo "ci-reserve-ports: only on CI"; exit 0; }
PORTS="25322,54320-54329,54334"
now=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports 2>/dev/null || true)
sudo -n sysctl -w "net.ipv4.ip_local_reserved_ports=${now:+$now,}$PORTS" || echo "::warning::couldn't reserve the ports; supabase-start-clean.sh still waits for a busy one"
