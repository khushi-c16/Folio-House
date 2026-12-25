# Folio House

1. Create a project at supabase.com.
2. SQL Editor: paste `schema.sql` and run it (tables, security rules and storage bucket).
3. Authentication > Users > Add user (tick auto-confirm). Then turn off new sign-ups in the Authentication settings.
4. Copy the Project URL and anon (publishable) key into `js/config.js`.
5. In this folder run `python -m http.server 8000`, then open http://localhost:8000.
