import React, { useState } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const chartData = [
    { month: 'জানু', collection: 10000, expense: 500, loan: 5000 },
    { month: 'ফেব', collection: 12000, expense: 600, loan: 6000 },
    { month: 'মার্চ', collection: 15000, expense: 700, loan: 7500 },
  ];

  const pieData = [
    { name: 'আয়', value: 25000 },
    { name: 'খরচ', value: 5000 },
    { name: 'লোন', value: 15000 },
  ];

  const COLORS = ['#3b82f6', '#ef4444', '#f59e0b'];

  const menuItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: '📊' },
    { id: 'members', label: 'সদস্য', icon: '👥' },
    { id: 'loans', label: 'লোন', icon: '💳' },
    { id: 'expenses', label: 'খরচ', icon: '📉' },
    { id: 'reports', label: 'রিপোর্ট', icon: '📋' },
    { id: 'settings', label: 'সেটিংস', icon: '⚙️' },
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={`bg-gradient-to-b from-blue-600 to-blue-700 text-white transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-20'} shadow-lg`}>
        <div className="p-6 border-b border-blue-500">
          <h1 className={`font-bold text-lg ${!sidebarOpen && 'text-center'}`}>
            {sidebarOpen ? '📊 সমিতি' : '📊'}
          </h1>
        </div>
        <nav className="mt-6">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-6 py-4 hover:bg-blue-500 transition ${
                activeTab === item.id ? 'bg-blue-500 border-r-4 border-white' : ''
              }`}
            >
              <span className="text-2xl">{item.icon}</span>
              {sidebarOpen && <span className="ml-4">{item.label}</span>}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white shadow-sm border-b">
          <div className="px-6 py-4 flex items-center justify-between">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-gray-600 hover:text-gray-900 text-2xl"
            >
              ☰
            </button>
            <h1 className="text-2xl font-bold text-gray-800">সমিতি ম্যানেজার</h1>
            <div className="text-sm text-gray-600">👤 অ্যাডমিন</div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-800">ড্যাশবোর্ড</h2>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'মোট সংগ্রহ', value: '১,৫০,০০০', color: 'bg-blue-50 border-blue-200' },
                  { label: 'বকেয়া লোন', value: '৫০,০০০', color: 'bg-orange-50 border-orange-200' },
                  { label: 'মোট খরচ', value: '৫,০০০', color: 'bg-red-50 border-red-200' },
                  { label: 'ব্যালেন্স', value: '৯৫,০০০', color: 'bg-green-50 border-green-200' },
                ].map((stat, idx) => (
                  <div key={idx} className={`${stat.color} border rounded-lg p-6 shadow-sm hover:shadow-md transition`}>
                    <p className="text-gray-600 text-sm font-medium">{stat.label}</p>
                    <p className="text-2xl font-bold text-gray-800 mt-2">৳{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Bar Chart */}
                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">মাসিক প্রবাহ</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="collection" fill="#3b82f6" name="সংগ্রহ" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="expense" fill="#ef4444" name="খরচ" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Pie Chart */}
                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">তহবিল বিতরণ</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" labelLine={false} label={({ name, value }) => `${name}: ৳${value}`} outerRadius={80} fill="#8884d8" dataKey="value">
                        {COLORS.map((color, index) => (
                          <Cell key={`cell-${index}`} fill={color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">সদস্য ব্যবস্থাপনা</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'loans' && (
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">লোন ম্যানেজার</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">খরচ ট্র্যাকিং</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">রিপোর্ট</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">সেটিংস</h2>
              <p className="text-gray-600">শীঘ্রই আসছে...</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
