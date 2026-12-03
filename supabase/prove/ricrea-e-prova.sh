#!/bin/sh
# Ricrea il database locale di prova e esegue migrazione + scenario. Uso: sh supabase/prove/ricrea-e-prova.sh (serve un Postgres locale su /tmp/pgtest:54329)
P="psql -h /tmp/pgtest -p 54329 -U postgres -q -v ON_ERROR_STOP=1"
$P -c "drop database if exists mm" -c "create database mm" 2>/dev/null
$P -d mm -c "create role anon" -c "create role authenticated" 2>/dev/null
$P -d mm -f supabase/prove/base-locale.sql 2>&1 | grep -v NOTICE
$P -d mm -1 -f supabase/proposte/punti_focus.sql && echo "MIGRAZIONE OK"
psql -h /tmp/pgtest -p 54329 -U postgres -d mm -q -f ${1:-supabase/prove/scenario-tre-utenti.sql} 2>&1
