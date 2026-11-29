#!/bin/sh
# Legt beim ersten Start die getrennte Datenbank für die Testumgebung an.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" -c "CREATE DATABASE lart_test;"
