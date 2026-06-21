-- 1. Create the public.users table
CREATE TABLE IF NOT EXISTS public.users (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  avatar_url TEXT,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 3. Define explicit RLS policies
CREATE POLICY "Allow public read access" ON public.users
  FOR SELECT USING (true);

CREATE POLICY "Allow individual update" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- 4. Trigger function to automatically insert new auth users into public.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, avatar_url, full_name)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'full_name'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    avatar_url = EXCLUDED.avatar_url,
    full_name = EXCLUDED.full_name;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Trigger to execute the function on auth.users insert
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Create the saved_builds table
CREATE TABLE IF NOT EXISTS public.saved_builds (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  cpu_id INTEGER REFERENCES public.cpu(id) ON DELETE CASCADE NOT NULL,
  gpu_id INTEGER REFERENCES public.gpu(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Enable RLS on saved_builds
ALTER TABLE public.saved_builds ENABLE ROW LEVEL SECURITY;

-- 8. Explicit RLS Policies for saved_builds
CREATE POLICY "Allow individual select" ON public.saved_builds
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Allow individual insert" ON public.saved_builds
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow individual update" ON public.saved_builds
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Allow individual delete" ON public.saved_builds
  FOR DELETE USING (auth.uid() = user_id);

-- 9. Allow public read access to cpu and gpu tables (required for client-side joins)
CREATE POLICY "Allow public select on cpu" ON public.cpu FOR SELECT USING (true);
CREATE POLICY "Allow public select on gpu" ON public.gpu FOR SELECT USING (true);
