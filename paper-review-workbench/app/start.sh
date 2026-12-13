#!/usr/bin/env sh
cd "$(dirname "$0")"
echo "Starting Paper Review Workbench on http://localhost:${PORT:-3456}"
node server.js
