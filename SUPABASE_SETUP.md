# SUPABASE DATABASE SETUP - SOMITI MANAGER

## ✅ AUTOMATED SETUP SCRIPT

Create Supabase project and get these credentials:

### **What You Need:**
1. **Project URL** - looks like: `https://xxxxx.supabase.co`
2. **Anon Public Key** - looks like: `eyJhbGc...`
3. **Database Password** - for Postgres access

### **Quick Setup (5 minutes):**

1. Go to: https://supabase.com/dashboard
2. Click "New project"
3. Fill form:
   - Name: `somiti-manager`
   - Password: (create strong one, save it!)
   - Region: Auto (or choose yours)
4. Create project (wait 2-3 mins)
5. When ready, go to Settings → API
6. Copy **Project URL** and **anon public** key

### **Tables to Create:**

After project loads, go to SQL Editor and run:

```sql
-- Members table
CREATE TABLE members (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  status TEXT DEFAULT 'paid'
);

-- Contributions table
CREATE TABLE contributions (
  id SERIAL PRIMARY KEY,
  member_id INTEGER REFERENCES members(id),
  month TEXT NOT NULL,
  amount INTEGER NOT NULL,
  date TEXT NOT NULL,
  status TEXT DEFAULT 'paid'
);

-- Expenses table
CREATE TABLE expenses (
  id SERIAL PRIMARY KEY,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL
);

-- Loans table
CREATE TABLE loans (
  id SERIAL PRIMARY KEY,
  member_id INTEGER REFERENCES members(id),
  principal_amount INTEGER NOT NULL,
  total_amount INTEGER,
  monthly_installment INTEGER,
  status TEXT DEFAULT 'active'
);
```

---

## 🔗 FRONTEND INTEGRATION (Ready to implement)

Once you have credentials, update `.env.local`:

```env
REACT_APP_SUPABASE_URL=https://xxxxx.supabase.co
REACT_APP_SUPABASE_ANON_KEY=eyJhbGc...
```

Then React will auto-load data from Supabase instead of localStorage!

### **Status:**
- ✅ Supabase setup documentation ready
- ⏳ Waiting for: Project URL + Anon Key
- ⏳ Then: Frontend auto-integration (5 mins)

---

**Next: Share the credentials and I'll instantly integrate everything!**
