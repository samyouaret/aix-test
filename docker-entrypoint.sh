#!/bin/sh
set -e

echo "Applying database migrations..."
node dist/config/db/migrate.js

echo "Starting application..."
exec node dist/main.js
