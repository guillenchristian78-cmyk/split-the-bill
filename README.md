# Split the Bill

A simple bill splitter built with Next.js and Supabase.

- Split a bill **evenly** or **by item**, with tax and a tip percentage shared in proportion to what each person ordered
- **Log in** with email and password (no email confirmation)
- **Save** a split and see it later on the **History** page
- Light and dark mode

## Setup

### 1. Create a Supabase project

Sign in at [supabase.com](https://supabase.com) and create a new project (the free plan is fine).

### 2. Create the database table

In the Supabase dashboard, open **SQL Editor → New query**, paste the contents of
[`supabase/schema.sql`](supabase/schema.sql), and press **Run**.

This creates a `splits` table with Row Level Security turned on, so each user can only see,
add and delete their own splits.

### 3. Turn off email confirmation

Go to **Authentication → Sign In / Providers → Email** and switch off **Confirm email**, then save.
New accounts can then log in straight away.

### 4. Add your keys

Copy the example env file:

```bash
cp .env.local.example .env.local
```

Fill in both values from **Project Settings → API** (or the **Connect** button):

- `NEXT_PUBLIC_SUPABASE_URL`: the project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the **anon** / **publishable** key. Never use the `service_role` or secret key here.

`.env.local` is git-ignored, so your keys stay out of the repo.

### 5. Run it

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000), create an account, and start splitting.
