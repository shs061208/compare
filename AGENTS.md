<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Supabase Security Policies

Always apply the following security policies when creating, modifying, or accessing Supabase tables:

1. **Enable Row Level Security (RLS)**: 
   - Every table must have RLS enabled.
   - Example SQL: `ALTER TABLE "table_name" ENABLE ROW LEVEL SECURITY;`

2. **Define Explicit RLS Policies**:
   - Do not leave tables without policies when RLS is enabled (which blocks all traffic).
   - Define granular policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
   - Use `auth.uid()` to restrict access to user-owned data.
   - Example (Allow public read, authenticated write):
     ```sql
     CREATE POLICY "Allow public read access" ON "table_name" FOR SELECT USING (true);
     CREATE POLICY "Allow authenticated insert" ON "table_name" FOR INSERT WITH CHECK (auth.role() = 'authenticated');
     ```

3. **Secure Key Management**:
   - **Anon Key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)**: Safe for client-side and browser usage.
   - **Service Role Key (`SUPABASE_SERVICE_ROLE_KEY`)**: Administrative bypass key. **NEVER** expose this key to the client side or client-side components. Only use it in secure server-side operations (e.g. backend tasks, webhooks, or API routes) where absolute control is required and RLS bypass is intended.
