import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// API Functions
export const memberAPI = {
  async getAll() {
    const { data, error } = await supabase.from('members').select('*');
    return { data, error };
  },
  async create(member) {
    const { data, error } = await supabase.from('members').insert([member]).select();
    return { data, error };
  },
  async update(id, updates) {
    const { data, error } = await supabase.from('members').update(updates).eq('id', id).select();
    return { data, error };
  },
  async delete(id) {
    const { error } = await supabase.from('members').delete().eq('id', id);
    return { error };
  }
};

export const contributionAPI = {
  async getAll() {
    const { data, error } = await supabase.from('contributions').select('*');
    return { data, error };
  },
  async create(contribution) {
    const { data, error } = await supabase.from('contributions').insert([contribution]).select();
    return { data, error };
  },
  async delete(id) {
    const { error } = await supabase.from('contributions').delete().eq('id', id);
    return { error };
  }
};

export const expenseAPI = {
  async getAll() {
    const { data, error } = await supabase.from('expenses').select('*');
    return { data, error };
  },
  async create(expense) {
    const { data, error } = await supabase.from('expenses').insert([expense]).select();
    return { data, error };
  },
  async delete(id) {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    return { error };
  }
};

export const loanAPI = {
  async getAll() {
    const { data, error } = await supabase.from('loans').select('*');
    return { data, error };
  },
  async create(loan) {
    const { data, error } = await supabase.from('loans').insert([loan]).select();
    return { data, error };
  },
  async update(id, updates) {
    const { data, error } = await supabase.from('loans').update(updates).eq('id', id).select();
    return { data, error };
  }
};
