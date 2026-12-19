import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import jsPDF from 'jspdf';
import { createClient } from '@supabase/supabase-js';
import './App.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qzhvjdhhhqhsyvdhesty.supabase.co',
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_i6bPJyy_eMF9Oa7nZjMjRg_UaSF5xEF'
);

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Auth
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const isLoggedIn = !!session;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    setLoggingIn(false);
    if (error) {
      setLoginError('ইমেইল বা পাসওয়ার্ড ভুল');
      return;
    }
    localStorage.setItem('loginTime', Date.now().toString());
    setLoginPassword('');
  };

  const handleLogout = async () => {
    localStorage.removeItem('loginTime');
    await supabase.auth.signOut();
  };

  // Settings
  const [monthlyContribution, setMonthlyContribution] = useState(1000);
  const [tempContribution, setTempContribution] = useState(1000);
  const [savedContribution, setSavedContribution] = useState(false);
  const [loanInterestRates, setLoanInterestRates] = useState('5,8,10,12,15');
  const [tempLoanInterestRates, setTempLoanInterestRates] = useState('5,8,10,12,15');
  const [savedInterestRates, setSavedInterestRates] = useState(false);
  const [loanTerms, setLoanTerms] = useState('3,6,8,12');
  const [tempLoanTerms, setTempLoanTerms] = useState('3,6,8,12');
  const [savedTerms, setSavedTerms] = useState(false);

  // Members State
  const [members, setMembers] = useState([]);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMember, setNewMember] = useState({ name: '', mobile: '' });
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({ name: '', mobile: '' });

  useEffect(() => {
    if (!session) {
      setMembers([]);
      return;
    }
    supabase.from('members').select('id, name, mobile, status').order('id').then(({ data, error }) => {
      if (error) {
        alert('সদস্য লোড করা যায়নি: ' + error.message);
        return;
      }
      setMembers(data);
    });
  }, [session]);

  // Transaction History
  const [transactions] = useState([
    { id: 1, memberId: 1, memberName: 'রহিম আহমেদ', amount: 1000, date: '2026-12-15', month: 'ডিসেম্বর', type: 'payment' },
    { id: 2, memberId: 2, memberName: 'করিম খান', amount: 1000, date: '2026-12-14', month: 'ডিসেম্বর', type: 'payment' },
    { id: 3, memberId: 1, memberName: 'রহিম আহমেদ', amount: 1000, date: '2026-11-15', month: 'নভেম্বর', type: 'payment' },
    { id: 4, memberId: 3, memberName: 'ফাতিমা আক্তার', amount: 500, date: '2026-11-20', month: 'নভেম্বর', type: 'partial' },
  ]);
  const [selectedMonth, setSelectedMonth] = useState('সব');

  const chartData = [
    { month: 'জানু', collection: 10000, expense: 500 },
    { month: 'ফেব', collection: 12000, expense: 600 },
    { month: 'মার্চ', collection: 15000, expense: 700 },
  ];

  const kpis = [
    { label: 'মোট সংগ্রহ', value: 150000, prev: 100000, icon: '💰', gradient: 'from-blue-500 to-blue-600' },
    { label: 'বকেয়া লোন', value: 50000, prev: 40000, icon: '💳', gradient: 'from-orange-500 to-orange-600' },
    { label: 'মোট খরচ', value: 5000, prev: 6000, icon: '📉', gradient: 'from-red-500 to-red-600' },
    { label: 'ব্যালেন্স', value: 95000, prev: 54000, icon: '✨', gradient: 'from-green-500 to-green-600' },
  ];

  const [loans, setLoans] = useState([
    {
      id: 1,
      memberId: 1,
      member: 'রহিম আহমেদ',
      principal: 50000,
      interest: 10,
      term: 6,
      totalAmount: 52500,
      monthlyKisti: 8750,
      status: 'active',
      paidInstallments: 3,
      totalInstallments: 6,
      createdDate: '2026-10-01'
    },
    {
      id: 2,
      memberId: 2,
      member: 'করিম খান',
      principal: 30000,
      interest: 12,
      term: 6,
      totalAmount: 31800,
      monthlyKisti: 5300,
      status: 'active',
      paidInstallments: 2,
      totalInstallments: 6,
      createdDate: '2026-11-01'
    },
    {
      id: 3,
      memberId: 3,
      member: 'ফাতিমা আক্তার',
      principal: 20000,
      interest: 8,
      term: 3,
      totalAmount: 20400,
      monthlyKisti: 6800,
      status: 'completed',
      paidInstallments: 3,
      totalInstallments: 3,
      createdDate: '2026-09-01'
    },
  ]);

  // Loan Form State
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [loanForm, setLoanForm] = useState({
    memberId: '',
    principal: '',
    interest: 10,
    term: 6
  });

  // Expanded loan state
  const [expandedLoanId, setExpandedLoanId] = useState(null);
  const [loanView, setLoanView] = useState('active'); // 'active' | 'completed' | 'history'

  // Expenses State - with localStorage persistence
  const [expenses, setExpenses] = useState(() => {
    const saved = localStorage.getItem('expenses');
    return saved ? JSON.parse(saved) : [
      { id: 1, description: 'অফিস ভাড়া', amount: 5000, date: '2026-12-15', category: 'ভাড়া' },
      { id: 2, description: 'বিদ্যুৎ বিল', amount: 2000, date: '2026-12-10', category: 'ইউটিলিটি' },
      { id: 3, description: 'অডিট ফি', amount: 3000, date: '2026-12-05', category: 'পেশাদার' },
    ];
  });
  const [expenseForm, setExpenseForm] = useState({ description: '', amount: '', category: 'অন্যান্য', date: new Date().toISOString().split('T')[0] });
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  // Persist expenses to localStorage
  useEffect(() => {
    localStorage.setItem('expenses', JSON.stringify(expenses));
  }, [expenses]);

  // Logout confirmation
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Contribution History
  const [contributions, setContributions] = useState(() => {
    const saved = localStorage.getItem('contributions');
    return saved ? JSON.parse(saved) : [
      { id: 1, memberId: 1, month: '2026-11', amount: 15000, date: '2026-11-05', status: 'paid' },
      { id: 2, memberId: 2, month: '2026-11', amount: 15000, date: '2026-11-05', status: 'paid' },
      { id: 3, memberId: 3, month: '2026-11', amount: 15000, date: '2026-11-05', status: 'paid' },
      { id: 4, memberId: 4, month: '2026-11', amount: 15000, date: '2026-11-05', status: 'paid' },
      { id: 5, memberId: 5, month: '2026-11', amount: 15000, date: '2026-11-05', status: 'paid' },
    ];
  });
  const [showContributionHistory, setShowContributionHistory] = useState(null);
  const [contributionForm, setContributionForm] = useState({ month: '2026-01', amount: 15000, date: new Date().toISOString().split('T')[0] });

  // Persist contributions to localStorage
  useEffect(() => {
    localStorage.setItem('contributions', JSON.stringify(contributions));
  }, [contributions]);

  // Sign out 30 minutes after login
  useEffect(() => {
    const interval = setInterval(() => {
      const loginTime = localStorage.getItem('loginTime');
      if (loginTime && isLoggedIn) {
        const elapsed = (Date.now() - parseInt(loginTime)) / (1000 * 60);
        if (elapsed >= 30) {
          handleLogout();
          alert('Session expired after 30 minutes of login.');
        }
      }
    }, 60000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const menuItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: '📊' },
    { id: 'members', label: 'সদস্য', icon: '👥' },
    { id: 'loans', label: 'লোন', icon: '💳' },
    { id: 'expenses', label: 'খরচ', icon: '📉' },
    { id: 'reports', label: 'রিপোর্ট', icon: '📋' },
    { id: 'settings', label: 'সেটিংস', icon: '⚙️' },
  ];

  // Members Functions
  const addMember = async () => {
    if (!newMember.name || !newMember.mobile) {
      alert('দয়া করে সব তথ্য পূরণ করুন');
      return;
    }
    const { data, error } = await supabase
      .from('members')
      .insert({ name: newMember.name, mobile: newMember.mobile, status: 'pending' })
      .select('id, name, mobile, status')
      .single();
    if (error) {
      alert('সদস্য যোগ করা যায়নি: ' + error.message);
      return;
    }
    setMembers([...members, data]);
    setNewMember({ name: '', mobile: '' });
    setShowAddMember(false);
  };

  const startEdit = (member) => {
    setEditingId(member.id);
    setEditData({ name: member.name, mobile: member.mobile });
  };

  const saveEdit = async (id) => {
    const { error } = await supabase
      .from('members')
      .update({ name: editData.name, mobile: editData.mobile })
      .eq('id', id);
    if (error) {
      alert('সংরক্ষণ করা যায়নি: ' + error.message);
      return;
    }
    setMembers(members.map(m => (m.id === id ? { ...m, name: editData.name, mobile: editData.mobile } : m)));
    setEditingId(null);
  };

  const deleteMember = async (id) => {
    const { error } = await supabase.from('members').delete().eq('id', id);
    if (error) {
      alert('মুছে ফেলা যায়নি: ' + error.message);
      return;
    }
    setMembers(members.filter(m => m.id !== id));
  };

  const toggleStatus = async (id) => {
    const member = members.find(m => m.id === id);
    const status = member.status === 'paid' ? 'pending' : 'paid';
    const { error } = await supabase.from('members').update({ status }).eq('id', id);
    if (error) {
      alert('স্ট্যাটাস বদলানো যায়নি: ' + error.message);
      return;
    }
    setMembers(members.map(m => (m.id === id ? { ...m, status } : m)));
  };

  // Loan Functions
  const calculateLoanDetails = (principal, interest, term) => {
    const totalInterest = principal * (interest / 100) * (term / 12);
    const totalAmount = principal + totalInterest;
    const monthlyKisti = totalAmount / term;
    return { totalInterest, totalAmount, monthlyKisti };
  };

  const createLoan = () => {
    if (!loanForm.memberId || !loanForm.principal) {
      alert('দয়া করে সব তথ্য পূরণ করুন');
      return;
    }

    const member = members.find(m => m.id === parseInt(loanForm.memberId));
    const { totalAmount, monthlyKisti } = calculateLoanDetails(
      parseInt(loanForm.principal),
      loanForm.interest,
      loanForm.term
    );

    const newLoan = {
      id: Date.now(),
      memberId: parseInt(loanForm.memberId),
      member: member.name,
      principal: parseInt(loanForm.principal),
      interest: loanForm.interest,
      term: loanForm.term,
      totalAmount: Math.round(totalAmount),
      monthlyKisti: Math.round(monthlyKisti),
      status: 'active',
      paidInstallments: 0,
      totalInstallments: loanForm.term,
      createdDate: new Date().toISOString().split('T')[0]
    };

    setLoans([...loans, newLoan]);
    setLoanForm({ memberId: '', principal: '', interest: 10, term: 6 });
    setShowLoanForm(false);
  };

  const paidCount = members.filter(m => m.status === 'paid').length;
  const totalCollection = paidCount * monthlyContribution;

  if (!authReady) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">লোড হচ্ছে...</div>;
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-600 via-cyan-500 to-teal-500 flex items-center justify-center p-4">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-20 right-20 w-72 h-72 bg-white rounded-full mix-blend-multiply filter blur-3xl animate-pulse"></div>
          <div className="absolute bottom-20 left-20 w-72 h-72 bg-white rounded-full mix-blend-multiply filter blur-3xl animate-pulse delay-2000"></div>
        </div>

        <div className="relative bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md backdrop-blur-xl bg-opacity-95">
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🏦</div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-500 bg-clip-text text-transparent mb-2 leading-tight">সমিতি ম্যানেজার</h1>
            <p className="text-gray-600 text-sm">আপনার সমিতির আর্থিক ব্যবস্থাপনা সহজ করুন</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">ইমেইল</label>
              <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition" placeholder="আপনার ইমেইল" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">পাসওয়ার্ড</label>
              <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition" placeholder="পাসওয়ার্ড" />
            </div>
            {loginError && <p className="text-sm text-red-600">{loginError}</p>}
            <button type="submit" disabled={loggingIn} className="w-full bg-gradient-to-r from-teal-600 to-cyan-500 text-white py-3 rounded-lg font-semibold hover:shadow-lg transition duration-200 disabled:opacity-60">
              {loggingIn ? 'প্রবেশ করা হচ্ছে...' : 'প্রবেশ করুন'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={`bg-gradient-to-b from-gray-50 to-gray-100 text-gray-900 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-20'} flex flex-col shadow-xl border-r border-gray-200`}>
        <div className="p-6 border-b border-gray-200">
          <h1 className={`text-2xl font-black bg-gradient-to-r from-teal-600 to-cyan-500 bg-clip-text text-transparent ${!sidebarOpen && 'text-center'}`}>
            {sidebarOpen ? '💰 সমিতি' : '💰'}
          </h1>
        </div>
        <nav className="flex-1 mt-8 space-y-2 px-3">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-4 py-3 rounded-lg font-medium transition duration-200 ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-teal-600 to-cyan-500 text-white shadow-lg'
                  : 'text-gray-700 hover:bg-gray-200 hover:text-teal-700'
              }`}
              title={item.label}
            >
              <span className="text-xl mr-3">{item.icon}</span>
              {sidebarOpen && <span>{item.label}</span>}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-200">
          <button onClick={() => setShowLogoutConfirm(true)} className="w-full text-left px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 hover:text-red-800 font-medium transition">
            {sidebarOpen ? '🚪 লগআউট' : '🚪'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
              title="Toggle sidebar"
            >
              <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-pink-600 bg-clip-text text-transparent">সমিতি ম্যানেজার</h1>
          </div>
          <div className="text-sm text-gray-600 font-medium">📅 {new Date().toLocaleDateString('bn-BD')}</div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto">
          {activeTab === 'dashboard' && (
            <div className="p-4 md:p-8 space-y-4 md:space-y-8 max-w-full md:max-w-7xl mx-auto">
              <div className="mb-6 md:mb-8">
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-1 md:mb-2">স্বাগতম 👋</h2>
                <p className="text-sm md:text-base text-gray-600">আপনার সমিতির আর্থিক অবস্থা এক নজরে দেখুন</p>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
                {kpis.map((kpi, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-xl transform hover:-translate-y-1 transition duration-200 group"
                  >
                    <div className={`bg-gradient-to-br ${kpi.gradient} w-14 h-14 rounded-lg flex items-center justify-center text-2xl mb-4 group-hover:scale-110 transition shadow-lg`}>
                      {kpi.icon}
                    </div>
                    <p className="text-gray-600 text-xs md:text-sm font-medium uppercase tracking-wide">{kpi.label}</p>
                    <p className="text-xl md:text-3xl font-bold text-gray-900 mt-1 md:mt-2">৳{kpi.value.toLocaleString()}</p>
                    <p className="text-xs text-gray-500 mt-2 md:mt-3">ছিল ৳{kpi.prev.toLocaleString()}</p>
                    <div className="mt-4 inline-block px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                      ↑ {(((kpi.value - kpi.prev) / kpi.prev) * 100).toFixed(0)}%
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:gap-6">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 p-3 md:p-6">
                  <p className="text-blue-900 font-semibold text-xs md:text-sm uppercase">সক্রিয় সদস্য</p>
                  <p className="text-2xl md:text-4xl font-black text-blue-600 mt-1 md:mt-2">{members.length}</p>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 p-3 md:p-6">
                  <p className="text-purple-900 font-semibold text-xs md:text-sm uppercase">পেমেন্ট পাওয়া</p>
                  <p className="text-2xl md:text-4xl font-black text-purple-600 mt-1 md:mt-2">{paidCount}/{members.length}</p>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 p-3 md:p-6">
                  <p className="text-green-900 font-semibold text-xs md:text-sm uppercase">এই মাসের সংগ্রহ</p>
                  <p className="text-lg md:text-4xl font-black text-green-600 mt-1 md:mt-2">৳{totalCollection.toLocaleString()}</p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 shadow-sm hover:shadow-lg transition">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-6">📈 মাসিক সংগ্রহ ট্রেন্ড</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={chartData}>
                      <defs>
                        <linearGradient id="colorCollection" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="0" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" stroke="#999" />
                      <YAxis stroke="#999" />
                      <Tooltip contentStyle={{ background: '#fff', border: '1px solid #ccc', borderRadius: '8px' }} />
                      <Line type="monotone" dataKey="collection" stroke="#4f46e5" strokeWidth={3} dot={{ fill: '#4f46e5', r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 shadow-sm hover:shadow-lg transition">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-6">💰 সংগ্রহ ও খরচ তুলনা</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="0" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" stroke="#999" />
                      <YAxis stroke="#999" />
                      <Tooltip contentStyle={{ background: '#fff', border: '1px solid #ccc', borderRadius: '8px' }} />
                      <Bar dataKey="collection" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="expense" fill="#ef4444" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="p-4 md:p-8 max-w-full md:max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 md:mb-8">
                <div>
                  <h2 className="text-2xl md:text-3xl font-bold text-gray-900">👥 সদস্য ব্যবস্থাপনা</h2>
                  <p className="text-xs md:text-sm text-gray-600 mt-1">মোট সদস্য: {members.length} | পেমেন্ট পাওয়া: {paidCount}</p>
                </div>
                <button
                  onClick={() => setShowAddMember(!showAddMember)}
                  className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 md:px-4 py-2 rounded-lg font-medium text-sm text-sm md:text-base hover:shadow-lg transition whitespace-nowrap"
                >
                  {showAddMember ? '✕ বাতিল' : '+ নতুন সদস্য'}
                </button>
              </div>

              {/* Add Member Form */}
              {showAddMember && (
                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 mb-4 md:mb-6 shadow-lg">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-4">নতুন সদস্য যোগ করুন</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4">
                    <input
                      type="text"
                      placeholder="সদস্যের নাম"
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      className="px-3 md:px-4 py-2 md:py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                    />
                    <input
                      type="tel"
                      placeholder="মোবাইল নম্বর"
                      value={newMember.mobile}
                      onChange={(e) => setNewMember({ ...newMember, mobile: e.target.value })}
                      className="px-3 md:px-4 py-2 md:py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                    />
                  </div>
                  <button
                    onClick={addMember}
                    className="mt-4 w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-3 rounded-lg font-semibold hover:shadow-lg transition"
                  >
                    ✓ সদস্য যোগ করুন
                  </button>
                </div>
              )}

              {/* Members Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className={`rounded-xl border p-4 md:p-5 shadow-sm hover:shadow-md transition ${
                      member.status === 'paid'
                        ? 'bg-green-50 border-green-100'
                        : 'bg-orange-50 border-orange-100'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        {editingId === member.id ? (
                          <input
                            type="text"
                            value={editData.name}
                            onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                            className="w-full text-lg md:text-xl font-bold px-2 py-1 rounded border-2 border-teal-500 focus:outline-none mb-2"
                          />
                        ) : (
                          <h3 className="text-lg md:text-xl font-bold text-gray-900">{member.name}</h3>
                        )}
                        {editingId === member.id ? (
                          <input
                            type="tel"
                            value={editData.mobile}
                            onChange={(e) => setEditData({ ...editData, mobile: e.target.value })}
                            className="w-full text-sm px-2 py-1 rounded border-2 border-teal-500 focus:outline-none text-gray-600"
                          />
                        ) : (
                          <p className="text-sm text-gray-600">☎️ {member.mobile}</p>
                        )}
                      </div>
                      <span className={`text-sm font-bold px-2 py-1 rounded ${
                        member.status === 'paid'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-orange-100 text-orange-700'
                      }`}>
                        {member.status === 'paid' ? '✓' : '⏳'}
                      </span>
                    </div>

                    {/* Amount - Simplified */}
                    <div className="mb-3 pb-3 border-b border-gray-100">
                      <p className="text-xs text-gray-500 mb-1">মাসিক অবদান</p>
                      <p className="text-lg md:text-xl font-bold text-teal-600">৳{monthlyContribution.toLocaleString()}</p>
                    </div>

                    {/* Status Toggle - Simpler */}
                    <div className="mb-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <button
                          onClick={() => toggleStatus(member.id)}
                          className={`relative inline-flex h-5 w-10 items-center rounded-full transition ${
                            member.status === 'paid' ? 'bg-green-300' : 'bg-orange-300'
                          }`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                            member.status === 'paid' ? 'translate-x-5' : 'translate-x-0.5'
                          }`}/>
                        </button>
                        <span className="text-xs font-medium text-gray-700">
                          {member.status === 'paid' ? 'পেমেন্ট হয়েছে' : 'পেন্ডিং'}
                        </span>
                      </label>
                    </div>

                    {/* Only show Contribution History button - NO Edit/Delete in Members tab */}
                    {editingId !== member.id && (
                      <button
                        onClick={() => setShowContributionHistory(member.id)}
                        className="w-full bg-teal-100 text-teal-700 px-3 py-2 rounded-lg font-medium text-xs hover:bg-teal-200 transition"
                      >
                        📊 অবদান ইতিহাস
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Contribution History Modal */}
              {showContributionHistory && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                  <div className="bg-white rounded-xl border-2 border-teal-200 p-6 max-w-md w-full max-h-96 overflow-y-auto">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-bold text-gray-900">📊 অবদান ইতিহাস</h3>
                      <button onClick={() => setShowContributionHistory(null)} className="text-gray-500 hover:text-gray-700 text-2xl">✕</button>
                    </div>

                    {/* Contribution List */}
                    <div className="space-y-2 mb-4">
                      {contributions.filter(c => c.memberId === showContributionHistory).map(c => (
                        <div key={c.id} className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg p-3 flex justify-between items-center border border-teal-200">
                          <div>
                            <p className="font-semibold text-gray-900 text-sm">{new Date(c.date).toLocaleDateString('bn-BD')}</p>
                            <p className="text-xs text-gray-600">{c.month}</p>
                          </div>
                          <p className="font-bold text-teal-600 text-sm">৳{c.amount.toLocaleString()}</p>
                        </div>
                      ))}
                    </div>

                    {/* Add New Contribution */}
                    <div className="border-t pt-4">
                      <h4 className="text-sm font-bold text-gray-900 mb-3">নতুন অবদান যোগ করুন</h4>
                      <input
                        type="month"
                        value={contributionForm.month}
                        onChange={(e) => setContributionForm({...contributionForm, month: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <input
                        type="number"
                        value={contributionForm.amount}
                        onChange={(e) => setContributionForm({...contributionForm, amount: parseInt(e.target.value)})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        placeholder="পরিমাণ"
                      />
                      <input
                        type="date"
                        value={contributionForm.date}
                        onChange={(e) => setContributionForm({...contributionForm, date: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        onClick={() => {
                          setContributions([...contributions, {
                            id: Math.max(...contributions.map(c => c.id), 0) + 1,
                            memberId: showContributionHistory,
                            month: contributionForm.month,
                            amount: contributionForm.amount,
                            date: contributionForm.date,
                            status: 'paid'
                          }]);
                          setContributionForm({ month: '2026-01', amount: 15000, date: new Date().toISOString().split('T')[0] });
                        }}
                        className="w-full bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-3 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                      >
                        ✓ যোগ করুন
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'loans' && (
            <div className="p-4 md:p-8 max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900">💳 লোন ব্যবস্থাপনা</h2>
                <button
                  onClick={() => setShowLoanForm(!showLoanForm)}
                  className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 md:px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition text-sm md:text-base"
                >
                  + নতুন লোন
                </button>
              </div>

              {/* Active/Completed/History Toggle */}
              <div className="flex gap-2 md:gap-3 mb-6 flex-wrap">
                <button
                  onClick={() => setLoanView('active')}
                  className={`px-3 md:px-4 py-2 rounded-lg font-medium text-sm transition text-sm md:text-base ${
                    loanView === 'active'
                      ? 'bg-teal-600 text-white shadow-lg'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  📋 সক্রিয় ({loans.filter(l => l.status !== 'completed').length})
                </button>
                <button
                  onClick={() => setLoanView('completed')}
                  className={`px-3 md:px-4 py-2 rounded-lg font-medium text-sm transition text-sm md:text-base ${
                    loanView === 'completed'
                      ? 'bg-green-600 text-white shadow-lg'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  ✓ পরিশোধিত ({loans.filter(l => l.status === 'completed').length})
                </button>
                <button
                  onClick={() => setLoanView('history')}
                  className={`px-3 md:px-4 py-2 rounded-lg font-medium text-sm transition text-sm md:text-base ${
                    loanView === 'history'
                      ? 'bg-blue-600 text-white shadow-lg'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  📊 হিস্টোরি
                </button>
              </div>

              {/* Loan Form */}
              {showLoanForm && (
                <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-6 mb-8 shadow-sm">
                  <h3 className="text-lg font-bold text-gray-900 mb-6">লোন তৈরি করুন</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                    <div>
                      <label className="block font-semibold text-gray-900 mb-2">সদস্য নির্বাচন:</label>
                      <select
                        value={loanForm.memberId}
                        onChange={(e) => setLoanForm({ ...loanForm, memberId: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        <option value="">-- সদস্য বেছে নিন --</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-900 mb-2">লোনের পরিমাণ:</label>
                      <input
                        type="number"
                        value={loanForm.principal}
                        onChange={(e) => setLoanForm({ ...loanForm, principal: e.target.value })}
                        placeholder="টাকা"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-900 mb-2">সুদের হার (%):</label>
                      <select
                        value={loanForm.interest}
                        onChange={(e) => setLoanForm({ ...loanForm, interest: parseInt(e.target.value) })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        {loanInterestRates.split(',').map((rate) => (
                          <option key={rate} value={parseInt(rate)}>{rate}%</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-900 mb-2">মেয়াদ (মাস):</label>
                      <select
                        value={loanForm.term}
                        onChange={(e) => setLoanForm({ ...loanForm, term: parseInt(e.target.value) })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        {loanTerms.split(',').map((term) => (
                          <option key={term} value={parseInt(term)}>{term} মাস</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {loanForm.principal && (
                    <div className="mt-6 p-4 bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg border border-teal-200">
                      {(() => {
                        const { totalInterest, totalAmount, monthlyKisti } = calculateLoanDetails(
                          parseInt(loanForm.principal),
                          loanForm.interest,
                          loanForm.term
                        );
                        return (
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                            <div>
                              <p className="text-xs text-gray-600">সুদ</p>
                              <p className="text-lg font-bold text-gray-900">৳{totalInterest.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-600">মোট</p>
                              <p className="text-lg font-bold text-gray-900">৳{totalAmount.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-600">মাসিক</p>
                              <p className="text-lg font-bold text-teal-600">৳{monthlyKisti.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-600">কিস্তি</p>
                              <p className="text-lg font-bold text-gray-900">{loanForm.term}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div className="mt-6 flex gap-3">
                    <button
                      onClick={createLoan}
                      className="flex-1 bg-gradient-to-r from-green-600 to-green-700 text-white py-2 md:py-3 rounded-lg font-semibold hover:shadow-lg transition"
                    >
                      ✓ লোন তৈরি করুন
                    </button>
                    <button
                      onClick={() => setShowLoanForm(false)}
                      className="flex-1 bg-gray-300 text-gray-900 py-2 md:py-3 rounded-lg font-semibold hover:bg-gray-400 transition"
                    >
                      ✕ বাতিল
                    </button>
                  </div>
                </div>
              )}

              {/* Loans Grid or History */}
              {loanView !== 'history' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-min items-start">
                {loans.filter(loan => loanView === 'completed' ? loan.status === 'completed' : loan.status !== 'completed').map((loan) => (
                  <div
                    key={loan.id}
                    className={`bg-white rounded-xl border-2 border-gray-200 overflow-hidden transition cursor-pointer ${
                      expandedLoanId === loan.id
                        ? 'hover:shadow-lg'
                        : 'hover:shadow-lg hover:bg-gradient-to-r hover:from-teal-50 hover:to-cyan-50'
                    }`}
                  >
                    {/* Card Header - Click to expand */}
                    <div
                      onClick={() => setExpandedLoanId(expandedLoanId === loan.id ? null : loan.id)}
                      className="p-4 transition"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">{loan.member}</h3>
                          <p className="text-xs text-gray-600 mt-1">৳{loan.principal.toLocaleString()} @ {loan.interest}% ({loan.term} মাস)</p>
                        </div>
                        <span className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${
                          loan.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {loan.paidInstallments}/{loan.totalInstallments}
                        </span>
                      </div>

                      <div className="bg-gray-200 rounded-lg h-2 overflow-hidden mb-3">
                        <div
                          className="bg-gradient-to-r from-teal-600 to-cyan-500 h-full transition-all"
                          style={{ width: `${(loan.paidInstallments / loan.totalInstallments) * 100}%` }}
                        ></div>
                      </div>

                      <div className="text-center">
                        <p className="text-sm font-bold text-gray-900">মাসিক: ৳{loan.monthlyKisti.toLocaleString()}</p>
                        <p className="text-xs text-gray-600 mt-1">{expandedLoanId === loan.id ? '▲ বিস্তারিত দেখুন' : '▼ বিস্তারিত দেখুন'}</p>
                      </div>
                    </div>

                    {/* Expanded Details */}
                    {expandedLoanId === loan.id && (
                      <div className="border-t-2 border-gray-200 p-4 bg-gradient-to-b from-gray-50 to-white">
                        {/* Summary */}
                        <div className="grid grid-cols-2 gap-3 mb-4 pb-4 border-b border-gray-200">
                          <div className="text-center">
                            <p className="text-xs text-gray-600">মোট টাকা</p>
                            <p className="font-bold text-gray-900">৳{loan.totalAmount.toLocaleString()}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xs text-gray-600">বাকি</p>
                            <p className="font-bold text-orange-600">৳{((loan.totalInstallments - loan.paidInstallments) * loan.monthlyKisti).toLocaleString()}</p>
                          </div>
                        </div>

                        {/* Installments List - Table format */}
                        <p className="text-xs font-bold text-gray-900 mb-3">কিস্তি সূচি (টগল করে পরিশোধ চিহ্নিত করুন):</p>
                        <div className="space-y-2">
                          {Array.from({ length: loan.totalInstallments }).map((_, idx) => {
                            const dueDate = new Date(loan.createdDate);
                            dueDate.setMonth(dueDate.getMonth() + idx + 1);
                            const isPaid = idx < loan.paidInstallments;

                            return (
                              <div
                                key={idx}
                                className={`flex items-center justify-between p-3 rounded-lg border ${
                                  isPaid
                                    ? 'border-green-200 bg-green-50 hover:bg-green-100'
                                    : 'border-red-200 bg-red-50 hover:bg-red-100'
                                } transition`}
                              >
                                {/* Left: Installment Details */}
                                <div className="flex-1">
                                  <p className="text-xs font-bold text-gray-900">
                                    #{idx + 1} - {dueDate.toLocaleDateString('bn-BD')}
                                  </p>
                                  <p className="text-xs text-gray-600 mt-1">৳{loan.monthlyKisti.toLocaleString()}</p>
                                </div>

                                {/* Right: Toggle Button */}
                                <button
                                  onClick={() => {
                                    if (isPaid) {
                                      setLoans(loans.map(l => l.id === loan.id ? { ...l, paidInstallments: loan.paidInstallments - 1 } : l));
                                    } else {
                                      setLoans(loans.map(l => l.id === loan.id ? { ...l, paidInstallments: loan.paidInstallments + 1 } : l));
                                    }
                                  }}
                                  className={`ml-4 relative inline-flex h-7 w-14 items-center rounded-full transition cursor-pointer flex-shrink-0 ${
                                    isPaid ? 'bg-green-500' : 'bg-red-500'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${
                                      isPaid ? 'translate-x-7' : 'translate-x-1'
                                    }`}
                                  />
                                </button>
                                <span className={`ml-2 text-xs font-semibold px-2 py-1 rounded whitespace-nowrap ${
                                  isPaid
                                    ? 'bg-green-200 text-green-800'
                                    : 'bg-red-200 text-red-800'
                                }`}>
                                  {isPaid ? '✓ পরিশোধ' : '✕ বাকি'}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Full Details */}
                        <div className="mt-4 pt-4 border-t border-gray-200 text-xs text-gray-600">
                          <p>শুরু তারিখ: {new Date(loan.createdDate).toLocaleDateString('bn-BD')}</p>
                          <p>মোট সুদ: ৳{(loan.totalAmount - loan.principal).toLocaleString()}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              ) : (
              // Loan History View
              <div className="bg-white rounded-xl border-2 border-gray-200 p-4 md:p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-6">📊 লোন হিস্টোরি</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 border-b-2 border-gray-300">
                      <tr>
                        <th className="px-4 py-3 text-left font-bold text-gray-900">সদস্য</th>
                        <th className="px-4 py-3 text-center font-bold text-gray-900">লোন সংখ্যা</th>
                        <th className="px-4 py-3 text-right font-bold text-gray-900">মোট টাকা</th>
                        <th className="px-4 py-3 text-left font-bold text-gray-900">শেষ লোন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(loans.reduce((acc, loan) => {
                        if (!acc[loan.member]) {
                          acc[loan.member] = { count: 0, total: 0, lastDate: loan.createdDate };
                        }
                        acc[loan.member].count += 1;
                        acc[loan.member].total += loan.principal;
                        if (new Date(loan.createdDate) > new Date(acc[loan.member].lastDate)) {
                          acc[loan.member].lastDate = loan.createdDate;
                        }
                        return acc;
                      }, {})).sort((a, b) => b[1].total - a[1].total).map(([member, data]) => (
                        <tr key={member} className="border-b border-gray-200 hover:bg-gray-50">
                          <td className="px-4 py-3 font-semibold text-gray-900">{member}</td>
                          <td className="px-4 py-3 text-center text-gray-700">{data.count}x</td>
                          <td className="px-4 py-3 text-right font-bold text-teal-600">৳{data.total.toLocaleString()}</td>
                          <td className="px-4 py-3 text-gray-600 text-xs">{new Date(data.lastDate).toLocaleDateString('bn-BD')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="p-4 md:p-8 max-w-6xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">📋 রিপোর্ট</h2>

              {/* Financial Summary - KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 p-5 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">মোট সংগ্রহ</p>
                  <p className="text-xl md:text-2xl font-bold text-green-600">৳{transactions.reduce((sum, t) => sum + t.amount, 0).toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-2">{transactions.length} লেনদেন</p>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-200 p-5 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">সক্রিয় লোন</p>
                  <p className="text-xl md:text-2xl font-bold text-blue-600">৳{loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.principal, 0).toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-2">{loans.filter(l => l.status === 'active').length} টি লোন</p>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-200 p-5 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">মোট সুদ আয়</p>
                  <p className="text-xl md:text-2xl font-bold text-purple-600">৳{loans.reduce((sum, l) => { const int = l.principal * (l.interest / 100) * (l.term / 12); return sum + int; }, 0).toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-2">সব লোন থেকে</p>
                </div>

                <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl border-2 border-orange-200 p-5 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">সদস্য সংখ্যা</p>
                  <p className="text-xl md:text-2xl font-bold text-orange-600">{members.length}</p>
                  <p className="text-xs text-gray-500 mt-2">মোট সক্রিয় সদস্য</p>
                </div>
              </div>

              {/* Month Filter */}
              <div className="mb-6 flex flex-col sm:flex-row gap-3 sm:gap-4 items-start sm:items-center">
                <label className="font-semibold text-gray-900">মাস নির্বাচন করুন:</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option>সব</option>
                  <option>ডিসেম্বর</option>
                  <option>নভেম্বর</option>
                  <option>অক্টোবর</option>
                </select>
              </div>

              {/* Member-wise Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {members.map((member) => {
                  const memberTransactions = transactions.filter(t =>
                    t.memberId === member.id && (selectedMonth === 'সব' || t.month === selectedMonth)
                  );
                  const totalPaid = memberTransactions.reduce((sum, t) => sum + t.amount, 0);
                  const expectedAmount = monthlyContribution * (selectedMonth === 'সব' ? memberTransactions.length : 1);

                  return (
                    <div key={member.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">{member.name}</h3>
                          <p className="text-sm text-gray-600">{member.mobile}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          member.status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {member.status === 'paid' ? '✓ পেমেন্ট' : '✕ বাকি'}
                        </span>
                      </div>

                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">মোট পেমেন্ট:</span>
                          <span className="font-bold text-gray-900">৳{totalPaid.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">প্রত্যাশিত:</span>
                          <span className="font-bold text-gray-900">৳{expectedAmount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">বাকি:</span>
                          <span className={`font-bold ${totalPaid >= expectedAmount ? 'text-green-600' : 'text-red-600'}`}>
                            ৳{(expectedAmount - totalPaid).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {memberTransactions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <p className="text-xs font-semibold text-gray-900 mb-2">লেনদেন:</p>
                          <ul className="text-xs space-y-1">
                            {memberTransactions.map((trans) => (
                              <li key={trans.id} className="text-gray-600 flex justify-between">
                                <span>{trans.month} - ৳{trans.amount.toLocaleString()}</span>
                                <span className="text-green-600 font-semibold">✓</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Transaction History */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="px-6 py-4 bg-gradient-to-r from-teal-50 to-cyan-50 border-b border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900">📝 লেনদেনের ইতিহাস</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">নাম</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">মাস</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">তারিখ</th>
                        <th className="px-4 py-3 text-right font-semibold text-gray-900">পরিমাণ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedMonth === 'সব' ? transactions : transactions.filter(t => t.month === selectedMonth)).map((trans) => (
                        <tr key={trans.id} className="border-b border-gray-200 hover:bg-gray-50 transition">
                          <td className="px-4 py-3 font-medium text-gray-900">{trans.memberName}</td>
                          <td className="px-4 py-3 text-gray-600">{trans.month}</td>
                          <td className="px-4 py-3 text-gray-600 text-xs">{trans.date}</td>
                          <td className="px-4 py-3 text-right font-bold text-gray-900">৳{trans.amount.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="p-4 md:p-8 max-w-full md:max-w-6xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4 md:mb-6">⚙️ সেটিংস</h2>
              <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-8 shadow-sm">
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    মাসিক জমার পরিমাণ
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">সব সদস্যের জন্য প্রতি মাসে জমা দিতে হবে এমন পরিমাণ নির্ধারণ করুন</p>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 md:gap-3">
                    <input
                      type="number"
                      value={tempContribution}
                      onChange={(e) => setTempContribution(parseInt(e.target.value) || 1000)}
                      className="px-3 md:px-6 py-2 md:py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base md:text-lg font-semibold w-28 md:w-32"
                    />
                    <span className="text-gray-700 font-medium">টাকা</span>
                    <button
                      onClick={() => {
                        setMonthlyContribution(tempContribution);
                        setSavedContribution(true);
                        setTimeout(() => setSavedContribution(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedContribution && (
                    <p className="text-sm text-green-600 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  <p className="text-sm text-blue-600 mt-4">মোট প্রত্যাশিত: ৳{monthlyContribution.toLocaleString()} × {members.length} সদস্য = ৳{(monthlyContribution * members.length).toLocaleString()}</p>
                </div>

                {/* Loan Interest Rates */}
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    লোন সুদের হার (%)
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">কমা (,) দিয়ে আলাদা করুন। যেমন: 5,8,10,12,15</p>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 md:gap-3">
                    <input
                      type="text"
                      value={tempLoanInterestRates}
                      onChange={(e) => setTempLoanInterestRates(e.target.value)}
                      className="px-3 md:px-6 py-2 md:py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base md:text-lg font-semibold flex-1"
                    />
                    <button
                      onClick={() => {
                        setLoanInterestRates(tempLoanInterestRates);
                        setSavedInterestRates(true);
                        setTimeout(() => setSavedInterestRates(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedInterestRates && (
                    <p className="text-sm text-green-600 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  <p className="text-sm text-blue-600 mt-4">বর্তমান: {loanInterestRates}</p>
                </div>

                {/* Loan Terms */}
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    লোন মেয়াদ (মাস)
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">কমা (,) দিয়ে আলাদা করুন। যেমন: 3,6,8,12</p>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 md:gap-3">
                    <input
                      type="text"
                      value={tempLoanTerms}
                      onChange={(e) => setTempLoanTerms(e.target.value)}
                      className="px-3 md:px-6 py-2 md:py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base md:text-lg font-semibold flex-1"
                    />
                    <button
                      onClick={() => {
                        setLoanTerms(tempLoanTerms);
                        setSavedTerms(true);
                        setTimeout(() => setSavedTerms(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedTerms && (
                    <p className="text-sm text-green-600 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  <p className="text-sm text-blue-600 mt-4">বর্তমান: {loanTerms}</p>
                </div>

                {/* Member Management Section */}
                <div className="mb-6 md:mb-8 pt-6 md:pt-8 border-t-2 border-gray-200">
                  <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-4 md:mb-6">👥 সদস্য পরিচালনা</h3>
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100">
                          <tr>
                            <th className="px-4 py-3 text-left font-semibold text-gray-900">নাম</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-900">মোবাইল</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-900">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody>
                          {members.map((member) => (
                            editingId === member.id ? (
                            <tr key={member.id} className="border-b border-gray-200 bg-teal-50">
                              <td className="px-4 py-3">
                                <input
                                  type="text"
                                  value={editData.name}
                                  onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                                  className="w-full px-2 py-1 rounded border border-teal-400 focus:outline-none text-sm"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="tel"
                                  value={editData.mobile}
                                  onChange={(e) => setEditData({ ...editData, mobile: e.target.value })}
                                  className="w-full px-2 py-1 rounded border border-teal-400 focus:outline-none text-xs"
                                />
                              </td>
                              <td className="px-4 py-3 flex gap-2">
                                <button
                                  onClick={() => saveEdit(member.id)}
                                  className="bg-teal-600 text-white px-3 py-1 rounded text-xs font-medium hover:bg-teal-700"
                                >
                                  ✓ সংরক্ষণ
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="bg-gray-200 text-gray-800 px-3 py-1 rounded text-xs font-medium hover:bg-gray-300"
                                >
                                  ✕ বাতিল
                                </button>
                              </td>
                            </tr>
                            ) : (
                            <tr key={member.id} className="border-b border-gray-200 hover:bg-gray-50">
                              <td className="px-4 py-3 font-medium text-gray-900">{member.name}</td>
                              <td className="px-4 py-3 text-gray-600 text-xs">{member.mobile}</td>
                              <td className="px-4 py-3 space-x-2 flex gap-2">
                                <button
                                  onClick={() => startEdit(member)}
                                  className="bg-blue-600 text-white px-3 py-1 rounded text-xs font-medium hover:bg-blue-700"
                                >
                                  ✏️ সম্পাদনা
                                </button>
                                <button
                                  onClick={() => {
                                    if (window.confirm(`${member.name} কে মুছুন?`)) {
                                      deleteMember(member.id);
                                    }
                                  }}
                                  className="bg-red-600 text-white px-3 py-1 rounded text-xs font-medium hover:bg-red-700"
                                >
                                  🗑️ মুছুন
                                </button>
                              </td>
                            </tr>
                            )
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Export Section */}
                <div className="mb-6 md:mb-8 pt-6 md:pt-8 border-t-2 border-gray-200">
                  <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-4 md:mb-6">📥 রপ্তানি</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                    {/* Members Export PDF */}
                    <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-200 p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">👥</div>
                        <div>
                          <h4 className="font-bold text-gray-900">সদস্য তালিকা</h4>
                          <p className="text-xs text-gray-600">PDF ফরম্যাট</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          const pdf = new jsPDF();
                          pdf.text('সমিতি ম্যানেজার - সদস্য তালিকা', 20, 20);
                          pdf.text(`তারিখ: ${new Date().toLocaleDateString('bn-BD')}`, 20, 30);
                          let y = 45;
                          pdf.setFontSize(10);
                          pdf.text('নাম | মোবাইল | অবস্থা', 20, y);
                          y += 10;
                          members.forEach(m => {
                            pdf.text(`${m.name} | ${m.mobile} | ${m.status}`, 20, y);
                            y += 10;
                            if (y > 270) { pdf.addPage(); y = 20; }
                          });
                          pdf.save('members_' + new Date().toLocaleDateString('bn-BD') + '.pdf');
                        }}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        📄 PDF রপ্তানি করুন
                      </button>
                    </div>

                    {/* Reports Export PDF */}
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">📊</div>
                        <div>
                          <h4 className="font-bold text-gray-900">আর্থিক রিপোর্ট</h4>
                          <p className="text-xs text-gray-600">সংগ্রহ ও লোন</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          const pdf = new jsPDF();
                          pdf.text('সমিতি ম্যানেজার - আর্থিক রিপোর্ট', 20, 20);
                          pdf.text(`তারিখ: ${new Date().toLocaleDateString('bn-BD')}`, 20, 30);
                          pdf.setFontSize(10);
                          pdf.text(`মোট সংগ্রহ: ৳${transactions.reduce((s,t)=>s+t.amount,0).toLocaleString()}`, 20, 50);
                          pdf.text(`সক্রিয় লোন: ৳${loans.filter(l=>l.status==='active').reduce((s,l)=>s+l.principal,0).toLocaleString()}`, 20, 65);
                          pdf.text(`মোট সুদ আয়: ৳${loans.reduce((s,l)=>{const i=l.principal*(l.interest/100)*(l.term/12);return s+i;},0).toLocaleString()}`, 20, 80);
                          pdf.text(`সদস্য সংখ্যা: ${members.length}`, 20, 95);
                          pdf.save('report_' + new Date().toLocaleDateString('bn-BD') + '.pdf');
                        }}
                        className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        📄 PDF রপ্তানি করুন
                      </button>
                    </div>

                    {/* Loans Export PDF */}
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-200 p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">💰</div>
                        <div>
                          <h4 className="font-bold text-gray-900">লোন রেকর্ড</h4>
                          <p className="text-xs text-gray-600">সব লোনের বিবরণ</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          const pdf = new jsPDF();
                          pdf.text('সমিতি ম্যানেজার - লোন রেকর্ড', 20, 20);
                          pdf.text(`তারিখ: ${new Date().toLocaleDateString('bn-BD')}`, 20, 30);
                          let y = 45;
                          pdf.setFontSize(9);
                          pdf.text('সদস্য | মূল | সুদ | মাসিক কিস্তি', 20, y);
                          y += 8;
                          loans.forEach(l => {
                            const kisti = (l.principal + (l.principal * (l.interest/100) * (l.term/12))) / l.term;
                            pdf.text(`${l.member} | ৳${l.principal} | ${l.interest}% | ৳${kisti.toFixed(0)}`, 20, y);
                            y += 8;
                            if (y > 270) { pdf.addPage(); y = 20; }
                          });
                          pdf.save('loans_' + new Date().toLocaleDateString('bn-BD') + '.pdf');
                        }}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        📄 PDF রপ্তানি করুন
                      </button>
                    </div>

                    {/* Print */}
                    <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl border-2 border-orange-200 p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">🖨️</div>
                        <div>
                          <h4 className="font-bold text-gray-900">প্রিন্ট করুন</h4>
                          <p className="text-xs text-gray-600">সম্পূর্ণ ড্যাশবোর্ড</p>
                        </div>
                      </div>
                      <button
                        onClick={() => window.print()}
                        className="w-full bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg font-semibold transition"
                      >
                        🖨️ পৃষ্ঠা প্রিন্ট করুন
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="p-4 md:p-8 max-w-6xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">📉 খরচ ব্যবস্থাপনা</h2>

              {/* Add Expense Button */}
              <button
                onClick={() => setShowExpenseForm(!showExpenseForm)}
                className="mb-6 bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
              >
                ➕ নতুন খরচ যোগ করুন
              </button>

              {/* Add Expense Form */}
              {showExpenseForm && (
                <div className="bg-white rounded-xl border-2 border-teal-200 p-6 mb-8">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">নতুন খরচ রেকর্ড</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <input
                      type="text"
                      placeholder="খরচের বর্ণনা"
                      value={expenseForm.description}
                      onChange={(e) => setExpenseForm({...expenseForm, description: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <input
                      type="number"
                      placeholder="পরিমাণ (টাকা)"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <select
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({...expenseForm, category: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option>ভাড়া</option>
                      <option>ইউটিলিটি</option>
                      <option>পেশাদার</option>
                      <option>রক্ষণাবেক্ষণ</option>
                      <option>অন্যান্য</option>
                    </select>
                    <input
                      type="date"
                      value={expenseForm.date}
                      onChange={(e) => setExpenseForm({...expenseForm, date: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        if (expenseForm.description && expenseForm.amount) {
                          setExpenses([...expenses, {...expenseForm, id: Math.max(...expenses.map(e=>e.id), 0)+1, amount: parseInt(expenseForm.amount)}]);
                          setExpenseForm({ description: '', amount: '', category: 'অন্যান্য', date: new Date().toISOString().split('T')[0] });
                          setShowExpenseForm(false);
                        }
                      }}
                      className="bg-gradient-to-r from-teal-600 to-cyan-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                    <button
                      onClick={() => setShowExpenseForm(false)}
                      className="bg-gray-300 hover:bg-gray-400 text-gray-900 px-4 py-2 rounded-lg text-sm font-semibold transition"
                    >
                      ✕ বাতিল করুন
                    </button>
                  </div>
                </div>
              )}

              {/* Expense Summary - KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl border-2 border-teal-200 p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">মোট খরচ</p>
                  <p className="text-xl md:text-2xl font-bold text-teal-600">৳{expenses.reduce((s,e)=>s+e.amount,0).toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-2">{expenses.length} টি রেকর্ড</p>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200 p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">এই মাসের খরচ</p>
                  <p className="text-xl md:text-2xl font-bold text-blue-600">৳{expenses.filter(e=>e.date.startsWith(new Date().toISOString().split('-').slice(0,2).join('-'))).reduce((s,e)=>s+e.amount,0).toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-2">চলমান মাস</p>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-200 p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-2">গড় খরচ</p>
                  <p className="text-xl md:text-2xl font-bold text-purple-600">৳{expenses.length > 0 ? Math.round(expenses.reduce((s,e)=>s+e.amount,0)/expenses.length).toLocaleString() : 0}</p>
                  <p className="text-xs text-gray-500 mt-2">প্রতি রেকর্ড</p>
                </div>
              </div>

              {/* Expenses List */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="px-6 py-4 bg-gradient-to-r from-teal-50 to-cyan-50 border-b border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900">📋 খরচের রেকর্ড</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-3 text-left font-semibold text-gray-900">বর্ণনা</th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-900">বিভাগ</th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-900">তারিখ</th>
                        <th className="px-6 py-3 text-right font-semibold text-gray-900">পরিমাণ</th>
                        <th className="px-6 py-3 text-center font-semibold text-gray-900">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((expense) => (
                        <tr key={expense.id} className="border-b border-gray-200 hover:bg-gray-50 transition">
                          <td className="px-6 py-3 font-medium text-gray-900">{expense.description}</td>
                          <td className="px-6 py-3 text-gray-600"><span className="bg-gray-200 px-3 py-1 rounded-full text-xs font-semibold">{expense.category}</span></td>
                          <td className="px-6 py-3 text-gray-600 text-xs">{new Date(expense.date).toLocaleDateString('bn-BD')}</td>
                          <td className="px-6 py-3 text-right font-bold text-red-600">৳{expense.amount.toLocaleString()}</td>
                          <td className="px-6 py-3 text-center">
                            <button
                              onClick={() => setExpenses(expenses.filter(e=>e.id!==expense.id))}
                              className="text-teal-600 hover:text-teal-800 font-semibold transition"
                            >
                              ✕ মুছুন
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Logout Confirmation Modal */}
          {showLogoutConfirm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white rounded-2xl border-2 border-teal-200 p-8 max-w-sm mx-4 shadow-2xl backdrop-blur-sm">
                <div className="text-center mb-8">
                  <div className="text-6xl mb-4">🚪</div>
                  <h2 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-500 bg-clip-text text-transparent mb-2">লগআউট করবেন?</h2>
                  <p className="text-gray-600 text-sm md:text-base">আপনি কি নিশ্চিত যে লগআউট করতে চান?</p>
                </div>
                <div className="flex flex-col gap-3 w-80">
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="w-full bg-gray-100 hover:bg-gray-200 text-gray-900 px-4 py-2 rounded-lg font-medium transition border border-gray-300 text-sm"
                  >
                    ✕ বাতিল করুন
                  </button>
                  <button
                    onClick={() => {
                      setShowLogoutConfirm(false);
                      handleLogout();
                    }}
                    className="w-full bg-gradient-to-r from-teal-600 to-cyan-500 hover:shadow-lg text-white px-4 py-2 rounded-lg font-medium transition text-sm"
                  >
                    ✓ লগআউট করুন
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
