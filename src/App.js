import React, { useState } from 'react';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-blue-600 text-white p-6 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold">সমিতি ম্যানেজার</h1>
          <p className="text-blue-100 mt-1">Somiti Management System - সমিতি ব্যবস্থাপনা সিস্টেম</p>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-wrap gap-4 overflow-x-auto">
            {['dashboard', 'members', 'loans', 'expenses', 'reports', 'settings'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 font-medium rounded-lg transition ${
                  activeTab === tab
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {activeTab === 'dashboard' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">ড্যাশবোর্ড</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Stats Cards */}
              {[
                { label: 'মোট সংগ্রহ', value: '১,৫০,০০০ টাকা', icon: '💰' },
                { label: 'বকেয়া লোন', value: '৫০,০০০ টাকা', icon: '📊' },
                { label: 'মোট খরচ', value: '৫,০০০ টাকা', icon: '📉' },
                { label: 'উপলব্ধ ব্যালেন্স', value: '৯৫,০০০ টাকা', icon: '✅' },
              ].map((stat, idx) => (
                <div key={idx} className="bg-white p-6 rounded-lg shadow-md">
                  <p className="text-4xl mb-2">{stat.icon}</p>
                  <p className="text-gray-600 text-sm">{stat.label}</p>
                  <p className="text-xl font-bold text-blue-600">{stat.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 p-6 bg-blue-50 rounded-lg border-2 border-blue-200">
              <p className="text-blue-800 font-semibold">🔧 বিকাশাধীন প্রজেক্ট</p>
              <p className="text-gray-700 mt-2">এই অ্যাপ্লিকেশন এখনো সম্পূর্ণভাবে সেটআপ হচ্ছে। কম্পোনেন্ট শীঘ্রই যোগ করা হবে।</p>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">সদস্য ব্যবস্থাপনা</h2>
            <p className="text-gray-700">শীঘ্রই আসছে...</p>
          </div>
        )}

        {activeTab === 'loans' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">লোন ম্যানেজার</h2>
            <p className="text-gray-700">শীঘ্রই আসছে...</p>
          </div>
        )}

        {activeTab === 'expenses' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">খরচ ট্র্যাকিং</h2>
            <p className="text-gray-700">শীঘ্রই আসছে...</p>
          </div>
        )}

        {activeTab === 'reports' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">রিপোর্ট</h2>
            <p className="text-gray-700">শীঘ্রই আসছে...</p>
          </div>
        )}

        {activeTab === 'settings' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">সেটিংস</h2>
            <p className="text-gray-700">শীঘ্রই আসছে...</p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gray-800 text-white mt-12 py-6">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p>© 2026 সমিতি ম্যানেজার - সব অধিকার সংরক্ষিত</p>
          <p className="text-gray-400 text-sm mt-2">বিকাশ: Claude + React + Tailwind CSS + Firebase</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
