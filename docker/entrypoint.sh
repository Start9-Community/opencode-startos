#!/bin/sh
set -eu
. /etc/profile.d/opencode.sh
exec /usr/local/bin/opencode "$@"
