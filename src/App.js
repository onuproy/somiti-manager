import React, { useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const chartData = [
    { month: 'জানু', collection: 10000, expense: 500 },
    { month: 'ফেব', collection: 12000, expense: 600 },
    { month: 'মার্চ', collection: 15000, expense: 700 },
  ];

  const menuItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: '📊' },
    { id: 'members', label: 'সদস্য', icon: '👥' },
    { id: 'loans', label: 'লোন', icon: '💳' },
    { id: 'expenses', label: 'খরচ', icon: '📉' },
    { id: 'reports', label: 'রিপোর্ট', icon: '📋' },
    { id: 'settings', label: 'সেটিংস', icon: '⚙️' },
  ];

  // KPI Data with deltas (Design Skill: honest numbers)
  const kpis = [
    { label: 'মোট সংগ্রহ', value: 150000, prev: 100000, status: 'up' },
    { label: 'বকেয়া লোন', value: 50000, prev: 40000, status: 'neutral' },
    { label: 'মোট খরচ', value: 5000, prev: 6000, status: 'down' },
    { label: 'উপলব্ধ ব্যালেন্স', value: 95000, prev: 54000, status: 'up' },
  ];

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(0) + 'K';
    return num.toString();
  };

  const getDelta = (current, previous) => {
    const delta = current - previous;
    const percent = ((delta / previous) * 100).toFixed(0);
    return { delta, percent };
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar - Clean, minimal */}
      <aside className={`bg-white border-r border-gray-200 transition-all duration-300 ${sidebarOpen ? 'w-56' : 'w-20'} flex flex-col`}>
        <div className="p-4 border-b border-gray-200">
          <h1 className={`text-xs font-semibold text-gray-900 uppercase tracking-wide ${!sidebarOpen && 'text-center'}`}>
            {sidebarOpen ? 'সমিতি' : '📊'}
          </h1>
        </div>
        <nav className="flex-1 mt-2 space-y-1 px-2">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition ${
                activeTab === item.id
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              title={item.label}
            >
              <span className="text-base">{item.icon}</span>
              {sidebarOpen && <span className="ml-3 inline-block">{item.label}</span>}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header - Clean, minimal */}
        <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-gray-600 hover:text-gray-900"
            title="Toggle sidebar"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-lg font-semibold text-gray-900">সমিতি ম্যানেজার</h1>
          <div className="text-xs text-gray-500">আজ</div>
        </header>

        {/* Content - Design Skill: wordless, numbers first */}
        <main className="flex-1 overflow-auto p-8">
          {activeTab === 'dashboard' && (
            <div className="max-w-6xl mx-auto space-y-8">
              {/* KPI Strip - clean, with deltas */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((kpi, idx) => {
                  const { delta, percent } = getDelta(kpi.value, kpi.prev);
                  const statusColor = kpi.status === 'up' ? 'text-green-700' :
                                     kpi.status === 'down' ? 'text-gray-600' : 'text-gray-600';

                  return (
                    <div key={idx} className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition">
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{kpi.label}</p>
                      <div className="mt-3 flex items-baseline justify-between">
                        <p className="text-3xl font-bold text-gray-900">৳{formatNumber(kpi.value)}</p>
                        <p className={`text-xs font-medium ${statusColor}`} title={`Change: ৳${delta}`}>
                          {delta >= 0 ? '+' : ''}{percent}%
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 mt-2" title={`Previous: ৳${kpi.prev}`}>
                        was ৳{formatNumber(kpi.prev)}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Charts - Design Skill: show trends cleanly */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Line Chart */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-6">মাসিক সংগ্রহ</p>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="0" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" stroke="#999" style={{ fontSize: '12px' }} />
                      <YAxis stroke="#999" style={{ fontSize: '12px' }} />
                      <Tooltip
                        contentStyle={{ background: '#fff', border: '1px solid #ccc', borderRadius: '4px' }}
                        formatter={(value) => `৳${formatNumber(value)}`}
                      />
                      <Line
                        type="monotone"
                        dataKey="collection"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={{ fill: '#3b82f6', r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Bar Chart */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-6">সংগ্রহ ও খরচ</p>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="0" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" stroke="#999" style={{ fontSize: '12px' }} />
                      <YAxis stroke="#999" style={{ fontSize: '12px' }} />
                      <Tooltip
                        contentStyle={{ background: '#fff', border: '1px solid #ccc', borderRadius: '4px' }}
                        formatter={(value) => `৳${formatNumber(value)}`}
                      />
                      <Bar dataKey="collection" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Status - Design Skill: status colors only when needed */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">ডাটাবেস</p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-sm text-gray-700">সংযোগ</span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">সক্রিয়</span>
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">সদস্য</p>
                  <p className="text-3xl font-bold text-gray-900 mt-4">১০</p>
                  <p className="text-xs text-gray-500 mt-2">সক্রিয় সদস্য</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">লোন</p>
                  <p className="text-3xl font-bold text-gray-900 mt-4">৳৫০K</p>
                  <p className="text-xs text-gray-500 mt-2">বকেয়া</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="max-w-6xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">সদস্য ব্যবস্থাপনা</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'loans' && (
            <div className="max-w-6xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">লোন ম্যানেজার</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="max-w-6xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">খরচ ট্র্যাকিং</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="max-w-6xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">রিপোর্ট</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="max-w-6xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-6">সেটিংস</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
