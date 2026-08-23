#!/bin/sh
set -e

echo "Waiting a moment for dependent services..."
sleep 2

python manage.py migrate --noinput
python manage.py seed_categories

echo "Starting Daphne (ASGI server) on 0.0.0.0:8000..."
exec daphne -b 0.0.0.0 -p 8000 core.asgi:application
