SELECT format('CREATE ROLE checker LOGIN PASSWORD %L CONNECTION LIMIT 5', :'checker_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'checker') \gexec

SELECT format('ALTER ROLE checker WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 5', :'checker_password') \gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO checker', current_database()) \gexec

GRANT USAGE ON SCHEMA public TO checker;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM checker;
GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO checker;
