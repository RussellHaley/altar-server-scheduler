#!/bin/sh
set -eu

sh scripts/migrate.sh
exec node server.js
