import React, { useState, useEffect, useRef } from 'react';
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { createClient } from '@supabase/supabase-js';
import './App.css';

const PILL = 'text-xs md:text-sm font-semibold bg-gradient-to-r from-teal-50 to-cyan-50 text-teal-700 border border-teal-200 px-3 py-1 rounded-full whitespace-nowrap';
const PILL_GREEN = 'text-xs md:text-sm font-semibold bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border border-green-200 px-3 py-1 rounded-full whitespace-nowrap';
const PILL_AMBER = 'text-xs md:text-sm font-semibold bg-gradient-to-r from-orange-50 to-amber-50 text-orange-700 border border-orange-200 px-3 py-1 rounded-full whitespace-nowrap';

const monthYearLabel = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1)
  .toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
const monthLongLabel = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1)
  .toLocaleDateString('bn-BD', { month: 'long' });
const money = (n) => {
  const r0 = Math.round((Number(n) || 0) * 100) / 100;
  const r = r0 === 0 ? 0 : r0; // -0 দেখানো হবে না
  return Number.isInteger(r) ? r.toLocaleString() : r.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const taka = (n) => '৳' + money(n);
// Supabase একবারে সর্বোচ্চ ১০০০ সারি দেয়; বেশি হলে পাতা ধরে সব আনা হয়
const fetchAll = async (client, table, cols = '*') => {
  const PAGE = 1000;
  let all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client.from(table).select(cols).order('id').range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    all = all.concat(data);
    if (data.length < PAGE) break;
  }
  return { data: all, error: null };
};
const round2 = (n) => Number(Math.round(Number(n) + 'e2') + 'e-2');
const MAX_AMOUNT = 1000000000;
const IDLE_LIMIT_MIN = 30; // কোনো কাজ না করলে এত মিনিট পর স্বয়ংক্রিয় লগআউট
const MAX_SESSION_HOURS = 12; // একটানা লগইন থাকার সর্বোচ্চ সময়
const UNDO_MINUTES = 10; // কিস্তি শোধের পর ভুল ঠিক করার সময়
const validAmount = (n) => Number.isFinite(n) && n >= 0.01 && n <= MAX_AMOUNT;
const bnToEn = (str) => String(str).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
// "5, 7.5,10" -> [5, 7.5, 10] (ভুল মান বাদ যায়)
const parseList = (str, { integer = false, min = 0, max = 100 } = {}) =>
  bnToEn(str).split(',').map(x => x.trim()).filter(x => /^\d+(\.\d+)?$/.test(x)).map(Number)
    .filter(n => Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)));
const listTokenCount = (str) => bnToEn(str).split(',').map(x => x.trim()).filter(Boolean).length;
// লোনের হিসাব: শেষ কিস্তিতে পয়সার ব্যবধান সমন্বয় হয়, তাই মোট কখনো বেশি/কম হয় না
const loanRepaidAmount = (l) => (l.paidInstallments >= l.totalInstallments ? l.totalAmount : round2(l.paidInstallments * l.monthlyKisti));
// সুদ আয়: শুধু যে অনুপাতে লোন শোধ হয়েছে সেই অংশের সুদ
const loanInterestReceived = (l) => (l.totalAmount > 0 ? round2((loanRepaidAmount(l) / l.totalAmount) * (l.totalAmount - l.principal)) : 0);
const loanOutstanding = (l) => Math.max(round2(l.totalAmount - loanRepaidAmount(l)), 0);
const installmentAmount = (l, idx) => (idx === l.totalInstallments - 1 ? round2(l.totalAmount - (l.totalInstallments - 1) * l.monthlyKisti) : l.monthlyKisti);
// n মাস পরের তারিখ; মাসে সেই দিন না থাকলে মাসের শেষ দিন (৩১ জানুয়ারি + ১ মাস = ২৮ ফেব্রুয়ারি)
const pad2 = (x) => String(x).padStart(2, '0');
const toISODate = (dt) => dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
// প্রথম কিস্তি লোনের পরের প্রথম মিটিং-তারিখে, এরপর প্রতি মাসের মিটিং-তারিখে
const dueDateFor = (iso, n, meetingDay = 5) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const t = (m - 1) + (d < meetingDay ? 0 : 1) + (n - 1);
  const ty = y + Math.floor(t / 12);
  const tm = ((t % 12) + 12) % 12;
  const last = new Date(ty, tm + 1, 0).getDate();
  return new Date(ty, tm, Math.min(meetingDay, last));
};
const dhakaNow = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
  return { date: parts.year + '-' + parts.month + '-' + parts.day, time: parts.hour + ':' + parts.minute };
};
const timeLabel = (t) => {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  const period = h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 18 ? 'বিকাল' : 'সন্ধ্যা/রাত';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return period + ' ' + h12.toLocaleString('bn-BD') + ':' + String(m).padStart(2, '0').replace(/\d/g, d => Number(d).toLocaleString('bn-BD'));
};
const NAV_ICONS = {
  dashboard: 'M4 13h6V4H4v9zm0 7h6v-4H4v4zm10 0h6v-9h-6v9zm0-16v4h6V4h-6z',
  members: 'M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zM8 13c-2.5 0-6 1.2-6 3.5V19h12v-2.5C14 14.2 10.5 13 8 13zm8 0c-.4 0-.8 0-1.3.1 1.2.9 2 2 2 3.400V19h6v-2.500C22.700 14.200 18.500 13 16 13z',
  loans: 'M3 6h18v12H3V6zm0 4h18M7 15h3',
  expenses: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  reports: 'M7 3h8l4 4v14H7V3zm8 0v4h4M10 12h6M10 16h6',
  platform: 'M12 3l8 3v6c0 4.500-3.200 7.800-8 9-4.800-1.200-8-4.500-8-9V6l8-3zm-3 9l2 2 4-4',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.400-3a7.400 7.400 0 00-.1-1.200l2-1.600-2-3.400-2.400 1a7.300 7.300 0 00-2-1.200L14.500 3h-4l-.4 2.600a7.300 7.300 0 00-2 1.200l-2.400-1-2 3.400 2 1.600a7.400 7.400 0 000 2.400l-2 1.600 2 3.400 2.400-1a7.300 7.300 0 002 1.200l.4 2.600h4l.4-2.600a7.300 7.300 0 002-1.200l2.400 1 2-3.400-2-1.600c.1-.4.100-.8.100-1.200z',
};
const NavIcon = ({ id, className = 'w-[18px] h-[18px]' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={NAV_ICONS[id]} />
  </svg>
);
const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString('bn-BD', { month: 'long' }));

const rowToContribution = (r) => ({ id: r.id, memberId: r.member_id, month: r.month, amount: Number(r.amount), date: r.date, time: r.paid_time, status: r.status });
const rowToExpense = (r) => ({ id: r.id, description: r.description, amount: Number(r.amount), date: r.date, category: r.category, createdAt: r.created_at, cancelledAt: r.cancelled_at, cancelReason: r.cancel_reason });
const CHART_TEAL = '#0f766e';
const CHART_AMBER = '#d97706';
const axisTick = { fontSize: 11, fill: '#6b7280' };
const compact = (v) => Number(v).toLocaleString('en-US');
const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl bg-white/95 backdrop-blur border border-gray-200 shadow-lg px-3 py-2 text-xs">
      <p className="font-bold text-gray-900 mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-gray-700">
          <span className="inline-block w-2 h-2 rounded-full" style={{ background: p.color || p.stroke || p.fill }} />
          {p.name}: <span className="font-semibold text-gray-900">{taka(p.value)}</span>
        </p>
      ))}
    </div>
  );
};
const LegendDots = ({ items }) => (
  <div className="flex items-center justify-center gap-4 mt-2 text-xs text-gray-700">
    {items.map(([c, l]) => (
      <span key={l} className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: c }} />{l}</span>
    ))}
  </div>
);
const DELETE_MINUTES = 10; // নতুন খরচ ভুল হলে এই সময়ের মধ্যে মোছা যায়
const canDeleteExpense = (e) => !e.cancelledAt && !!e.createdAt && Date.now() - new Date(e.createdAt).getTime() <= DELETE_MINUTES * 60000;
const rowToLoan = (r) => ({
  id: r.id,
  memberId: r.member_id,
  principal: Number(r.principal),
  interest: Number(r.interest),
  term: r.term,
  totalAmount: Number(r.total_amount),
  monthlyKisti: Number(r.monthly_kisti),
  status: r.status,
  paidInstallments: r.paid_installments,
  totalInstallments: r.total_installments,
  createdDate: r.created_date,
  payoffDate: r.payoff_date,
  payoffAfter: r.payoff_after,
  lastPaidAt: r.last_paid_at,
});

const PDF_FONT = "'Noto Sans Bengali','Nirmala UI','Vrinda','Segoe UI',Arial,sans-serif";

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const pdfSummary = (items) => `
  <div style="display:flex;gap:10px;margin:0 0 22px">
    ${items.map(([label, value]) => `
      <div style="flex:1;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:10px 12px">
        <div style="font-size:11px;color:#0f766e">${esc(label)}</div>
        <div style="font-size:18px;font-weight:700;color:#134e4a;margin-top:2px">${esc(value)}</div>
      </div>`).join('')}
  </div>`;

// columns: [{ label, align }]; a cell is a string or { t: text, c: color }
const pdfTable = (heading, columns, rows) => `
  <div style="font-size:15px;font-weight:700;color:#0f766e;margin:0 0 8px">${esc(heading)}</div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px">
    <thead>
      <tr>${columns.map(c => `<th style="background:#0f766e;color:#fff;padding:6px 10px 12px;line-height:1.4;vertical-align:middle;text-align:${c.align || 'left'};font-weight:600">${esc(c.label)}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${rows.length === 0
        ? `<tr><td colspan="${columns.length}" style="padding:12px;text-align:center;color:#6b7280;border-bottom:1px solid #e5e7eb">কোনো তথ্য নেই</td></tr>`
        : rows.map((r, i) => `
        <tr style="background:${i % 2 ? '#f0fdfa' : '#fff'}">
          ${r.map((cell, j) => {
            const t = typeof cell === 'object' ? cell.t : cell;
            const color = typeof cell === 'object' && cell.c ? cell.c : '#111827';
            return `<td style="padding:5px 10px 11px;line-height:1.4;vertical-align:middle;border-bottom:1px solid #e5e7eb;text-align:${columns[j].align || 'left'};color:${color}">${esc(t)}</td>`;
          }).join('')}
        </tr>`).join('')}
    </tbody>
  </table>`;

const exportPdf = async (filename, title, bodyHtml) => {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;left:-10000px;top:0;width:794px;background:#fff;color:#111827;font-family:${PDF_FONT}`;
  el.innerHTML = `
    <div style="background:linear-gradient(90deg,#0d9488,#06b6d4);color:#fff;padding:26px 32px">
      <div style="font-size:28px;font-weight:700">সমিতি ম্যানেজার</div>
      <div style="font-size:16px;margin-top:6px">${esc(title)}</div>
      <div style="font-size:12px;margin-top:3px;opacity:.9">তারিখ: ${esc(new Date().toLocaleDateString('bn-BD'))}</div>
    </div>
    <div style="padding:26px 32px 12px">${bodyHtml}</div>
    <div style="padding:0 32px 24px;font-size:11px;color:#6b7280;border-top:1px solid #e5e7eb;margin:0 32px;padding-top:10px">সমিতি ম্যানেজার দ্বারা তৈরি</div>`;
  document.body.appendChild(el);
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
    const img = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = 210;
    const pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    let heightLeft = imgH;
    let y = 0;
    pdf.addImage(img, 'JPEG', 0, y, pageW, imgH);
    heightLeft -= pageH;
    while (heightLeft > 0) {
      y -= pageH;
      pdf.addPage();
      pdf.addImage(img, 'JPEG', 0, y, pageW, imgH);
      heightLeft -= pageH;
    }
    pdf.save(filename);
  } finally {
    document.body.removeChild(el);
  }
};

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qzhvjdhhhqhsyvdhesty.supabase.co',
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_i6bPJyy_eMF9Oa7nZjMjRg_UaSF5xEF'
);

function PasswordField({ value, onChange, placeholder, label, width = '' }) {
  const [show, setShow] = useState(false);
  return (
    <div className={'relative ' + width}>
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} autoComplete="new-password" className="w-full h-9 pl-3 pr-9 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white" />
      <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'} aria-pressed={show} title={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'} className="absolute inset-y-0 right-0 w-9 flex items-center justify-center text-gray-500 hover:text-teal-700">
        {show ? (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
        )}
      </button>
    </div>
  );
}

// ডেটাবেস পৌঁছানো যাচ্ছে না (পজ হয়ে থাকা, সার্ভার বন্ধ বা ইন্টারনেট নেই) কি না
const DB_DOWN = 'DB_DOWN';
const SUPABASE_DASHBOARD_URL = 'https://supabase.com/dashboard/project/qzhvjdhhhqhsyvdhesty';
function isDbDown(err, status) {
  if (!err) return false;
  if (status === 0 || status >= 500) return true;
  if (err.name === 'AuthRetryableFetchError' || err.status === 0 || err.status >= 500) return true;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(String(err.message || ''));
}
function DbDownNotice({ compact }) {
  return (
    <div role="alert" className={compact ? 'rounded-lg bg-orange-50 border border-orange-200 p-3 text-sm text-gray-800' : 'text-sm text-gray-800'}>
      <p className="font-semibold mb-1">🌙 ডেটাবেস এখন সংযোগ দিচ্ছে না</p>
      <p className="mb-1">ইন্টারনেট চালু আছে কি না দেখুন। ইন্টারনেট ঠিক থাকলে ডেটাবেস সম্ভবত ঘুমিয়ে আছে (অনেক দিন ব্যবহার না হলে এমন হয়)।</p>
      <p>অ্যাডমিন <a href={SUPABASE_DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className="text-teal-700 underline font-medium">Supabase ড্যাশবোর্ডে</a> গিয়ে "Restore project" চাপলে কয়েক মিনিটের মধ্যে আবার চালু হবে। তারপর এখানে আবার চেষ্টা করুন।</p>
    </div>
  );
}

function LoadingScreen({ text }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 to-cyan-50" role="status" aria-live="polite">
      <div className="flex flex-col items-center">
        <div className="relative w-16 h-16 mb-4">
          <div className="absolute inset-0 rounded-full border-4 border-teal-100"></div>
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-teal-600 animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center text-2xl">🏦</div>
        </div>
        <p className="text-sm text-gray-600">{text}</p>
      </div>
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);

  // Auth
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  // কোন সমিতির অ্যাকাউন্ট: { somitiId, name, status, isSuper } অথবা { none: true }
  const [access, setAccess] = useState(null);
  const [accessLoaded, setAccessLoaded] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginDown, setLoginDown] = useState(false);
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
    setLoginDown(false);
    setLoggingIn(true);
    localStorage.setItem('loginTime', Date.now().toString());
    localStorage.setItem('lastActivity', Date.now().toString());
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    setLoggingIn(false);
    if (error) {
      localStorage.removeItem('loginTime');
      localStorage.removeItem('lastActivity');
      if (isDbDown(error)) setLoginDown(true);
      else setLoginError('ইমেইল বা পাসওয়ার্ড ভুল');
      return;
    }
    setLoginPassword('');
  };

  const handleLogout = async () => {
    localStorage.removeItem('loginTime');
    localStorage.removeItem('lastActivity');
    await supabase.auth.signOut();
  };

  // Settings
  const [monthlyContribution, setMonthlyContribution] = useState(1000);
  const [tempContribution, setTempContribution] = useState(1000);
  const [savedContribution, setSavedContribution] = useState(false);
  const [monthlyStart, setMonthlyStart] = useState('');
  const [tempMonthlyStart, setTempMonthlyStart] = useState('');
  const [savedStart, setSavedStart] = useState(false);
  const [settingsTab, setSettingsTab] = useState('general');
  const [meetingDay, setMeetingDay] = useState(5);
  const [tempMeetingDay, setTempMeetingDay] = useState(5);
  const [savedMeeting, setSavedMeeting] = useState(false);
  const [loanInterestRates, setLoanInterestRates] = useState('5,8,10,12,15');
  const [tempLoanInterestRates, setTempLoanInterestRates] = useState('5,8,10,12,15');
  const [savedInterestRates, setSavedInterestRates] = useState(false);
  const [loanTerms, setLoanTerms] = useState('3,6,8,12');
  const [tempLoanTerms, setTempLoanTerms] = useState('3,6,8,12');
  const [savedTerms, setSavedTerms] = useState(false);

  // Members State
  const [memberRows, setMembers] = useState([]);
  const [contributions, setContributions] = useState([]);
  // এই মাসের জমা আছে কি না, তা থেকেই পেমেন্ট স্ট্যাটাস নির্ধারিত হয়
  const currentMonth = dhakaNow().date.slice(0, 7);
  // মাসিক জমা শুরুর মাসের আগে কাউকে 'বাকি' ধরা হয় না
  const monthlyStarted = !monthlyStart || currentMonth >= monthlyStart;
  const members = memberRows.map(m => ({
    ...m,
    status: contributions.some(c => c.memberId === m.id && c.month === currentMonth) ? 'paid' : (monthlyStarted ? 'pending' : 'notstarted'),
  }));
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMember, setNewMember] = useState({ name: '', mobile: '' });
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({ name: '', mobile: '' });

  const [selectedYear, setSelectedYear] = useState('সব');
  const [selectedMonth, setSelectedMonth] = useState('সব');
  const [selectedTime, setSelectedTime] = useState('সব');

  const [loanRows, setLoanRows] = useState([]);
  const loans = loanRows.map(l => ({ ...l, member: members.find(m => m.id === l.memberId)?.name || 'অজানা সদস্য' }));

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

  // Expenses State
  const [allExpenses, setExpenses] = useState([]);
  const expenses = allExpenses.filter(e => !e.cancelledAt); // হিসাবে শুধু সক্রিয় খরচ ধরা হয়
  const cancelledExpenses = allExpenses.filter(e => e.cancelledAt);
  const [expenseView, setExpenseView] = useState('active');
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [cancelingId, setCancelingId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [expenseForm, setExpenseForm] = useState({ description: '', amount: '', category: 'অন্যান্য', date: dhakaNow().date });
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  // Reset-everything confirmation
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetText, setResetText] = useState('');
  const [resetting, setResetting] = useState(false);

  // Logout confirmation
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Contribution History
  const [showContributionHistory, setShowContributionHistory] = useState(null);
  const [contributionForm, setContributionForm] = useState({ month: dhakaNow().date.slice(0, 7), amount: 1000, date: dhakaNow().date });
  const [savingContribution, setSavingContribution] = useState(false);
  const [payoffDates, setPayoffDates] = useState({});
  const [savingPayoff, setSavingPayoff] = useState(false);
  // একই কাজ দ্রুত দুবার চাপলে দুবার সংরক্ষণ হওয়া আটকায় (ডাবল-ক্লিক গার্ড)
  const busy = useRef(new Set());
  const once = async (key, fn) => {
    if (busy.current.has(key)) return;
    busy.current.add(key);
    try {
      await fn();
    } finally {
      busy.current.delete(key);
    }
  };

  // Load everything from Supabase once signed in
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const uid = session?.user?.id;
  const resetData = () => {
    setMembers([]);
    setContributions([]);
    setExpenses([]);
    setLoanRows([]);
    setMonthlyContribution(1000); setTempContribution(1000);
    setMonthlyStart(''); setTempMonthlyStart('');
    setMeetingDay(5); setTempMeetingDay(5);
    setLoanInterestRates('5,8,10,12,15'); setTempLoanInterestRates('5,8,10,12,15');
    setLoanTerms('3,6,8,12'); setTempLoanTerms('3,6,8,12');
  };
  useEffect(() => {
    let cancelled = false;
    if (!uid) {
      setPlatform([]); setSomitiUsers({}); setOpenSomitiId(null); setPwInputs({});
      setNewSomiti({ name: '', email: '', password: '' }); setAddAdminForm({ email: '', password: '' });
      setShowLogoutConfirm(false); setShowResetConfirm(false); setResetText(''); setShowContributionHistory(null);
      setCancelingId(null); setCancelReason(''); setEditingExpenseId(null); setExpandedLoanId(null);
      setLoadError(''); setDataLoading(false);
      setMembers([]);
      setContributions([]);
      setExpenses([]);
      setLoanRows([]);
      setAccess(null);
      setAccessLoaded(false);
      setActiveTab('dashboard');
      setMonthlyContribution(1000); setTempContribution(1000);
      setMonthlyStart(''); setTempMonthlyStart('');
      setMeetingDay(5); setTempMeetingDay(5);
      setLoanInterestRates('5,8,10,12,15'); setTempLoanInterestRates('5,8,10,12,15');
      setLoanTerms('3,6,8,12'); setTempLoanTerms('3,6,8,12');
      return;
    }
    const load = async () => {
      setDataLoading(true);
      setLoadError('');
      resetData();
      try {
      const acc = await supabase.rpc('my_access');
      if (cancelled) return;
      if (acc.error) {
        setLoadError(isDbDown(acc.error, acc.status) ? DB_DOWN : 'অ্যাকাউন্টের তথ্য লোড করা যায়নি: ' + acc.error.message);
        return;
      }
      const a = acc.data && acc.data[0];
      if (!a) {
        setAccess({ none: true });
        setAccessLoaded(true);
        return;
      }
      setAccess({ somitiId: a.somiti_id, name: a.somiti_name, status: a.somiti_status, isSuper: a.is_super });
      setAccessLoaded(true);
      if (a.somiti_status !== 'active') return;
      const [m, c, e, l, st] = await Promise.all([
        fetchAll(supabase, 'members', 'id, name, mobile, status'),
        fetchAll(supabase, 'contributions'),
        fetchAll(supabase, 'expenses'),
        fetchAll(supabase, 'loans'),
        supabase.from('app_settings').select('key, value'),
      ]);
      const failed = [m, c, e, l, st].find(r => r.error);
      if (failed) {
        setLoadError(isDbDown(failed.error, failed.status) ? DB_DOWN : 'ডেটা লোড করা যায়নি: ' + failed.error.message);
        return;
      }
      if (cancelled) return;
      setMembers(m.data);
      setContributions(c.data.map(rowToContribution));
      setExpenses(e.data.map(rowToExpense));
      setLoanRows(l.data.map(rowToLoan));
      const cfg = Object.fromEntries(st.data.map(r => [r.key, r.value]));
      if (cfg.monthly_contribution) {
        setMonthlyContribution(Number(cfg.monthly_contribution));
        setTempContribution(Number(cfg.monthly_contribution));
      }
      if (cfg.monthly_start_month) {
        setMonthlyStart(cfg.monthly_start_month);
        setTempMonthlyStart(cfg.monthly_start_month);
      }
      if (cfg.meeting_day) {
        const v = parseInt(cfg.meeting_day, 10);
        if (v >= 1 && v <= 28) {
          setMeetingDay(v);
          setTempMeetingDay(v);
        }
      }
      if (cfg.loan_interest_rates) {
        setLoanInterestRates(cfg.loan_interest_rates);
        setTempLoanInterestRates(cfg.loan_interest_rates);
      }
      if (cfg.loan_terms) {
        setLoanTerms(cfg.loan_terms);
        setTempLoanTerms(cfg.loan_terms);
      }
      } catch (err) {
        if (!cancelled) setLoadError(isDbDown(err) ? DB_DOWN : 'তথ্য লোড করা যায়নি: ' + (err && err.message ? err.message : 'নেটওয়ার্ক সমস্যা'));
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, reloadKey]);

  const transactions = contributions
    .map(c => ({
      id: c.id,
      memberId: c.memberId,
      memberName: members.find(m => m.id === c.memberId)?.name || 'অজানা সদস্য',
      amount: c.amount,
      date: c.date,
      time: c.time,
      ym: c.month,
      month: monthYearLabel(c.month),
    }))
    .sort((a, b) => ((a.date + (a.time || '')) < (b.date + (b.time || '')) ? 1 : -1));
  const reportYears = [...new Set([new Date().getFullYear().toString(), ...contributions.map(c => c.month.slice(0, 4))])].sort().reverse();
  const filteredTransactions = transactions.filter(t =>
    (selectedYear === 'সব' || t.ym.slice(0, 4) === selectedYear) &&
    (selectedMonth === 'সব' || t.ym.slice(5, 7) === selectedMonth) &&
    (selectedTime === 'সব' || (selectedTime === 'late' ? !!t.time && t.time.slice(0, 5) > '20:00' : (!t.time || t.time.slice(0, 5) <= '20:00')))
  );

  const saveSetting = async (key, value) => {
    const { error } = await supabase.from('app_settings').upsert({ somiti_id: access?.somitiId, key, value: String(value) }, { onConflict: 'somiti_id,key' });
    if (error) { notify('সেটিংস সংরক্ষণ করা যায়নি: ' + error.message); return; }
    setToast('✓ সেটিংস সংরক্ষিত হয়েছে');
    setTimeout(() => setToast(''), 2500);
  };

  const addContributionImpl = async (memberId) => {
    if (savingContribution) return;
    const amount = round2(parseFloat(contributionForm.amount));
    if (!contributionForm.month || !contributionForm.date) {
      notify('দয়া করে মাস, পরিমাণ ও তারিখ দিন');
      return;
    }
    if (!validAmount(amount)) {
      notify('জমার পরিমাণ শূন্যের বেশি একটি সঠিক সংখ্যা হতে হবে');
      return;
    }
    const now = dhakaNow();
    if (contributionForm.month > now.date.slice(0, 7)) {
      notify('ভবিষ্যতের মাসের জমা আগে থেকে যোগ করা যাবে না');
      return;
    }
    if (contributionForm.date > now.date) {
      notify('জমার তারিখ আজকের পরের হতে পারবে না');
      return;
    }
    if (contributionForm.date < contributionForm.month + '-01') {
      notify('জমার তারিখ ওই মাসের আগে হতে পারবে না');
      return;
    }
    if (contributions.some(c => c.memberId === memberId && c.month === contributionForm.month)) {
      notify('এই মাসের জমা আগেই যোগ করা হয়েছে');
      return;
    }
    setSavingContribution(true);
    const { data, error } = await supabase
      .from('contributions')
      .insert({ member_id: memberId, month: contributionForm.month, amount, date: contributionForm.date, paid_time: contributionForm.date === now.date ? now.time : null, status: 'paid' })
      .select()
      .single();
    setSavingContribution(false);
    if (error) {
      notify(error.code === '23505' ? 'এই মাসের জমা আগেই যোগ করা হয়েছে' : 'জমা যোগ করা যায়নি: ' + error.message);
      return;
    }
    setContributions(prev => [...prev, rowToContribution(data)]);
    setContributionForm({ month: dhakaNow().date.slice(0, 7), amount: monthlyContribution, date: dhakaNow().date });
  };

  // টগল: চালু করলে এই মাসের জমা (সময়সহ) রেকর্ড হয়। জমা একবার হলে আর মুছে ফেলা বা বন্ধ করা যায় না
  const toggleStatusImpl = async (id) => {
    const member = members.find(m => m.id === id);
    if (!member || savingContribution) return;
    if (!monthlyStarted) return;
    if (contributions.some(c => c.memberId === id && c.month === currentMonth)) return;
    if (!await askConfirm(member.name + '-এর এই মাসের ৳' + money(monthlyContribution) + ' জমা রেকর্ড করবেন? জমা একবার রেকর্ড হলে আর বন্ধ করা যাবে না।')) return;
    setSavingContribution(true);
    const now = dhakaNow();
    const { data, error } = await supabase
      .from('contributions')
      .insert({ member_id: id, month: currentMonth, amount: monthlyContribution, date: now.date, paid_time: now.time, status: 'paid' })
      .select()
      .single();
    setSavingContribution(false);
    if (error) {
      notify(error.code === '23505' ? 'এই মাসের জমা আগেই রেকর্ড করা হয়েছে' : 'জমা রেকর্ড করা যায়নি: ' + error.message);
      return;
    }
    setContributions(prev => [...prev, rowToContribution(data)]);
  };

  const addExpenseImpl = async () => {
    const amount = round2(parseFloat(expenseForm.amount));
    if (!expenseForm.description.trim() || !expenseForm.date) {
      notify('দয়া করে বর্ণনা ও তারিখ দিন');
      return;
    }
    if (!validAmount(amount)) {
      notify('খরচের পরিমাণ শূন্যের বেশি একটি সঠিক সংখ্যা হতে হবে');
      return;
    }
    if (editingExpenseId) {
      const patch = { description: expenseForm.description.trim(), amount, date: expenseForm.date, category: expenseForm.category };
      const { error: upErr } = await supabase.from('expenses').update(patch).eq('id', editingExpenseId).is('cancelled_at', null);
      if (upErr) {
        notify('খরচ সংশোধন করা যায়নি: ' + upErr.message);
        return;
      }
      setExpenses(prev => prev.map(e => (e.id === editingExpenseId ? { ...e, ...patch } : e)));
      setEditingExpenseId(null);
      setExpenseForm({ description: '', amount: '', category: 'অন্যান্য', date: dhakaNow().date });
      setShowExpenseForm(false);
      return;
    }
    const { data, error } = await supabase
      .from('expenses')
      .insert({ description: expenseForm.description.trim(), amount, date: expenseForm.date, category: expenseForm.category })
      .select()
      .single();
    if (error) {
      notify('খরচ যোগ করা যায়নি: ' + error.message);
      return;
    }
    setExpenses(prev => [...prev, rowToExpense(data)]);
    setExpenseForm({ description: '', amount: '', category: 'অন্যান্য', date: dhakaNow().date });
    setShowExpenseForm(false);
  };

  const startEditExpense = (e) => {
    setEditingExpenseId(e.id);
    setExpenseForm({ description: e.description, amount: String(e.amount), category: e.category, date: e.date });
    setShowExpenseForm(true);
    setCancelingId(null);
  };

  const cancelExpenseImpl = async (id) => {
    const reason = cancelReason.trim().replace(/\s+/g, ' ');
    if (reason.length < 5) {
      notify('বাতিলের যৌক্তিক কারণ লিখুন (কমপক্ষে ৫ অক্ষর)');
      return;
    }
    const cancelledAt = new Date().toISOString();
    const { error } = await supabase.from('expenses').update({ cancelled_at: cancelledAt, cancel_reason: reason }).eq('id', id).is('cancelled_at', null);
    if (error) {
      notify('খরচ বাতিল করা যায়নি: ' + error.message);
      return;
    }
    setExpenses(prev => prev.map(e => (e.id === id ? { ...e, cancelledAt, cancelReason: reason } : e)));
    setCancelingId(null);
    setCancelReason('');
  };

  const deleteExpenseImpl = async (id) => {
    const target = allExpenses.find(e => e.id === id);
    if (!target || !canDeleteExpense(target)) {
      notify('খরচ যোগ করার ' + DELETE_MINUTES + ' মিনিট পার হয়ে গেছে। এখন মোছা যাবে না — কারণ লিখে বাতিল করুন।');
      return;
    }
    if (!await askConfirm('এই খরচটি মুছে ফেলবেন? (শুধু এখনকার ' + DELETE_MINUTES + ' মিনিটের মধ্যে মোছা যায়)')) return;
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) {
      notify('খরচ মুছে ফেলা যায়নি: ' + error.message);
      return;
    }
    setExpenses(prev => prev.filter(e => e.id !== id));
  };

  const changeInstallmentsImpl = async (loan, delta) => {
    if (loan.status === 'completed') return;
    if (delta > 0) {
      const due = toISODate(dueDateFor(loan.createdDate, loan.paidInstallments + 1, meetingDay));
      if (due > dhakaNow().date) {
        notify('এই কিস্তির তারিখ (' + new Date(due).toLocaleDateString('bn-BD') + ') এখনো আসেনি। আগাম শোধ করতে "সম্পূর্ণ পরিশোধ" ব্যবহার করুন।');
        return;
      }
    } else if (!(loan.lastPaidAt && Date.now() - new Date(loan.lastPaidAt).getTime() <= UNDO_MINUTES * 60000)) {
      notify('শোধের ' + UNDO_MINUTES + ' মিনিট পার হয়ে গেছে, এখন আর বাতিল করা যাবে না।');
      return;
    }
    const lastPaidAt = delta > 0 ? new Date().toISOString() : null;
    const paid = Math.min(Math.max(loan.paidInstallments + delta, 0), loan.totalInstallments);
    const status = paid >= loan.totalInstallments ? 'completed' : 'active';
    if (status === 'completed' && !await askConfirm('এটি শেষ কিস্তি। পরিশোধ করলে লোনটি "পরিশোধিত" হয়ে লক হয়ে যাবে এবং আর বদলানো যাবে না। নিশ্চিত?')) return;
    const { data, error } = await supabase.from('loans').update({ paid_installments: paid, status, last_paid_at: lastPaidAt }).eq('id', loan.id).eq('paid_installments', loan.paidInstallments).neq('status', 'completed').select('id');
    if (error) {
      notify('কিস্তি আপডেট করা যায়নি: ' + error.message);
      return;
    }
    if (!data || data.length !== 1) {
      notify('এই লোনটি অন্য কোথাও বদলে গেছে। তথ্য নতুন করে লোড করা হচ্ছে।');
      setReloadKey(k => k + 1);
      return;
    }
    setLoanRows(prev => prev.map(l => (l.id === loan.id ? { ...l, paidInstallments: paid, status, lastPaidAt } : l)));
  };

  // সম্পূর্ণ পরিশোধ: কয়েকটি কিস্তির পর বাকি সব টাকা একসাথে শোধ; লোন বন্ধ ও লক হয়, তারিখ সংরক্ষিত থাকে
  const payoffLoanImpl = async (loan) => {
    if (loan.status === 'completed' || savingPayoff) return;
    const today = dhakaNow().date;
    const date = payoffDates[loan.id] || today;
    if (date > today) {
      notify('পরিশোধের তারিখ আজকের পরের হতে পারবে না');
      return;
    }
    if (date < String(loan.createdDate).slice(0, 10)) {
      notify('পরিশোধের তারিখ লোন নেওয়ার তারিখের আগে হতে পারবে না');
      return;
    }
    const rest = loanOutstanding(loan);
    if (!await askConfirm(loan.member + '-এর ' + loan.paidInstallments + 'টি কিস্তির পর বাকি ৳' + money(rest) + ' একসাথে পরিশোধ করে লোনটি সম্পূর্ণ বন্ধ করবেন? পরিশোধের তারিখ: ' + new Date(date).toLocaleDateString('bn-BD') + '। এরপর আর বদলানো যাবে না, সদস্য নতুন লোন নিতে পারবেন।')) return;
    setSavingPayoff(true);
    const { data, error } = await supabase
      .from('loans')
      .update({ paid_installments: loan.totalInstallments, status: 'completed', payoff_date: date, payoff_after: loan.paidInstallments, last_paid_at: null })
      .eq('id', loan.id)
      .eq('paid_installments', loan.paidInstallments)
      .neq('status', 'completed')
      .select('id');
    setSavingPayoff(false);
    if (error) {
      notify('সম্পূর্ণ পরিশোধ রেকর্ড করা যায়নি: ' + error.message);
      return;
    }
    if (!data || data.length !== 1) {
      notify('এই লোনটি অন্য কোথাও বদলে গেছে। তথ্য নতুন করে লোড করা হচ্ছে।');
      setReloadKey(k => k + 1);
      return;
    }
    setLoanRows(prev => prev.map(l => (l.id === loan.id ? { ...l, paidInstallments: loan.totalInstallments, status: 'completed', payoffDate: date, payoffAfter: loan.paidInstallments, lastPaidAt: null } : l)));
  };

  const addContribution = (memberId) => once('contribution', () => addContributionImpl(memberId));
  const toggleStatus = (id) => once('contribution', () => toggleStatusImpl(id));
  const addExpense = () => once('expense', addExpenseImpl);
  const deleteExpense = (id) => once('expense-del-' + id, () => deleteExpenseImpl(id));
  const cancelExpense = (id) => once('expense-cancel-' + id, () => cancelExpenseImpl(id));
  const changeInstallments = (loan, delta) => once('installment', () => changeInstallmentsImpl(loan, delta));
  const payoffLoan = (loan) => once('payoff', () => payoffLoanImpl(loan));
  const addMember = () => once('member', addMemberImpl);
  const createLoan = () => once('loan', createLoanImpl);

  const [importingDemo, setImportingDemo] = useState(false);
  const noData = members.length === 0 && contributions.length === 0 && allExpenses.length === 0 && loanRows.length === 0;
  const importDemoImpl = async () => {
    if (!noData) {
      notify('ডেমো তথ্য শুধু খালি সিস্টেমে আনা যায়। আগে "সব তথ্য মুছে ফেলুন" করুন।');
      return;
    }
    if (!await askConfirm('ডেমো তথ্য (১০ জন সদস্য, গত ৩ মাসের জমা, ২টি লোন ও ২টি খরচ) আনবেন?')) return;
    setImportingDemo(true);
    const made = { members: [], contributions: [], expenses: [], loans: [] };
    try {
      const today = dhakaNow().date;
      const [ty, tm] = today.split('-').map(Number);
      const ym = (back) => { const d = new Date(ty, tm - 1 - back, 1); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); };
      const names = ['রুবিন আহমেদ', 'করিম খান', 'ফাতিমা আব্বার', 'সালমা বেগম', 'রহিম উদ্দিন', 'নাজমা খাতুন', 'জাহিদ হাসান', 'মিনা আক্তার', 'সুমন দাস', 'তানিয়া ইসলাম'];
      const mres = await supabase.from('members').insert(names.map((n, i) => ({ name: n, mobile: '0171234567' + i, status: 'pending' }))).select('id, name, mobile, status');
      if (mres.error) throw mres.error;
      const mem = mres.data;
      made.members = mem.map(m => m.id);
      const contribRows = [];
      [3, 2, 1].forEach((back) => mem.forEach((m) => contribRows.push({ member_id: m.id, month: ym(back), amount: 1000, date: ym(back) + '-10', paid_time: '10:00:00', status: 'paid' })));
      const cres = await supabase.from('contributions').insert(contribRows).select();
      if (cres.error) throw cres.error;
      made.contributions = cres.data.map(c => c.id);
      const eres = await supabase.from('expenses').insert([
        { description: 'অফিস ভাড়া', amount: 2000, date: ym(2) + '-15', category: 'ভাড়া' },
        { description: 'বিদ্যুৎ বিল', amount: 800, date: ym(1) + '-12', category: 'ইউটিলিটি' },
      ]).select();
      if (eres.error) throw eres.error;
      made.expenses = eres.data.map(x => x.id);
      const mkLoan = (m, principal, rate, term, paid, created) => {
        const interest = round2(principal * rate / 100);
        const total = round2(principal + interest);
        return { member_id: m.id, principal, interest: rate, term, total_amount: total, monthly_kisti: round2(total / term), status: 'active', paid_installments: paid, total_installments: term, created_date: created };
      };
      const loanOut = [];
      for (const row of [mkLoan(mem[0], 15000, 10, 5, 2, ym(3) + '-12'), mkLoan(mem[1], 10000, 8, 4, 1, ym(2) + '-02')]) {
        const lres = await supabase.from('loans').insert(row).select().single();
        if (lres.error) throw lres.error;
        loanOut.push(rowToLoan(lres.data));
        made.loans.push(lres.data.id);
      }
      setMembers(mem);
      setContributions(cres.data.map(rowToContribution));
      setExpenses(eres.data.map(rowToExpense));
      setLoanRows(loanOut);
      notify('ডেমো তথ্য আনা হয়েছে।');
    } catch (err) {
      // আংশিক তথ্য থাকলে ফিরিয়ে নেওয়া হয়
      if (made.loans.length) await supabase.from('loans').delete().in('id', made.loans);
      if (made.contributions.length) await supabase.from('contributions').delete().in('id', made.contributions);
      if (made.expenses.length) await supabase.from('expenses').delete().in('id', made.expenses);
      if (made.members.length) await supabase.from('members').delete().in('id', made.members);
      notify('ডেমো তথ্য আনা যায়নি: ' + (err.message || err));
    } finally {
      setImportingDemo(false);
    }
  };
  const importDemo = () => once('demo', importDemoImpl);

  const resetEverything = async () => {
    setResetting(true);
    for (const table of ['contributions', 'loans', 'expenses', 'members']) {
      const { error } = await supabase.from(table).delete().gte('id', 0);
      if (error) {
        notify('মুছে ফেলা যায়নি (' + table + '): ' + error.message);
        setResetting(false);
        return;
      }
    }
    localStorage.removeItem('expenses');
    localStorage.removeItem('contributions');
    setContributions([]);
    setExpenses([]);
    setLoanRows([]);
    setMembers([]);
    setShowResetConfirm(false);
    setResetText('');
    setResetting(false);
    notify('সব তথ্য মুছে ফেলা হয়েছে। এখন নতুন করে শুরু করতে পারেন।');
  };

  // কোনো কাজ না করলে ${IDLE_LIMIT_MIN} মিনিট পর (বা একটানা ${MAX_SESSION_HOURS} ঘণ্টা পর) নিজে থেকে লগআউট
  useEffect(() => {
    if (!isLoggedIn) return undefined;
    const expire = (msg) => {
      handleLogout();
      setLoginError(msg);
    };
    const check = () => {
      const t = Date.now();
      if (!localStorage.getItem('loginTime')) localStorage.setItem('loginTime', String(t));
      const last = Number(localStorage.getItem('lastActivity')) || t;
      const login = Number(localStorage.getItem('loginTime')) || t;
      if (t - last >= IDLE_LIMIT_MIN * 60000) {
        expire('নিরাপত্তার জন্য ' + IDLE_LIMIT_MIN + ' মিনিট কোনো কাজ না করায় লগআউট করা হয়েছে। আবার লগইন করুন।');
        return true;
      }
      if (t - login >= MAX_SESSION_HOURS * 3600000) {
        expire('নিরাপত্তার জন্য ' + MAX_SESSION_HOURS + ' ঘণ্টা পর লগআউট করা হয়েছে। আবার লগইন করুন।');
        return true;
      }
      return false;
    };
    if (check()) return undefined;
    let lastWrite = 0;
    const mark = () => {
      const t = Date.now();
      if (t - lastWrite > 5000) {
        lastWrite = t;
        localStorage.setItem('lastActivity', String(t));
      }
    };
    mark();
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'];
    events.forEach((ev) => window.addEventListener(ev, mark, { passive: true, capture: true }));
    const interval = setInterval(check, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, mark, { capture: true }));
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  // Escape চাপলে খোলা ডায়ালগ বন্ধ হয়; ডায়ালগ খুললে ফোকাস ভেতরে যায়
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowContributionHistory(v => (v ? null : v));
        setShowResetConfirm(v => (v ? false : v));
        setShowLogoutConfirm(v => (v ? false : v));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (showContributionHistory || showResetConfirm || showLogoutConfirm) {
      const prev = document.activeElement;
      const el = document.querySelector('[role="dialog"]');
      if (el) el.focus();
      return () => { if (prev && prev.focus && document.body.contains(prev)) prev.focus(); };
    }
    return undefined;
  }, [showContributionHistory, showResetConfirm, showLogoutConfirm]);

  // সুপার অ্যাডমিন সমিতি বন্ধ করলে চালু থাকা সেশনেও কিছুক্ষণের মধ্যে অ্যাক্সেস বন্ধ হয়
  useEffect(() => {
    if (!isLoggedIn || !access || access.none) return undefined;
    const t = setInterval(async () => {
      const r = await supabase.rpc('my_access');
      const a = r.data && r.data[0];
      if (a && a.somiti_status !== 'active') setAccess({ somitiId: a.somiti_id, name: a.somiti_name, status: a.somiti_status, isSuper: a.is_super });
    }, 60000);
    return () => clearInterval(t);
  }, [isLoggedIn, access]);

  // ---------- সুপার অ্যাডমিন ----------
  const [platform, setPlatform] = useState([]);
  const [platformBusy, setPlatformBusy] = useState(false);
  const [newSomiti, setNewSomiti] = useState({ name: '', email: '', password: '' });
  const [openSomitiId, setOpenSomitiId] = useState(null);
  const [somitiUsers, setSomitiUsers] = useState({});
  const [pwInputs, setPwInputs] = useState({});
  const [addAdminForm, setAddAdminForm] = useState({ email: '', password: '' });

  const loadPlatform = async () => {
    const { data, error } = await supabase.rpc('platform_stats');
    if (error) {
      notify('সমিতির তালিকা লোড করা যায়নি: ' + error.message);
      return;
    }
    setPlatform(data || []);
  };
  const loadSomitiUsers = async (id) => {
    const { data, error } = await supabase.rpc('somiti_users', { p_somiti: id });
    if (!error) setSomitiUsers(prev => ({ ...prev, [id]: data || [] }));
  };
  const invokeManage = async (body) => {
    const { data, error } = await supabase.functions.invoke('manage-somiti', { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); msg = j.error || msg; } catch (e) { /* ignore */ }
      if (/not signed in|invalid jwt|jwt expired|session/i.test(String(msg)) || (error.context && error.context.status === 401)) {
        msg = 'আপনার লগইন সেশন আর বৈধ নেই (পাসওয়ার্ড বদলানো বা অনেকক্ষণ পার হওয়ার কারণে হতে পারে)। লগআউট করে আবার লগইন করুন।';
      }
      return { error: msg };
    }
    if (data && data.error) return { error: data.error };
    return { data };
  };
  const validCred = (email, password) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { notify('সঠিক ইমেইল দিন'); return false; }
    if (password.length < 8) { notify('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'); return false; }
    return true;
  };
  const createSomiti = () => once('create-somiti', async () => {
    const name = newSomiti.name.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 80) { notify('সমিতির নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন'); return; }
    if (!validCred(newSomiti.email, newSomiti.password)) return;
    setPlatformBusy(true);
    const r = await invokeManage({ action: 'create_somiti', name, email: newSomiti.email.trim(), password: newSomiti.password });
    setPlatformBusy(false);
    if (r.error) { notify('তৈরি করা যায়নি: ' + r.error); return; }
    setNewSomiti({ name: '', email: '', password: '' });
    await loadPlatform();
    notify('"' + name + '" সমিতি ও অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে। এখন এই ইমেইল-পাসওয়ার্ড দিয়ে লগইন করা যাবে।');
  });
  const toggleSomiti = (row) => once('somiti-' + row.somiti_id, async () => {
    const next = row.status === 'active' ? 'suspended' : 'active';
    if (!await askConfirm(next === 'suspended' ? '"' + row.name + '" সমিতির সবার অ্যাক্সেস বন্ধ করবেন? (তথ্য মুছবে না, আবার চালু করা যাবে)' : '"' + row.name + '" সমিতি আবার চালু করবেন?')) return;
    const { error } = await supabase.rpc('set_somiti_status', { p_id: row.somiti_id, p_status: next });
    if (error) { notify('বদলানো যায়নি: ' + error.message); return; }
    await loadPlatform();
  });
  const removeSomiti = (row) => once('somiti-del-' + row.somiti_id, async () => {
    const typed = await askPrompt('এই সমিতির সব তথ্য (সদস্য, জমা, লোন, খরচ) স্থায়ীভাবে মুছে যাবে।\nনিশ্চিত করতে সমিতির নাম হুবহু লিখুন: ' + row.name);
    if (typed === null) return;
    if (typed.trim() !== row.name) { notify('নাম মেলেনি, মোছা হয়নি'); return; }
    const ul = await supabase.rpc('somiti_users', { p_somiti: row.somiti_id });
    if (ul.error) { notify('অ্যাকাউন্টের তালিকা আনা যায়নি, মোছা হয়নি: ' + ul.error.message); return; }
    const users = (ul.data || []).filter(u => u.user_id !== session?.user?.id);
    const { error } = await supabase.rpc('delete_somiti', { p_id: row.somiti_id });
    if (error) { notify('মোছা যায়নি: ' + error.message); return; }
    const failedUsers = [];
    for (const u of users) { const r = await invokeManage({ action: 'remove_user', user_id: u.user_id }); if (r.error) failedUsers.push(u.email); }
    if (failedUsers.length) notify('সমিতি মোছা হয়েছে, কিন্তু এই লগইন মোছা যায়নি: ' + failedUsers.join(', '));
    setOpenSomitiId(null);
    setSomitiUsers(prev => { const n = { ...prev }; delete n[row.somiti_id]; return n; });
    await loadPlatform();
  });
  const resetUserPassword = (u) => once('pw-' + u.user_id, async () => {
    const pw = pwInputs[u.user_id] || '';
    if (pw.length < 8) { notify('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'); return; }
    const r = await invokeManage({ action: 'reset_password', user_id: u.user_id, password: pw });
    if (r.error) { notify('পাসওয়ার্ড বদলানো যায়নি: ' + r.error); return; }
    setPwInputs(prev => ({ ...prev, [u.user_id]: '' }));
    notify('পাসওয়ার্ড বদলানো হয়েছে');
  });
  const addSomitiAdmin = (somitiId) => once('add-admin', async () => {
    if (!validCred(addAdminForm.email, addAdminForm.password)) return;
    const r = await invokeManage({ action: 'add_admin', somiti_id: somitiId, email: addAdminForm.email.trim(), password: addAdminForm.password });
    if (r.error) { notify('অ্যাডমিন যোগ করা যায়নি: ' + r.error); return; }
    setAddAdminForm({ email: '', password: '' });
    await loadSomitiUsers(somitiId);
    await loadPlatform();
  });
  const removeSomitiUser = (u, somitiId) => once('rm-' + u.user_id, async () => {
    if (!await askConfirm(u.email + ' অ্যাকাউন্টটি মুছে ফেলবেন?')) return;
    const r = await invokeManage({ action: 'remove_user', user_id: u.user_id });
    if (r.error) { notify('মোছা যায়নি: ' + r.error); return; }
    await loadSomitiUsers(somitiId);
    await loadPlatform();
  });
  useEffect(() => {
    if (activeTab === 'platform' && access && access.isSuper) loadPlatform();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, access]);

  const menuItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: '📊' },
    { id: 'members', label: 'সদস্য', icon: '👥' },
    { id: 'loans', label: 'লোন', icon: '💳' },
    { id: 'expenses', label: 'খরচ', icon: '📉' },
    { id: 'reports', label: 'রিপোর্ট', icon: '📋' },
    { id: 'settings', label: 'সেটিংস', icon: '⚙️' },
    ...(access && access.isSuper ? [{ id: 'platform', label: 'সুপার অ্যাডমিন', icon: '🛡️' }] : []),
  ];

  // Members Functions
  const addMemberImpl = async () => {
    const name = newMember.name.trim().replace(/\s+/g, ' ');
    const mobile = newMember.mobile.trim();
    if (!name || !mobile) {
      notify('দয়া করে সব তথ্য পূরণ করুন');
      return;
    }
    if (name.length > 60) {
      notify('নাম ৬০ অক্ষরের মধ্যে হতে হবে');
      return;
    }
    if (members.some(m => m.mobile === mobile)) {
      notify('এই মোবাইল নম্বরে আগেই একজন সদস্য আছেন');
      return;
    }
    const { data, error } = await supabase
      .from('members')
      .insert({ name, mobile, status: 'pending' })
      .select('id, name, mobile, status')
      .single();
    if (error) {
      notify('সদস্য যোগ করা যায়নি: ' + error.message);
      return;
    }
    setMembers(prev => [...prev, data]);
    setNewMember({ name: '', mobile: '' });
    setShowAddMember(false);
  };

  const startEdit = (member) => {
    setEditingId(member.id);
    setEditData({ name: member.name, mobile: member.mobile });
  };

  const saveEdit = async (id) => {
    const name = editData.name.trim().replace(/\s+/g, ' ');
    const mobile = editData.mobile.trim();
    if (!name || !mobile || name.length > 60) {
      notify('নাম (সর্বোচ্চ ৬০ অক্ষর) ও মোবাইল নম্বর দিতে হবে');
      return;
    }
    if (members.some(m => m.id !== id && m.mobile === mobile)) {
      notify('এই মোবাইল নম্বরে আগেই একজন সদস্য আছেন');
      return;
    }
    const { error } = await supabase
      .from('members')
      .update({ name, mobile })
      .eq('id', id);
    if (error) {
      notify('সংরক্ষণ করা যায়নি: ' + error.message);
      return;
    }
    setMembers(members.map(m => (m.id === id ? { ...m, name, mobile } : m)));
    setEditingId(null);
  };

  const deleteMember = async (id) => {
    const { error } = await supabase.from('members').delete().eq('id', id);
    if (error) {
      notify('মুছে ফেলা যায়নি: ' + error.message);
      return;
    }
    setMembers(members.filter(m => m.id !== id));
    setContributions(contributions.filter(c => c.memberId !== id));
    setLoanRows(loanRows.filter(l => l.memberId !== id));
  };


  // Loan Functions
  const calculateLoanDetails = (principal, interest, term) => {
    // সুদ = আসলের শতকরা হার (মেয়াদের উপর নির্ভর করে না); মেয়াদ শুধু কিস্তির সংখ্যা ঠিক করে
    const totalInterest = round2(principal * (interest / 100));
    const totalAmount = round2(principal + totalInterest);
    const monthlyKisti = round2(totalAmount / term);
    return { totalInterest, totalAmount, monthlyKisti };
  };

  // সেটিংসের তালিকা থেকে বৈধ সুদের হার (দশমিক চলবে, যেমন ৭.৫) ও মেয়াদ
  const rateOptions = parseList(loanInterestRates, { min: 0, max: 100 });
  const termOptions = parseList(loanTerms, { integer: true, min: 1, max: 120 });
  const loanInterest = rateOptions.includes(loanForm.interest) ? loanForm.interest : (rateOptions[0] ?? 10);
  const loanTerm = termOptions.includes(loanForm.term) ? loanForm.term : (termOptions[0] ?? 6);

  const membersWithActiveLoan = new Set(loanRows.filter(l => l.status !== 'completed').map(l => l.memberId));
  const eligibleMembers = members.filter(m => !membersWithActiveLoan.has(m.id));

  const createLoanImpl = async () => {
    const principal = round2(parseFloat(loanForm.principal));
    if (!loanForm.memberId) {
      notify('দয়া করে সদস্য বাছাই করুন');
      return;
    }
    if (!validAmount(principal)) {
      notify('লোনের পরিমাণ শূন্যের বেশি একটি সঠিক সংখ্যা হতে হবে');
      return;
    }

    if (principal > cashBalance) {
      notify(cashBalance > 0
        ? 'লোন দেওয়ার মতো নগদ টাকা আছে ৳' + money(cashBalance) + '। এর বেশি লোন দেওয়া যাবে না।'
        : 'এখন লোন দেওয়ার মতো নগদ টাকা নেই (ব্যালেন্স ৳' + money(cashBalance) + ')।');
      return;
    }
    if (membersWithActiveLoan.has(parseInt(loanForm.memberId))) {
      notify('এই সদস্যের একটি লোন এখনো চলমান। আগের লোন পরিশোধ না হওয়া পর্যন্ত নতুন লোন নেওয়া যাবে না।');
      return;
    }

    const { totalAmount, monthlyKisti } = calculateLoanDetails(principal, loanInterest, loanTerm);

    const { data, error } = await supabase
      .from('loans')
      .insert({
        member_id: parseInt(loanForm.memberId),
        principal,
        interest: loanInterest,
        term: loanTerm,
        total_amount: totalAmount,
        monthly_kisti: monthlyKisti,
        status: 'active',
        paid_installments: 0,
        total_installments: loanTerm,
        created_date: dhakaNow().date,
      })
      .select()
      .single();
    if (error) {
      notify(error.code === '23505' ? 'এই সদস্যের একটি লোন এখনো চলমান। আগের লোন পরিশোধ না হওয়া পর্যন্ত নতুন লোন নেওয়া যাবে না।' : (String(error.message).includes('insufficient_funds') ? 'লোন দেওয়ার মতো যথেষ্ট নগদ টাকা নেই।' : 'লোন তৈরি করা যায়নি: ' + error.message));
      return;
    }

    setLoanRows(prev => [...prev, rowToLoan(data)]);
    setLoanForm({ memberId: '', principal: '', interest: 10, term: 6 });
    setShowLoanForm(false);
  };

  const paidCount = members.filter(m => m.status === 'paid').length;
  const totalCollection = contributions.filter(c => c.month === currentMonth).reduce((sum, c) => sum + c.amount, 0);

  // Dashboard figures, all derived from the live lists
  const totalContributions = contributions.reduce((s, c) => s + c.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const activeLoanList = loans.filter(l => l.status === 'active');
  const outstandingLoan = round2(activeLoanList.reduce((s, l) => s + loanOutstanding(l), 0));
  const loanRepaid = round2(loans.reduce((s, l) => s + loanRepaidAmount(l), 0));
  const loanDisbursed = loans.reduce((s, l) => s + l.principal, 0);
  const cashBalance = round2(totalContributions + loanRepaid - loanDisbursed - totalExpenses);

  // আগামী মাসের সম্ভাব্য সংগ্রহ: প্রতিটি সক্রিয় লোনের পরের কিস্তি + সবার মাসিক চাঁদা
  const nextMonthYm = (() => {
    const [y, m] = currentMonth.split('-').map(Number);
    return m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0');
  })();
  const nextInstallments = round2(activeLoanList.reduce((s, l) => s + installmentAmount(l, l.paidInstallments), 0));
  const nextContribDue = !monthlyStart || nextMonthYm >= monthlyStart ? round2(monthlyContribution * members.length) : 0;
  const nextTotal = round2(nextInstallments + nextContribDue);
  const available = round2(Math.max(cashBalance, 0) + nextTotal); // এখনকার নগদ + আগামী মাসের সংগ্রহ
  const lendable = Math.floor(available / 100) * 100;
  const leftover = round2(available - lendable);

  const kpis = [
    { label: 'মোট সংগ্রহ', value: totalContributions, sub: `${contributions.length}টি জমার রেকর্ড`, icon: '💰', gradient: 'from-blue-500 to-blue-600' },
    { label: 'বকেয়া লোন', value: outstandingLoan, sub: `${activeLoanList.length}টি সক্রিয় লোন`, icon: '💳', gradient: 'from-orange-500 to-orange-600' },
    { label: 'মোট খরচ', value: totalExpenses, sub: `${expenses.length}টি খরচ`, icon: '📉', gradient: 'from-slate-500 to-slate-600' },
    { label: 'ব্যালেন্স', value: cashBalance, sub: 'সংগ্রহ + লোন ফেরত − লোন প্রদান − খরচ', icon: '✨', gradient: 'from-green-500 to-green-600' },
  ];

  const chartMonths = [...new Set([
    ...contributions.map(c => c.month),
    ...expenses.map(e => e.date.slice(0, 7)),
  ])].sort();
  const chartMultiYear = new Set(chartMonths.map(m => m.slice(0, 4))).size > 1;
  const chartData = chartMonths.map(m => ({
    month: chartMultiYear ? monthYearLabel(m) : monthLongLabel(m),
    collection: contributions.filter(c => c.month === m).reduce((s, c) => s + c.amount, 0),
    expense: expenses.filter(e => e.date.slice(0, 7) === m).reduce((s, e) => s + e.amount, 0),
  }));

  // রিপোর্টে প্রত্যাশিত জমা: মাসিক জমা শুরুর মাস (না থাকলে প্রথম জমার মাস) থেকে এই মাস পর্যন্ত, বাছাই করা সাল/মাসের মধ্যে
  const dueStart = monthlyStart || (contributions.length ? contributions.map(c => c.month).sort()[0] : currentMonth);
  const dueMonths = (() => {
    const out = [];
    let [y, m] = dueStart.split('-').map(Number);
    const [cy, cm] = currentMonth.split('-').map(Number);
    while ((y < cy || (y === cy && m <= cm)) && out.length < 600) {
      const ym = y + '-' + String(m).padStart(2, '0');
      if ((selectedYear === 'সব' || ym.slice(0, 4) === selectedYear) && (selectedMonth === 'সব' || ym.slice(5, 7) === selectedMonth)) out.push(ym);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
    return out;
  })();
  const isoDate = dhakaNow().date;

  const runExport = async (fn) => {
    try {
      await fn();
    } catch (err) {
      notify('PDF তৈরি করা যায়নি: ' + err.message);
    }
  };

  const exportMembersPdf = () => runExport(() => {
    const body =
      pdfSummary([
        ['মোট সদস্য', String(members.length)],
        ['জমা হয়েছে', String(paidCount)],
        ['বকেয়া', String(members.filter(m => m.status === 'pending').length)],
        ['মাসিক জমা', taka(monthlyContribution)],
      ]) +
      pdfTable('সদস্য তালিকা', [
        { label: 'ক্রমিক', align: 'center' },
        { label: 'নাম' },
        { label: 'মোবাইল' },
        { label: 'মাসিক জমা', align: 'right' },
        { label: 'অবস্থা', align: 'center' },
      ], members.map((m, i) => [
        String(i + 1),
        m.name,
        m.mobile,
        taka(monthlyContribution),
        m.status === 'paid' ? { t: 'পরিশোধিত', c: '#15803d' } : m.status === 'notstarted' ? { t: 'শুরু হয়নি', c: '#6b7280' } : { t: 'বকেয়া', c: '#c2410c' },
      ]));
    return exportPdf(`members_${isoDate}.pdf`, 'সদস্য তালিকা', body);
  });

  const exportFinancialPdf = () => runExport(() => {
    const totalIn = transactions.reduce((s, t) => s + t.amount, 0);
    const activeLoans = loans.filter(l => l.status === 'active');
    const activeLoanAmount = activeLoans.reduce((s, l) => s + l.principal, 0);
    const interestEarned = round2(loans.reduce((s, l) => s + loanInterestReceived(l), 0));
    const totalOut = expenses.reduce((s, e) => s + e.amount, 0);

    const byMonth = {};
    transactions.forEach(t => {
      byMonth[t.ym] = byMonth[t.ym] || { count: 0, sum: 0 };
      byMonth[t.ym].count += 1;
      byMonth[t.ym].sum += t.amount;
    });

    const body =
      pdfSummary([
        ['মোট সংগ্রহ', taka(totalIn)],
        ['সক্রিয় লোন', taka(activeLoanAmount)],
        ['সুদ আয়', taka(interestEarned)],
        ['মোট খরচ', taka(totalOut)],
      ]) +
      pdfTable('মাসিক সংগ্রহ রিপোর্ট', [
        { label: 'ক্রমিক', align: 'center' },
        { label: 'মাস' },
        { label: 'লেনদেন', align: 'center' },
        { label: 'মোট সংগ্রহ', align: 'right' },
      ], Object.keys(byMonth).sort().map((ym, i) => [String(i + 1), monthYearLabel(ym), String(byMonth[ym].count), taka(byMonth[ym].sum)])) +
      pdfTable('খরচের তালিকা', [
        { label: 'ক্রমিক', align: 'center' },
        { label: 'তারিখ' },
        { label: 'বিবরণ' },
        { label: 'ধরন' },
        { label: 'পরিমাণ', align: 'right' },
      ], expenses.map((e, i) => [String(i + 1), e.date, e.description, e.category, taka(e.amount)])) +
      pdfTable('সদস্যদের পেমেন্ট অবস্থা', [
        { label: 'ক্রমিক', align: 'center' },
        { label: 'নাম' },
        { label: 'অবস্থা', align: 'center' },
      ], members.map((m, i) => [
        String(i + 1),
        m.name,
        m.status === 'paid' ? { t: 'পরিশোধিত', c: '#15803d' } : m.status === 'notstarted' ? { t: 'শুরু হয়নি', c: '#6b7280' } : { t: 'বকেয়া', c: '#c2410c' },
      ]));
    return exportPdf(`financial_report_${isoDate}.pdf`, 'আর্থিক রিপোর্ট', body);
  });

  const exportLoansPdf = () => runExport(() => {
    const body =
      pdfSummary([
        ['মোট লোন', String(loans.length)],
        ['সক্রিয় লোন', String(loans.filter(l => l.status === 'active').length)],
        ['মোট মূল', taka(loans.reduce((s, l) => s + l.principal, 0))],
        ['মোট পরিশোধযোগ্য', taka(loans.reduce((s, l) => s + l.totalAmount, 0))],
      ]) +
      pdfTable('লোন রেকর্ড', [
        { label: 'ক্রমিক', align: 'center' },
        { label: 'সদস্য' },
        { label: 'মূল', align: 'right' },
        { label: 'সুদ', align: 'center' },
        { label: 'মেয়াদ', align: 'center' },
        { label: 'মাসিক কিস্তি', align: 'right' },
        { label: 'কিস্তি', align: 'center' },
        { label: 'অবস্থা', align: 'center' },
      ], loans.map((l, i) => [
        String(i + 1),
        l.member,
        taka(l.principal),
        l.interest + '%',
        l.term + ' মাস',
        taka(l.monthlyKisti),
        `${l.paidInstallments}/${l.totalInstallments}`,
        l.status === 'active' ? { t: 'সক্রিয়', c: '#0f766e' } : { t: 'সম্পন্ন', c: '#6b7280' },
      ]));
    return exportPdf(`loans_${isoDate}.pdf`, 'লোন রেকর্ড', body);
  });

  if (!authReady) {
    return <LoadingScreen text="লোড হচ্ছে…" />;
  }

  if (isLoggedIn && loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div role="alert" className="bg-white rounded-xl border border-gray-200 p-6 max-w-sm w-full text-center">
          {loadError === DB_DOWN ? <div className="text-left mb-4"><DbDownNotice /></div> : (<>
            <div className="text-4xl mb-3">⚠️</div>
            <p className="text-sm text-gray-800 mb-4 break-words">{loadError}</p>
          </>)}
          <div className="flex gap-2 justify-center">
            <button onClick={() => setReloadKey(k => k + 1)} className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 h-9 rounded-lg text-sm font-semibold">আবার চেষ্টা করুন</button>
            <button onClick={handleLogout} className="bg-gray-100 border border-gray-300 text-gray-800 px-4 h-9 rounded-lg text-sm font-medium">লগআউট</button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoggedIn && !accessLoaded && !dataLoading) {
    return <LoadingScreen text="লোড হচ্ছে…" />;
  }

  if (isLoggedIn && dataLoading) {
    return <LoadingScreen text="তথ্য লোড হচ্ছে…" />;
  }

  if (isLoggedIn && access && (access.none || access.status !== 'active')) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div role="alert" className="bg-white rounded-2xl border border-gray-200 shadow-lg p-8 w-full max-w-md text-center">
          <div className="text-5xl mb-4">{access.none ? '🔒' : '⏸️'}</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">{access.none ? 'অ্যাক্সেস নেই' : 'অ্যাক্সেস সাময়িক বন্ধ'}</h1>
          <p className="text-sm text-gray-700 mb-6">
            {access.none
              ? 'এই অ্যাকাউন্টে কোনো সমিতির অ্যাক্সেস দেওয়া হয়নি। যিনি আপনাকে সিস্টেমটি দিয়েছেন তার সাথে যোগাযোগ করুন।'
              : '"' + (access.name || '') + '" সমিতির অ্যাক্সেস এখন সাময়িকভাবে বন্ধ আছে। যিনি আপনাকে সিস্টেমটি দিয়েছেন তার সাথে যোগাযোগ করুন।'}
          </p>
          <button onClick={handleLogout} className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-5 h-9 rounded-lg text-sm font-semibold">লগআউট করুন</button>
        </div>
      </div>
    );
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
            <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent mb-2 leading-tight">সমিতি ম্যানেজার</h1>
            <p className="text-gray-600 text-sm">আপনার সমিতির আর্থিক ব্যবস্থাপনা সহজ করুন</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-1">ইমেইল</label>
              <input id="login-email" type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full h-9 px-3 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 transition" placeholder="আপনার ইমেইল" aria-label="ইমেইল" autoComplete="email" />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-1">পাসওয়ার্ড</label>
              <div className="relative">
                <input id="login-password" type={showLoginPw ? 'text' : 'password'} required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full h-9 pl-3 pr-10 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 transition" placeholder="পাসওয়ার্ড" aria-label="পাসওয়ার্ড" autoComplete="current-password" />
                <button type="button" onClick={() => setShowLoginPw(v => !v)} aria-label={showLoginPw ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'} aria-pressed={showLoginPw} title={showLoginPw ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'} className="absolute inset-y-0 right-0 w-10 flex items-center justify-center text-gray-500 hover:text-teal-700">
                  {showLoginPw ? (
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                  )}
                </button>
              </div>
            </div>
            {loginDown && <DbDownNotice compact />}
            {loginError && <p role="alert" className="text-sm text-orange-700 font-medium">{loginError}</p>}
            <button type="submit" disabled={loggingIn} className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 text-white h-9 text-sm rounded-lg font-semibold hover:shadow-lg transition duration-200 disabled:opacity-60">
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
      {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-30 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <div className={`relative shrink-0 transition-all duration-300 ${sidebarOpen ? 'w-14 md:w-64' : 'w-14 md:w-20'}`}>
        <aside className={`bg-gradient-to-b from-gray-50 to-gray-100 text-gray-900 h-full flex flex-col border-r border-gray-200 transition-all duration-300 ${
          sidebarOpen ? 'max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-52 max-md:shadow-2xl w-full' : 'w-full'
        }`}>
          <div className={`h-12 md:h-16 flex items-center border-b border-gray-200 ${sidebarOpen ? 'px-4' : 'justify-center'}`}>
            <div className="text-base md:text-xl font-black bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent">
              {sidebarOpen ? 'সমিতি' : '৳'}
            </div>
          </div>
          <nav className={`flex-1 mt-3 md:mt-6 space-y-1 ${sidebarOpen ? 'px-2' : 'px-1'}`}>
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); if (window.innerWidth < 768) setSidebarOpen(false); }}
                className={`flex items-center rounded-lg text-sm transition duration-200 ${
                  sidebarOpen ? 'w-full gap-3 px-3 h-10' : 'w-10 h-10 mx-auto justify-center md:w-12'
                } ${
                  activeTab === item.id
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-gray-200 hover:text-teal-700'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <NavIcon id={item.id} />
                {sidebarOpen && <span className="font-medium">{item.label}</span>}
              </button>
            ))}
          </nav>
          <div className={`border-t border-gray-200 py-2 ${sidebarOpen ? 'px-2' : 'px-1'}`}>
            <button
              onClick={() => setShowLogoutConfirm(true)}
              title="লগআউট"
              aria-label="লগআউট"
              className={`flex items-center text-gray-600 hover:bg-teal-50 hover:text-teal-700 transition rounded-lg ${
                sidebarOpen ? 'w-full gap-3 px-3 h-10 text-sm font-medium' : 'flex-col justify-center w-11 mx-auto py-1 md:w-12 gap-0.5'
              }`}
            >
              <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
              <span className={sidebarOpen ? '' : 'text-[10px] leading-none'}>লগআউট</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-3 md:px-8 h-12 md:h-16 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-1 md:gap-4 min-w-0 flex-1">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 md:p-2 hover:bg-gray-100 rounded-lg transition"
              title="মেনু" aria-label="মেনু খুলুন বা বন্ধ করুন" aria-expanded={sidebarOpen}
            >
              <svg className="w-5 h-5 md:w-6 md:h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-[15px] md:text-xl font-bold bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent whitespace-nowrap truncate">সমিতি ম্যানেজার</h1>
            {access && access.name && <span className="hidden md:inline text-sm text-gray-700 font-medium truncate">· {access.name}</span>}
          </div>
          <div className="text-[11px] md:text-sm text-gray-600 font-medium whitespace-nowrap shrink-0 ml-2"><span className="hidden md:inline">📅 </span>{new Date().toLocaleDateString('bn-BD')}</div>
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
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-6">
                {kpis.map((kpi, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 hover:shadow-xl transform md:hover:-translate-y-1 transition duration-200 group"
                  >
                    <div className={`bg-gradient-to-br ${kpi.gradient} w-9 h-9 md:w-14 md:h-14 rounded-lg flex items-center justify-center text-lg md:text-2xl mb-2 md:mb-4 group-hover:scale-110 transition shadow-md`}>
                      {kpi.icon}
                    </div>
                    <p className="text-gray-600 text-xs md:text-sm font-medium uppercase tracking-wide">{kpi.label}</p>
                    <p className="text-base md:text-3xl font-bold text-gray-900 mt-1 md:mt-2">{kpi.value < 0 ? '−' : ''}৳{money(Math.abs(kpi.value))}</p>
                    <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-3 leading-tight">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-6">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 p-3 md:p-6">
                  <p className="text-blue-900 font-semibold text-xs md:text-sm uppercase">সক্রিয় সদস্য</p>
                  <p className="text-2xl md:text-4xl font-black text-blue-600 mt-1 md:mt-2">{members.length}</p>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 p-3 md:p-6">
                  <p className="text-purple-900 font-semibold text-xs md:text-sm uppercase">জমা হয়েছে</p>
                  <p className="text-2xl md:text-4xl font-black text-purple-600 mt-1 md:mt-2">{paidCount}/{members.length}</p>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 p-3 md:p-6">
                  <p className="text-green-900 font-semibold text-xs md:text-sm uppercase">এই মাসের সংগ্রহ</p>
                  <p className="text-lg md:text-4xl font-black text-green-700 mt-1 md:mt-2">৳{money(totalCollection)}</p>
                </div>
                <div className="bg-gradient-to-br from-orange-50 to-amber-100 rounded-xl border border-orange-200 p-3 md:p-6">
                  <p className="text-orange-900 font-semibold text-xs md:text-sm uppercase">ঋণগ্রস্ত সদস্য</p>
                  <p className="text-2xl md:text-4xl font-black text-orange-700 mt-1 md:mt-2">{new Set(activeLoanList.map(l => l.memberId)).size}<span className="text-sm md:text-lg font-semibold text-orange-700"> জন</span></p>
                  <p className="text-xs text-orange-800 mt-1">{activeLoanList.length}টি সক্রিয় লোন</p>
                </div>
              </div>

              {/* Next month forecast */}
              <div className="bg-white rounded-xl border border-teal-200 p-3 md:p-6 shadow-sm">
                <h3 className="text-sm md:text-lg font-bold text-gray-900 mb-2 md:mb-4">📅 আগামী মাসের সম্ভাব্য সংগ্রহ ({monthYearLabel(nextMonthYm)})</h3>
                <div className="grid grid-cols-3 gap-2 md:gap-4">
                  <div className="rounded-lg bg-blue-50 border border-blue-100 p-2 md:p-3">
                    <p className="text-xs text-gray-700">লোনের কিস্তি</p>
                    <p className="text-sm md:text-2xl font-bold text-blue-700">৳{money(nextInstallments)}</p>
                    <p className="text-xs text-gray-600">{activeLoanList.length}টি সক্রিয় লোন</p>
                  </div>
                  <div className="rounded-lg bg-purple-50 border border-purple-100 p-2 md:p-3">
                    <p className="text-xs text-gray-700">মাসিক চাঁদা</p>
                    <p className="text-sm md:text-2xl font-bold text-purple-700">৳{money(nextContribDue)}</p>
                    <p className="text-xs text-gray-600">{nextContribDue > 0 ? members.length + ' জন × ৳' + money(monthlyContribution) : 'তখনো শুরু হবে না'}</p>
                  </div>
                  <div className="rounded-lg bg-teal-50 border border-teal-100 p-2 md:p-3">
                    <p className="text-xs text-gray-700">মোট সংগ্রহ</p>
                    <p className="text-sm md:text-2xl font-bold text-teal-700">৳{money(nextTotal)}</p>
                    <p className="text-xs text-gray-600">কিস্তি + চাঁদা</p>
                  </div>
                </div>
                <div className="mt-2 md:mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green-50 border border-green-200 p-3">
                  <div>
                    <p className="text-xs md:text-sm text-green-900 font-semibold">{monthYearLabel(nextMonthYm)}-এর মিটিংয়ে সংগ্রহের পর লোন দেওয়া যাবে (১০০ টাকার গুণিতকে)</p>
                    <p className="text-xs text-gray-700">আজ হাতে আছে ৳{money(Math.max(cashBalance, 0))} (আজ এর বেশি লোন দেওয়া যাবে না) + আগামী মাসের সংগ্রহ ৳{money(nextTotal)}</p>
                    <p className="text-xl md:text-3xl font-black text-green-700">৳{money(lendable)}</p>
                  </div>
                  <p className="text-xs md:text-sm text-gray-700">এক্সট্রা থাকবে: <span className="font-bold">৳{money(leftover)}</span></p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 shadow-sm hover:shadow-lg transition">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-6">📈 মাসিক সংগ্রহ ট্রেন্ড</h3>
                  {chartData.length === 0 ? (
                    <p className="text-sm text-gray-500 py-16 text-center">এখনো কোনো তথ্য নেই</p>
                  ) : (
                  <>
                  <ResponsiveContainer width="100%" height={210}>
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCollection" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_TEAL} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={CHART_TEAL} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={axisTick} padding={{ left: 24, right: 24 }} />
                      <YAxis axisLine={false} tickLine={false} tick={axisTick} width={58} tickFormatter={compact} />
                      <Tooltip content={<ChartTip />} cursor={{ stroke: CHART_TEAL, strokeOpacity: 0.25, strokeWidth: 1 }} />
                      <Area type="monotone" dataKey="collection" name="সংগ্রহ" stroke={CHART_TEAL} strokeWidth={2.5} fill="url(#colorCollection)" dot={{ r: 3.5, fill: '#fff', stroke: CHART_TEAL, strokeWidth: 2 }} activeDot={{ r: 5, fill: CHART_TEAL, stroke: '#fff', strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                  <LegendDots items={[[CHART_TEAL, 'সংগ্রহ']]} />
                  </>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 shadow-sm hover:shadow-lg transition">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-6">💰 সংগ্রহ ও খরচ তুলনা</h3>
                  {chartData.length === 0 ? (
                    <p className="text-sm text-gray-500 py-16 text-center">এখনো কোনো তথ্য নেই</p>
                  ) : (
                  <>
                  <ResponsiveContainer width="100%" height={210}>
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 4" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={axisTick} />
                      <YAxis axisLine={false} tickLine={false} tick={axisTick} width={58} tickFormatter={compact} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(15,118,110,0.06)', radius: 8 }} />
                      <Bar dataKey="collection" name="সংগ্রহ" fill={CHART_TEAL} radius={[6, 6, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="expense" name="খরচ" fill={CHART_AMBER} radius={[6, 6, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                  <LegendDots items={[[CHART_TEAL, 'সংগ্রহ'], [CHART_AMBER, 'খরচ']]} />
                  </>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="p-3 md:p-8 max-w-full md:max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 md:mb-8">
                <div>
                  <h2 className="text-xl md:text-3xl font-bold text-gray-900">👥 সদস্য ব্যবস্থাপনা</h2>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className={PILL}>📅 {monthYearLabel(currentMonth)}</span>
                    <span className={PILL}>মোট: {members.length} জন</span>
                    <span className={PILL_GREEN}>জমা হয়েছে: {paidCount}</span>
                    {monthlyStarted
                      ? <span className={PILL_AMBER}>বকেয়া: {members.length - paidCount}</span>
                      : <span className={PILL_AMBER}>মাসিক জমা শুরু: {monthYearLabel(monthlyStart)}</span>}
                  </div>
                </div>
                <button
                  onClick={() => setShowAddMember(!showAddMember)}
                  className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-3 h-9 rounded-lg font-medium text-sm hover:shadow-lg transition whitespace-nowrap"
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
                      placeholder="সদস্যের নাম" aria-label="সদস্যের নাম" maxLength={60}
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      className="h-9 px-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                    />
                    <input
                      type="tel"
                      placeholder="মোবাইল নম্বর" aria-label="মোবাইল নম্বর" maxLength={20}
                      value={newMember.mobile}
                      onChange={(e) => setNewMember({ ...newMember, mobile: e.target.value })}
                      className="h-9 px-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                    />
                  </div>
                  <button
                    onClick={addMember}
                    className="mt-3 w-full h-9 bg-gradient-to-r from-teal-700 to-cyan-700 text-white rounded-lg text-sm font-semibold hover:shadow-lg transition"
                  >
                    ✓ সদস্য যোগ করুন
                  </button>
                </div>
              )}

              {/* Members Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className={`rounded-xl border p-3 md:p-5 shadow-sm hover:shadow-md transition ${
                      member.status === 'paid'
                        ? 'bg-green-50 border-green-100'
                        : member.status === 'notstarted'
                          ? 'bg-gray-50 border-gray-200'
                          : 'bg-orange-50 border-orange-100'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-2 md:mb-4">
                      <div className="flex-1">
                        {editingId === member.id ? (
                          <input
                            type="text"
                            value={editData.name}
                            onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                            className="w-full text-lg md:text-xl font-bold px-2 py-1 rounded border-2 border-teal-500 focus:outline-none mb-2"
                          />
                        ) : (
                          <h3 className="text-base md:text-xl font-bold text-gray-900 break-words [overflow-wrap:anywhere]">{member.name}</h3>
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
                          : member.status === 'notstarted'
                            ? 'bg-gray-100 text-gray-600'
                            : 'bg-orange-100 text-orange-700'
                      }`}>
                        {member.status === 'paid' ? '✓' : member.status === 'notstarted' ? '–' : '⏳'}
                      </span>
                    </div>

                    {/* Amount - Simplified */}
                    <div className="mb-3 pb-3 border-b border-gray-100">
                      <p className="text-xs text-gray-500 mb-1">মাসিক জমা</p>
                      <p className="text-lg md:text-xl font-bold text-teal-700">৳{money(monthlyContribution)}</p>
                    </div>

                    {/* পেমেন্ট টগল: চালু = এই মাসের জমা রেকর্ড হয় */}
                    <div className="mb-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <button
                          role="switch"
                          aria-checked={member.status === 'paid'}
                          onClick={() => toggleStatus(member.id)}
                          disabled={savingContribution || member.status !== 'pending'}
                          title={member.status === 'paid' ? 'এই মাসের জমা রেকর্ড হয়ে গেছে, লক করা' : member.status === 'notstarted' ? 'মাসিক জমা এখনো শুরু হয়নি' : 'চাপলে এই মাসের জমা রেকর্ড হবে'}
                          className={`relative inline-flex h-5 w-10 items-center rounded-full transition ${
                            member.status === 'paid' ? 'bg-green-400 cursor-not-allowed' : member.status === 'notstarted' ? 'bg-gray-300 cursor-not-allowed' : 'bg-orange-300 cursor-pointer'
                          } ${savingContribution ? 'opacity-60' : ''}`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                            member.status === 'paid' ? 'translate-x-5' : 'translate-x-0.5'
                          }`}/>
                        </button>
                        <span className="text-xs font-medium text-gray-700">
                          {member.status === 'paid' ? '🔒 জমা হয়েছে' : member.status === 'notstarted' ? 'মাসিক জমা শুরু হয়নি' : 'পেন্ডিং'}
                        </span>
                      </label>
                    </div>

                    {/* Only show Contribution History button - NO Edit/Delete in Members tab */}
                    {editingId !== member.id && (
                      <button
                        onClick={() => {
                          setContributionForm({ month: dhakaNow().date.slice(0, 7), amount: monthlyContribution, date: dhakaNow().date });
                          setShowContributionHistory(member.id);
                        }}
                        className="w-full bg-teal-100 text-teal-700 px-3 py-2 rounded-lg font-medium text-xs hover:bg-teal-200 transition"
                      >
                        📅 জমার তারিখ
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Contribution History Modal */}
              {showContributionHistory && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                  <div role="dialog" aria-modal="true" aria-labelledby="deposit-title" tabIndex={-1} className="bg-white rounded-xl border-2 border-teal-200 p-6 max-w-md w-full max-h-[85vh] overflow-y-auto outline-none">
                    <div className="flex justify-between items-center mb-4">
                      <h3 id="deposit-title" className="text-lg font-bold text-gray-900 break-words min-w-0">📅 জমার তারিখ — {members.find(m => m.id === showContributionHistory)?.name}</h3>
                      <button onClick={() => setShowContributionHistory(null)} aria-label="বন্ধ করুন" className="text-gray-600 hover:text-gray-800 text-2xl px-2 shrink-0">✕</button>
                    </div>

                    {/* Contribution List */}
                    <div className="space-y-2 mb-4">
                      {contributions.filter(c => c.memberId === showContributionHistory).map(c => (
                        <div key={c.id} className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg p-3 flex justify-between items-center border border-teal-200">
                          <div>
                            <p className="font-semibold text-gray-900 text-sm">{new Date(c.date).toLocaleDateString('bn-BD')} · {timeLabel(c.time)}</p>
                            <p className="text-xs text-gray-600">{monthYearLabel(c.month)}</p>
                          </div>
                          <p className="font-bold text-teal-700 text-sm">৳{money(c.amount)}</p>
                        </div>
                      ))}
                    </div>

                    {/* Add New Contribution */}
                    <div className="border-t pt-4">
                      <h4 className="text-sm font-bold text-gray-900 mb-1">বকেয়া বা বিশেষ জমা যোগ করুন</h4>
                      <p className="text-xs text-gray-500 mb-3">প্রতি মাসের নিয়মিত জমা ধরে নেওয়া হয়। শুধু বাকি থাকা মাস বা ভিন্ন পরিমাণ হলে এখানে যোগ করুন। একই মাসে একবারের বেশি যোগ হবে না।</p>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">কোন মাসের জমা</label>
                      <input
                        type="month"
                        value={contributionForm.month}
                        aria-label="কোন মাসের জমা"
                        onChange={(e) => setContributionForm({...contributionForm, month: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <label className="block text-xs font-semibold text-gray-700 mb-1">জমার পরিমাণ (টাকা)</label>
                      <input
                        type="number" step="0.01"
                        value={contributionForm.amount}
                        onChange={(e) => setContributionForm({...contributionForm, amount: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        placeholder="পরিমাণ" aria-label="জমার পরিমাণ"
                      />
                      <label className="block text-xs font-semibold text-gray-700 mb-1">জমার তারিখ <span className="font-normal text-gray-500">(সময় নিজে থেকেই বাংলাদেশ সময় অনুযায়ী যোগ হবে)</span></label>
                      <input
                        type="date"
                        value={contributionForm.date}
                        aria-label="জমার তারিখ"
                        onChange={(e) => setContributionForm({...contributionForm, date: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      {contributions.some(c => c.memberId === showContributionHistory && c.month === contributionForm.month) && (
                        <p className="text-xs text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 mb-3">এই মাসের জমা আগেই যোগ করা হয়েছে। অন্য মাস বেছে নিন।</p>
                      )}
                      <button
                        onClick={() => addContribution(showContributionHistory)}
                        disabled={savingContribution || contributions.some(c => c.memberId === showContributionHistory && c.month === contributionForm.month)}
                        className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-3 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none"
                      >
                        {savingContribution ? 'যোগ হচ্ছে...' : '✓ যোগ করুন'}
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
                <h2 className="text-xl md:text-3xl font-bold text-gray-900">💳 লোন ব্যবস্থাপনা</h2>
                <button
                  onClick={() => setShowLoanForm(!showLoanForm)}
                  className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-3 h-9 rounded-lg font-medium text-sm hover:shadow-lg transition"
                >
                  + নতুন লোন
                </button>
              </div>

              {/* Active/Completed/History Toggle */}
              <div className="flex gap-2 md:gap-3 mb-4 md:mb-6 flex-wrap">
                <button
                  onClick={() => setLoanView('active')}
                  className={`px-3 h-8 md:h-9 rounded-lg font-medium text-xs md:text-sm transition ${
                    loanView === 'active'
                      ? 'bg-teal-700 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  📋 সক্রিয় ({loans.filter(l => l.status !== 'completed').length})
                </button>
                <button
                  onClick={() => setLoanView('completed')}
                  className={`px-3 h-8 md:h-9 rounded-lg font-medium text-xs md:text-sm transition ${
                    loanView === 'completed'
                      ? 'bg-teal-700 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  ✓ পরিশোধিত ({loans.filter(l => l.status === 'completed').length})
                </button>
                <button
                  onClick={() => setLoanView('history')}
                  className={`px-3 h-8 md:h-9 rounded-lg font-medium text-xs md:text-sm transition ${
                    loanView === 'history'
                      ? 'bg-teal-700 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  📊 হিস্টোরি
                </button>
              </div>

              {/* Loan Form */}
              {showLoanForm && (
                <div className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 mb-6 shadow-sm">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-5">নতুন লোন</h3>
                  <div className="grid grid-cols-2 gap-3 md:gap-5">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">সদস্য</label>
                      <select
                        value={loanForm.memberId}
                        aria-label="সদস্য"
                        onChange={(e) => setLoanForm({ ...loanForm, memberId: e.target.value })}
                        className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      >
                        <option value="">সদস্য বেছে নিন</option>
                        {eligibleMembers.map(m => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      {membersWithActiveLoan.size > 0 && (
                        <p className="text-[11px] text-gray-500 mt-1">চলমান লোন থাকায় {membersWithActiveLoan.size} জন সদস্য তালিকায় নেই। লোন পরিশোধ হলে আবার আসবে।</p>
                      )}
                    </div>

                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">লোনের পরিমাণ (টাকা) <span className={`font-normal ${parseFloat(loanForm.principal) > cashBalance ? 'text-orange-700' : 'text-gray-600'}`}>— দেওয়ার মতো নগদ ৳{money(Math.max(cashBalance, 0))}{parseFloat(loanForm.principal) > cashBalance ? ' (এর বেশি দেওয়া যাবে না)' : ''}</span></label>
                      <input
                        type="number" step="0.01"
                        value={loanForm.principal}
                        onChange={(e) => setLoanForm({ ...loanForm, principal: e.target.value })}
                        placeholder="যেমন: ১০০০০" aria-label="লোনের পরিমাণ"
                        className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">সুদের হার</label>
                      <select
                        value={loanInterest}
                        aria-label="সুদের হার"
                        onChange={(e) => setLoanForm({ ...loanForm, interest: parseFloat(e.target.value) })}
                        className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      >
                        {rateOptions.map((rate, i) => (
                          <option key={i} value={rate}>{rate}%</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">কত মাসে শোধ</label>
                      <select
                        value={loanTerm}
                        aria-label="কত মাসে শোধ"
                        onChange={(e) => setLoanForm({ ...loanForm, term: parseInt(e.target.value, 10) })}
                        className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      >
                        {termOptions.map((term, i) => (
                          <option key={i} value={term}>{term} মাস</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {validAmount(parseFloat(loanForm.principal)) && (
                    <div className="mt-3 md:mt-5 p-3 bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg border border-teal-200">
                      {(() => {
                        const { totalInterest, totalAmount, monthlyKisti } = calculateLoanDetails(
                          parseFloat(loanForm.principal),
                          loanInterest,
                          loanTerm
                        );
                        return (
                          <div className="grid grid-cols-4 gap-1 md:gap-4 text-center">
                            <div>
                              <p className="text-[10px] md:text-xs text-gray-600">সুদ</p>
                              <p className="text-xs md:text-lg font-bold text-gray-900">৳{money(totalInterest)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] md:text-xs text-gray-600">মোট</p>
                              <p className="text-xs md:text-lg font-bold text-gray-900">৳{money(totalAmount)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] md:text-xs text-gray-600">কিস্তি প্রতি</p>
                              <p className="text-xs md:text-lg font-bold text-teal-700">৳{money(monthlyKisti)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] md:text-xs text-gray-600">কিস্তি সংখ্যা</p>
                              <p className="text-xs md:text-lg font-bold text-gray-900">{loanTerm}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div className="mt-3 md:mt-5 flex gap-2 justify-end">
                    <button
                      onClick={() => setShowLoanForm(false)}
                      className="px-4 h-9 bg-gray-100 text-gray-700 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-200 transition"
                    >
                      বাতিল
                    </button>
                    <button
                      onClick={createLoan}
                      disabled={parseFloat(loanForm.principal) > cashBalance}
                      className="disabled:opacity-40 disabled:cursor-not-allowed px-5 h-9 bg-gradient-to-r from-teal-700 to-cyan-700 text-white rounded-lg text-sm font-semibold hover:shadow-lg transition"
                    >
                      ✓ লোন তৈরি করুন
                    </button>
                  </div>
                </div>
              )}

              {/* Loans Grid or History */}
              {loanView !== 'history' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-min items-start">
                {loans.filter(loan => loanView === 'completed' ? loan.status === 'completed' : loan.status !== 'completed').map((loan, idx) => (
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
                          <h3 className="text-lg font-bold text-gray-900">{(idx + 1).toLocaleString('bn-BD')}. {loan.member}</h3>
                          <p className="text-xs text-gray-600 mt-1">৳{money(loan.principal)} @ {loan.interest}% ({loan.term} মাস)</p>
                        </div>
                        <span className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${
                          loan.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {loan.paidInstallments}/{loan.totalInstallments}
                        </span>
                      </div>

                      <div className="bg-gray-200 rounded-lg h-2 overflow-hidden mb-3">
                        <div
                          className="bg-gradient-to-r from-teal-700 to-cyan-700 h-full transition-all"
                          style={{ width: `${(loan.paidInstallments / loan.totalInstallments) * 100}%` }}
                        ></div>
                      </div>

                      <div className="text-center">
                        <p className="text-sm font-bold text-gray-900">মাসিক: ৳{money(loan.monthlyKisti)}</p>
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
                            <p className="font-bold text-gray-900">৳{money(loan.totalAmount)}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xs text-gray-600">বাকি</p>
                            <p className="font-bold text-orange-700">৳{money(loanOutstanding(loan))}</p>
                          </div>
                        </div>

                        {loan.status !== 'completed' && (
                          <div className="mb-4 p-3 rounded-lg border border-teal-200 bg-teal-50">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-900">💰 সম্পূর্ণ লোন পরিশোধ</p>
                                <p className="text-xs text-gray-700 mt-0.5">{loan.paidInstallments}টি কিস্তির পর বাকি ৳{money(loanOutstanding(loan))} একসাথে শোধ</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="date"
                                  value={payoffDates[loan.id] || dhakaNow().date}
                                  min={String(loan.createdDate).slice(0, 10)}
                                  max={dhakaNow().date}
                                  onChange={(e) => setPayoffDates({ ...payoffDates, [loan.id]: e.target.value })}
                                  aria-label="পরিশোধের তারিখ"
                                  className="h-9 px-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                                />
                                <button
                                  onClick={() => payoffLoan(loan)}
                                  disabled={savingPayoff}
                                  aria-label="সম্পূর্ণ লোন পরিশোধ করুন"
                                  title="চাপলে বাকি সব টাকা একসাথে পরিশোধ হবে"
                                  className={`relative inline-flex h-7 w-14 items-center rounded-full bg-orange-400 flex-shrink-0 ${savingPayoff ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                  <span className="inline-block h-5 w-5 transform rounded-full bg-white translate-x-1" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Installments List - Table format */}
                        {loan.status === 'completed' ? (
                          <p className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 mb-3">
                            🔒 লোন সম্পূর্ণ পরিশোধিত। এটি লক করা আছে, আর বদলানো যাবে না।
                            {loan.payoffDate && (
                              <span className="block mt-1 font-normal">
                                {new Date(loan.payoffDate).toLocaleDateString('bn-BD')} তারিখে {loan.payoffAfter}টি কিস্তির পর বাকি ৳{money(round2(loan.totalAmount - (loan.payoffAfter || 0) * loan.monthlyKisti))} একসাথে পরিশোধ করা হয়েছে।
                              </span>
                            )}
                          </p>
                        ) : (
                          <>
                            <p className="text-xs font-bold text-gray-900 mb-1">কিস্তি সূচি (ক্রমানুসারে টগল করে পরিশোধ চিহ্নিত করুন):</p>
                            <p className="text-xs text-gray-600 mb-3">কিস্তির তারিখ প্রতি মাসের {meetingDay} তারিখ। তারিখ না আসা পর্যন্ত শোধ চিহ্নিত করা যায় না; আগাম শোধ করতে "সম্পূর্ণ পরিশোধ" ব্যবহার করুন। ভুল হলে শোধের {UNDO_MINUTES} মিনিটের মধ্যে বাতিল করা যায়।</p>
                          </>
                        )}
                        <div className="space-y-2">
                          {Array.from({ length: loan.totalInstallments }).map((_, idx) => {
                            const dueDate = dueDateFor(loan.createdDate, idx + 1, meetingDay);
                            const notYet = toISODate(dueDate) > dhakaNow().date;
                            const isPaid = idx < loan.paidInstallments;
                            const viaPayoff = loan.payoffAfter != null && idx >= loan.payoffAfter;
                            const locked = loan.status === 'completed';
                            const undoOk = !!loan.lastPaidAt && Date.now() - new Date(loan.lastPaidAt).getTime() <= UNDO_MINUTES * 60000;
                            const canPay = !locked && idx === loan.paidInstallments && !notYet;
                            const canUndo = !locked && idx === loan.paidInstallments - 1 && undoOk;
                            const canToggle = canPay || canUndo;
                            const toggleTitle = locked ? 'লোন পরিশোধিত, লক করা'
                              : isPaid ? (canUndo ? 'ভুল হলে ' + UNDO_MINUTES + ' মিনিটের মধ্যে বাতিল করা যায়' : 'শোধ হয়ে গেছে, বদলানো যাবে না')
                              : idx !== loan.paidInstallments ? 'কিস্তি ক্রমানুসারে পরিশোধ করুন'
                              : notYet ? 'কিস্তির তারিখ এখনো আসেনি। আগাম শোধ করতে "সম্পূর্ণ পরিশোধ" ব্যবহার করুন' : 'চাপলে কিস্তি শোধ হবে';

                            return (
                              <div
                                key={idx}
                                className={`flex items-center justify-between p-3 rounded-lg border ${
                                  isPaid
                                    ? 'border-green-200 bg-green-50 hover:bg-green-100'
                                    : 'border-orange-200 bg-orange-50 hover:bg-orange-100'
                                } transition`}
                              >
                                {/* Left: Installment Details */}
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-bold text-gray-900">
                                    #{idx + 1} - {dueDate.toLocaleDateString('bn-BD')}
                                  </p>
                                  <p className="text-xs text-gray-600 mt-1">{viaPayoff ? 'সম্পূর্ণ পরিশোধের সাথে শোধ' : '৳' + money(installmentAmount(loan, idx))}</p>
                                </div>

                                {/* Right: Toggle Button */}
                                <button
                                  onClick={() => canToggle && changeInstallments(loan, isPaid ? -1 : 1)}
                                  disabled={!canToggle}
                                  title={toggleTitle}
                                  role="switch"
                                  aria-checked={isPaid}
                                  aria-label={'কিস্তি ' + (idx + 1) + ': ' + toggleTitle}
                                  className={`ml-2 relative inline-flex h-7 w-14 items-center rounded-full transition flex-shrink-0 ${
                                    isPaid ? 'bg-green-500' : 'bg-orange-400'
                                  } ${canToggle ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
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
                                    : 'bg-orange-200 text-orange-800'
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
                          <p>মোট সুদ: ৳{money((loan.totalAmount - loan.principal))}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              ) : (
              // Loan History View
              <div className="bg-white rounded-xl border-2 border-gray-200 p-4 md:p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-1">📊 লোন হিস্টোরি</h3>
                <p className="text-xs md:text-sm text-gray-600 mb-4">মোট {loans.length}টি লোন · {new Set(loans.map(l => l.memberId)).size} জন সদস্য (একই সদস্যের একাধিক লোন এক সারিতে দেখানো হয়)</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 border-b-2 border-gray-300">
                      <tr>
                        <th className="px-4 py-3 text-center font-bold text-gray-900 w-16">ক্রমিক</th>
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
                      }, {})).sort((a, b) => b[1].total - a[1].total).map(([member, data], idx) => (
                        <tr key={member} className="border-b border-gray-200 hover:bg-gray-50">
                          <td className="px-4 py-3 text-center text-gray-600">{(idx + 1).toLocaleString('bn-BD')}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">{member}</td>
                          <td className="px-4 py-3 text-center text-gray-700">{data.count}x</td>
                          <td className="px-4 py-3 text-right font-bold text-teal-700">৳{money(data.total)}</td>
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
            <div className="p-3 md:p-8 max-w-6xl mx-auto">
              <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-3 md:mb-6">📋 রিপোর্ট</h2>

              {/* Financial Summary - KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4 mb-4 md:mb-8">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border border-green-200 p-3 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">মোট সংগ্রহ</p>
                  <p className="text-base md:text-2xl font-bold text-green-700 break-words">৳{money(filteredTransactions.reduce((sum, t) => sum + t.amount, 0))}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">{filteredTransactions.length} লেনদেন</p>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border border-blue-200 p-3 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">সক্রিয় লোনের আসল</p>
                  <p className="text-base md:text-2xl font-bold text-blue-600">৳{money(loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.principal, 0))}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">{loans.filter(l => l.status === 'active').length} টি লোন</p>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl border border-purple-200 p-3 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">মোট সুদ আয়</p>
                  <p className="text-base md:text-2xl font-bold text-purple-600">৳{money(round2(loans.reduce((sum, l) => sum + loanInterestReceived(l), 0)))}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">সব লোন থেকে</p>
                </div>

                <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border border-orange-200 p-3 md:p-6">
                  <p className="text-xs md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">সদস্য সংখ্যা</p>
                  <p className="text-base md:text-2xl font-bold text-orange-700">{members.length}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">মোট সক্রিয় সদস্য</p>
                </div>
              </div>

              {/* Period Filter */}
              <div className="mb-4 md:mb-6 flex flex-wrap gap-2 md:gap-4 items-center">
                <label className="w-full sm:w-auto text-sm font-semibold text-gray-900">সময় নির্বাচন:</label>
                <select
                  value={selectedYear}
                  aria-label="সাল"
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="সব">সব সাল</option>
                  {reportYears.map(y => (
                    <option key={y} value={y}>{Number(y).toLocaleString('bn-BD', { useGrouping: false })}</option>
                  ))}
                </select>
                <select
                  value={selectedMonth}
                  aria-label="মাস"
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="সব">সব মাস</option>
                  {MONTH_NAMES.map((name, i) => (
                    <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>
                  ))}
                </select>
                <select
                  value={selectedTime}
                  aria-label="জমার সময়"
                  onChange={(e) => setSelectedTime(e.target.value)}
                  className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="সব">সব সময়</option>
                  <option value="early">রাত ৮টার মধ্যে জমা</option>
                  <option value="late">রাত ৮টার পরে জমা (দেরি)</option>
                </select>
              </div>

              {/* Member-wise Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {members.map((member) => {
                  const memberTransactions = filteredTransactions.filter(t => t.memberId === member.id);
                  const totalPaid = memberTransactions.reduce((sum, t) => sum + t.amount, 0);
                  const timeFiltered = selectedTime !== 'সব';
                  const expectedAmount = monthlyContribution * dueMonths.length;
                  // প্রতি মাসের বাকি আলাদা ধরা হয়; এক মাসের বেশি জমা অন্য মাসের ঘাটতি পূরণ করে না
                  const dueAmount = round2(dueMonths.reduce((sum, ym) => {
                    const paidThatMonth = contributions.filter(c => c.memberId === member.id && c.month === ym).reduce((a, c) => a + c.amount, 0);
                    return sum + Math.max(monthlyContribution - paidThatMonth, 0);
                  }, 0));

                  return (
                    <div key={member.id} className="bg-white rounded-xl border border-gray-200 p-3 md:p-6 hover:shadow-lg transition">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-lg font-bold text-gray-900 break-words [overflow-wrap:anywhere]">{member.name}</h3>
                          <p className="text-sm text-gray-600">{member.mobile}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          member.status === 'paid' ? 'bg-green-100 text-green-700' : member.status === 'notstarted' ? 'bg-gray-100 text-gray-600' : 'bg-orange-100 text-orange-700'
                        }`}>
                          {member.status === 'paid' ? '✓ জমা হয়েছে' : member.status === 'notstarted' ? 'শুরু হয়নি' : '✕ বাকি'}
                        </span>
                      </div>

                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">মোট পেমেন্ট:</span>
                          <span className="font-bold text-gray-900">৳{money(totalPaid)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">প্রত্যাশিত:</span>
                          <span className="font-bold text-gray-900">{timeFiltered ? '—' : '৳' + money(expectedAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">বাকি:</span>
                          <span className={`font-bold ${timeFiltered ? 'text-gray-500' : dueAmount <= 0 ? 'text-green-700' : 'text-orange-700'}`}>
                            {timeFiltered ? '—' : '৳' + money(dueAmount)}
                          </span>
                        </div>
                      </div>

                      {memberTransactions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <p className="text-xs font-semibold text-gray-900 mb-2">লেনদেন:</p>
                          <ul className="text-xs space-y-1">
                            {memberTransactions.map((trans) => (
                              <li key={trans.id} className="text-gray-600 flex justify-between">
                                <span>{trans.month} - ৳{money(trans.amount)} <span className="text-gray-600">({new Date(trans.date).toLocaleDateString('bn-BD')}, {timeLabel(trans.time)})</span></span>
                                <span className="text-green-700 font-semibold">✓</span>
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
                        <th className="px-4 py-3 text-center font-semibold text-gray-900 w-16">ক্রমিক</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">নাম</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">মাস</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">জমার তারিখ</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">জমার সময়</th>
                        <th className="px-4 py-3 text-right font-semibold text-gray-900">পরিমাণ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((trans, idx) => (
                        <tr key={trans.id} className="border-b border-gray-200 hover:bg-gray-50 transition">
                          <td className="px-4 py-3 text-center text-gray-600">{(idx + 1).toLocaleString('bn-BD')}</td>
                          <td className="px-4 py-3 font-medium text-gray-900 [overflow-wrap:anywhere] min-w-[8rem]">{trans.memberName}</td>
                          <td className="px-4 py-3 text-gray-600">{trans.month}</td>
                          <td className="px-4 py-3 text-gray-600 text-xs">{new Date(trans.date).toLocaleDateString('bn-BD')}</td>
                          <td className={`px-4 py-3 text-xs font-semibold ${trans.time && trans.time.slice(0, 5) > '20:00' ? 'text-orange-700' : 'text-gray-600'}`}>{timeLabel(trans.time)}{trans.time && trans.time.slice(0, 5) > '20:00' ? ' · দেরি' : ''}</td>
                          <td className="px-4 py-3 text-right font-bold text-gray-900">৳{money(trans.amount)}</td>
                        </tr>
                      ))}
                      {filteredTransactions.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-gray-600">এই বাছাইয়ে কোনো জমার তথ্য নেই</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="p-4 md:p-8 max-w-full md:max-w-6xl mx-auto">
              <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-3 md:mb-6">⚙️ সেটিংস</h2>
              <div role="tablist" aria-label="সেটিংস বিভাগ" className="flex gap-2 overflow-x-auto pb-2 mb-3 md:mb-4">
                {[['general', '🗓️ জমা ও মিটিং'], ['loan', '💳 লোন'], ['members', '👥 সদস্য'], ['export', '📥 ডাউনলোড'], ['reset', '🧹 নতুন শুরু']].map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={settingsTab === k}
                    onClick={() => setSettingsTab(k)}
                    className={'whitespace-nowrap h-9 px-3 rounded-lg text-sm font-semibold transition ' + (settingsTab === k ? 'bg-teal-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200')}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-8 shadow-sm">
                {settingsTab === 'general' && (<>
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    মাসিক জমার পরিমাণ
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">সব সদস্যের জন্য প্রতি মাসে জমা দিতে হবে এমন পরিমাণ নির্ধারণ করুন</p>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 md:gap-3">
                    <input
                      type="number" step="0.01"
                      value={tempContribution}
                      aria-label="মাসিক জমার পরিমাণ"
                      onChange={(e) => setTempContribution(e.target.value)}
                      className="h-9 px-3 text-sm font-semibold rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 w-28"
                    />
                    <span className="text-gray-700 font-medium">টাকা</span>
                    <button
                      onClick={() => {
                        const v = parseFloat(tempContribution);
                        if (!validAmount(v)) {
                          notify('মাসিক জমার পরিমাণ শূন্যের বেশি একটি সঠিক সংখ্যা হতে হবে');
                          return;
                        }
                        setMonthlyContribution(v);
                        saveSetting('monthly_contribution', v);
                        setSavedContribution(true);
                        setTimeout(() => setSavedContribution(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedContribution && (
                    <p className="text-sm text-green-700 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  <p className="text-sm text-blue-600 mt-4">মোট প্রত্যাশিত: ৳{money(monthlyContribution)} × {members.length} সদস্য = ৳{money((monthlyContribution * members.length))}</p>
                </div>

                {/* Monthly start month */}
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    মাসিক জমা শুরুর মাস
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">এই মাসের আগে কাউকে "বাকি" দেখানো হবে না। ফাঁকা রাখলে প্রতি মাসেই জমা ধরা হবে।</p>
                  <div className="flex flex-wrap items-center gap-2 md:gap-3">
                    <input
                      type="month"
                      value={tempMonthlyStart}
                      aria-label="মাসিক জমা শুরুর মাস"
                      onChange={(e) => setTempMonthlyStart(e.target.value)}
                      className="h-9 px-3 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      onClick={() => {
                        setMonthlyStart(tempMonthlyStart);
                        saveSetting('monthly_start_month', tempMonthlyStart);
                        setSavedStart(true);
                        setTimeout(() => setSavedStart(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 h-9 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedStart && (
                    <p className="text-sm text-green-700 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  {monthlyStart && (
                    <p className="text-sm text-blue-600 mt-3">মাসিক জমা শুরু: {monthYearLabel(monthlyStart)}</p>
                  )}
                </div>

                {/* Meeting day */}
                <div className="mb-6 md:mb-8">
                  <label className="block text-base md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
                    মিটিং ও কিস্তির তারিখ (প্রতি মাসের)
                  </label>
                  <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">প্রতি মাসের এই তারিখে মিটিং হয় এবং লোনের কিস্তি এই তারিখে ধরা হয় (১ থেকে ২৮)</p>
                  <div className="flex flex-wrap items-center gap-2 md:gap-3">
                    <input
                      type="number" min="1" max="28" step="1"
                      value={tempMeetingDay}
                      onChange={(e) => setTempMeetingDay(e.target.value)}
                      aria-label="মিটিংয়ের তারিখ"
                      className="h-9 px-3 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 w-24"
                    />
                    <span className="text-gray-700 font-medium">তারিখ</span>
                    <button
                      onClick={() => {
                        const v = parseInt(tempMeetingDay, 10);
                        if (!(v >= 1 && v <= 28)) {
                          notify('তারিখ ১ থেকে ২৮-এর মধ্যে একটি সংখ্যা হতে হবে');
                          return;
                        }
                        setMeetingDay(v);
                        setTempMeetingDay(v);
                        saveSetting('meeting_day', v);
                        setSavedMeeting(true);
                        setTimeout(() => setSavedMeeting(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 h-9 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedMeeting && (
                    <p className="text-sm text-green-700 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                </div>

                </>)}

                {settingsTab === 'loan' && (<>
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
                      aria-label="সুদের হারের তালিকা"
                      onChange={(e) => setTempLoanInterestRates(e.target.value)}
                      className="h-9 px-3 text-sm font-semibold rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 flex-1 w-full"
                    />
                    <button
                      onClick={() => {
                        const list = parseList(tempLoanInterestRates, { min: 0, max: 100 });
                        if (!list.length || list.length !== listTokenCount(tempLoanInterestRates)) {
                          notify('সুদের হার ০ থেকে ১০০-র মধ্যে সংখ্যা হতে হবে, কমা দিয়ে আলাদা করুন। যেমন: 5,7.5,10');
                          return;
                        }
                        const clean = [...new Set(list)].join(',');
                        setLoanInterestRates(clean);
                        setTempLoanInterestRates(clean);
                        saveSetting('loan_interest_rates', clean);
                        setSavedInterestRates(true);
                        setTimeout(() => setSavedInterestRates(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedInterestRates && (
                    <p className="text-sm text-green-700 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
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
                      aria-label="মেয়াদের তালিকা"
                      onChange={(e) => setTempLoanTerms(e.target.value)}
                      className="h-9 px-3 text-sm font-semibold rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 flex-1 w-full"
                    />
                    <button
                      onClick={() => {
                        const list = parseList(tempLoanTerms, { integer: true, min: 1, max: 120 });
                        if (!list.length || list.length !== listTokenCount(tempLoanTerms)) {
                          notify('মেয়াদ ১ থেকে ১২০ মাসের মধ্যে পূর্ণ সংখ্যা হতে হবে, কমা দিয়ে আলাদা করুন। যেমন: 3,6,12');
                          return;
                        }
                        const clean = [...new Set(list)].join(',');
                        setLoanTerms(clean);
                        setTempLoanTerms(clean);
                        saveSetting('loan_terms', clean);
                        setSavedTerms(true);
                        setTimeout(() => setSavedTerms(false), 2000);
                      }}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                  </div>
                  {savedTerms && (
                    <p className="text-sm text-green-700 mt-3 font-semibold">✓ সংরক্ষিত হয়েছে!</p>
                  )}
                  <p className="text-sm text-blue-600 mt-4">বর্তমান: {loanTerms}</p>
                </div>

                </>)}

                {settingsTab === 'members' && (
                <div>
                  <div className="flex items-center justify-between mb-4 md:mb-6">
                    <h3 className="text-lg md:text-xl font-bold text-gray-900">👥 সদস্য পরিচালনা</h3>
                    <span className={PILL}>মোট: {members.length} জন</span>
                  </div>
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-teal-50 border-b border-teal-100">
                          <tr>
                            <th className="px-4 py-3 text-center font-semibold text-teal-900 w-16">ক্রমিক</th>
                            <th className="px-4 py-3 text-left font-semibold text-teal-900">নাম</th>
                            <th className="px-4 py-3 text-left font-semibold text-teal-900">মোবাইল</th>
                            <th className="px-4 py-3 text-right font-semibold text-teal-900">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody>
                          {members.map((member, index) => (
                            editingId === member.id ? (
                            <tr key={member.id} className="border-b border-gray-200 bg-teal-50">
                              <td className="px-4 py-2 text-center font-semibold text-gray-700">{index + 1}</td>
                              <td className="px-4 py-2">
                                <input
                                  type="text"
                                  value={editData.name}
                                  onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                                  className="w-full h-9 px-3 rounded-lg border border-teal-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                />
                              </td>
                              <td className="px-4 py-2">
                                <input
                                  type="tel"
                                  value={editData.mobile}
                                  onChange={(e) => setEditData({ ...editData, mobile: e.target.value })}
                                  className="w-full h-9 px-3 rounded-lg border border-teal-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                />
                              </td>
                              <td className="px-4 py-2">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => saveEdit(member.id)}
                                    className="h-9 bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 rounded-lg font-medium text-sm hover:shadow-lg transition whitespace-nowrap"
                                  >
                                    ✓ সংরক্ষণ
                                  </button>
                                  <button
                                    onClick={() => setEditingId(null)}
                                    className="h-9 bg-gray-100 text-gray-700 px-4 rounded-lg font-medium text-sm hover:bg-gray-200 transition whitespace-nowrap"
                                  >
                                    ✕ বাতিল
                                  </button>
                                </div>
                              </td>
                            </tr>
                            ) : (
                            <tr key={member.id} className="border-b border-gray-200 hover:bg-gray-50">
                              <td className="px-4 py-2 text-center font-semibold text-gray-500">{index + 1}</td>
                              <td className="px-4 py-2 font-medium text-gray-900 [overflow-wrap:anywhere] min-w-[8rem]">{member.name}</td>
                              <td className="px-4 py-2 text-gray-600">{member.mobile}</td>
                              <td className="px-4 py-2">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => startEdit(member)}
                                    className="h-9 bg-teal-100 text-teal-700 px-4 rounded-lg font-medium text-sm hover:bg-teal-200 transition whitespace-nowrap"
                                  >
                                    ✏️ সম্পাদনা
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (await askConfirm(`${member.name} কে মুছে ফেলতে চান? তার সব জমা ও লোনের তথ্যও স্থায়ীভাবে মুছে যাবে।`)) {
                                        deleteMember(member.id);
                                      }
                                    }}
                                    className="h-9 bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-4 rounded-lg font-medium text-sm transition whitespace-nowrap"
                                  >
                                    🗑️ মুছুন
                                  </button>
                                </div>
                              </td>
                            </tr>
                            )
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                )}

                {settingsTab === 'export' && (
                <div>
                  <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-4 md:mb-6">📥 ডাউনলোড</h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                    <div className="bg-teal-50 rounded-xl border border-teal-100 p-5">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">👥</div>
                        <div>
                          <h4 className="font-bold text-gray-900">সদস্য তালিকা</h4>
                          <p className="text-xs text-gray-600">PDF ফরম্যাট</p>
                        </div>
                      </div>
                      <button
                        onClick={exportMembersPdf}
                        className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                      >
                        📄 PDF ডাউনলোড করুন
                      </button>
                    </div>
                    <div className="bg-teal-50 rounded-xl border border-teal-100 p-5">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">📊</div>
                        <div>
                          <h4 className="font-bold text-gray-900">আর্থিক রিপোর্ট</h4>
                          <p className="text-xs text-gray-600">মাসিক সংগ্রহ, খরচ ও পেমেন্ট অবস্থা</p>
                        </div>
                      </div>
                      <button
                        onClick={exportFinancialPdf}
                        className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                      >
                        📄 PDF ডাউনলোড করুন
                      </button>
                    </div>
                    <div className="bg-teal-50 rounded-xl border border-teal-100 p-5">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="text-2xl">💰</div>
                        <div>
                          <h4 className="font-bold text-gray-900">লোন রেকর্ড</h4>
                          <p className="text-xs text-gray-600">সব লোনের বিবরণ</p>
                        </div>
                      </div>
                      <button
                        onClick={exportLoansPdf}
                        className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition"
                      >
                        📄 PDF ডাউনলোড করুন
                      </button>
                    </div>
                  </div>
                </div>

                )}

                {settingsTab === 'reset' && (
                <div>
                  <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-2">🧹 নতুন করে শুরু করুন</h3>
                  <p className="text-sm text-gray-600 mb-4">ডেমো তথ্য থেকে মুক্ত হয়ে একদম ফ্রেশ সিস্টেম শুরু করতে চাইলে এখান থেকে সব মুছে ফেলুন। সদস্য, জমা, লোন ও খরচ ডেটাবেজ থেকেও মুছে যাবে। এটি আর ফেরত আনা যাবে না।</p>
                  <button
                    onClick={() => setShowResetConfirm(true)}
                    className="bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-4 py-2 rounded-lg font-medium text-sm transition"
                  >
                    🧹 সব তথ্য মুছে ফেলুন
                  </button>

                  <div className="mt-6 pt-6 border-t border-gray-200">
                    <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-2">🎬 ডেমো তথ্য আনুন</h3>
                    <p className="text-sm text-gray-600 mb-4">কোথায় কী দেখায় বোঝার জন্য নমুনা তথ্য (১০ জন সদস্য, গত ৩ মাসের জমা, ২টি লোন ও ২টি খরচ) যোগ করে। শুধু খালি সিস্টেমে আনা যায়, তাই আগে সব মুছে ফেলতে হবে।</p>
                    <button
                      onClick={importDemo}
                      disabled={!noData || importingDemo}
                      className="bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 py-2 rounded-lg font-medium text-sm hover:shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {importingDemo ? 'আনা হচ্ছে...' : '🎬 ডেমো তথ্য ইম্পোর্ট করুন'}
                    </button>
                    {!noData && <p className="text-xs text-gray-600 mt-2">বর্তমানে তথ্য আছে, তাই বাটন বন্ধ। আগে "সব তথ্য মুছে ফেলুন" করুন।</p>}
                  </div>
                </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'platform' && access && access.isSuper && (
            <div className="p-3 md:p-8 max-w-6xl mx-auto">
              <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-3 md:mb-6">🛡️ সুপার অ্যাডমিন</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 mb-4 md:mb-6">
                {[['মোট সমিতি', platform.length], ['চালু', platform.filter(x => x.status === 'active').length], ['বন্ধ', platform.filter(x => x.status !== 'active').length], ['মোট অ্যাডমিন', platform.reduce((a, x) => a + Number(x.admins), 0)]].map(([l, v]) => (
                  <div key={l} className="bg-white rounded-xl border border-gray-200 p-3 md:p-4">
                    <p className="text-xs text-gray-700">{l}</p>
                    <p className="text-xl md:text-2xl font-bold text-teal-700">{v}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-teal-200 p-3 md:p-6 mb-4 md:mb-6">
                <h3 className="text-base md:text-lg font-bold text-gray-900 mb-1">➕ নতুন সমিতি ও অ্যাডমিন অ্যাকাউন্ট</h3>
                <p className="text-xs md:text-sm text-gray-600 mb-3">সমিতির নাম, অ্যাডমিনের ইমেইল ও পাসওয়ার্ড দিন। তৈরি হলেই তারা এই ইমেইল-পাসওয়ার্ড দিয়ে লগইন করতে পারবে এবং শুধু নিজেদের সমিতির তথ্য দেখবে।</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3 mb-3">
                  <input type="text" maxLength={80} value={newSomiti.name} onChange={(e) => setNewSomiti({ ...newSomiti, name: e.target.value })} placeholder="সমিতির নাম" aria-label="নতুন সমিতির নাম" className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white" />
                  <input type="email" value={newSomiti.email} onChange={(e) => setNewSomiti({ ...newSomiti, email: e.target.value })} placeholder="অ্যাডমিনের ইমেইল" aria-label="অ্যাডমিনের ইমেইল" autoComplete="off" className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white" />
                  <PasswordField value={newSomiti.password} onChange={(v) => setNewSomiti({ ...newSomiti, password: v })} placeholder="পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" label="অ্যাডমিনের পাসওয়ার্ড" />
                </div>
                <button onClick={createSomiti} disabled={platformBusy} className="whitespace-nowrap bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 h-9 rounded-lg text-sm font-semibold hover:shadow-lg transition disabled:opacity-50">
                  {platformBusy ? 'তৈরি হচ্ছে...' : '✓ সমিতি ও অ্যাকাউন্ট তৈরি করুন'}
                </button>
              </div>

              <div className="space-y-3">
                {platform.map((row) => {
                  const own = row.somiti_id === access.somitiId;
                  const open = openSomitiId === row.somiti_id;
                  return (
                    <div key={row.somiti_id} className="bg-white rounded-xl border border-gray-200 p-3 md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base md:text-lg font-bold text-gray-900 break-words [overflow-wrap:anywhere]">{row.name} {own && <span className="text-xs font-semibold text-teal-700">(আপনার সমিতি)</span>}</h3>
                          <span className={'inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold ' + (row.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-800')}>{row.status === 'active' ? 'চালু' : 'সাময়িক বন্ধ'}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => { const o = open ? null : row.somiti_id; setOpenSomitiId(o); if (o) loadSomitiUsers(o); }} aria-expanded={open} className="whitespace-nowrap bg-gray-100 border border-gray-300 text-gray-800 px-3 h-9 rounded-lg text-sm font-medium">👤 অ্যাকাউন্ট <span className="inline-block text-xs ml-0.5 transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>▼</span></button>
                          {!own && (
                            <>
                              <button onClick={() => toggleSomiti(row)} className="whitespace-nowrap bg-gray-100 border border-gray-300 text-gray-800 px-3 h-9 rounded-lg text-sm font-medium">{row.status === 'active' ? '⏸ বন্ধ করুন' : '▶ চালু করুন'}</button>
                              <button onClick={() => removeSomiti(row)} className="whitespace-nowrap bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-3 h-9 rounded-lg text-sm font-medium">🗑 মুছুন</button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-xs md:text-sm">
                        <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-700">সদস্য</p><p className="font-bold text-gray-900">{row.members}</p></div>
                        <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-700">অ্যাডমিন</p><p className="font-bold text-gray-900">{row.admins}</p></div>
                        <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-700">সক্রিয় লোন</p><p className="font-bold text-gray-900">{row.active_loans}</p></div>
                        <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-700">মোট সংগ্রহ</p><p className="font-bold text-teal-700">৳{money(Number(row.total_collection))}</p></div>
                      </div>
                      {open && (
                        <div className="mt-3 border-t border-gray-200 pt-3">
                          <p className="text-sm font-semibold text-gray-900 mb-2">অ্যাকাউন্টসমূহ</p>
                          {(somitiUsers[row.somiti_id] || []).map((u) => (
                            <div key={u.user_id} className="flex flex-wrap items-center gap-2 mb-2">
                              <span className="text-sm text-gray-900 break-all min-w-0 flex-1">{u.email}</span>
                              {u.user_id !== session?.user?.id && (
                                <>
                                  <PasswordField value={pwInputs[u.user_id] || ''} onChange={(v) => setPwInputs({ ...pwInputs, [u.user_id]: v })} placeholder="নতুন পাসওয়ার্ড" label={u.email + ' এর নতুন পাসওয়ার্ড'} width="w-44" />
                                  <button onClick={() => resetUserPassword(u)} className="whitespace-nowrap bg-gray-100 border border-gray-300 text-gray-800 px-3 h-9 rounded-lg text-sm font-medium">🔑 পাসওয়ার্ড বদলান</button>
                                  <button onClick={() => removeSomitiUser(u, row.somiti_id)} className="whitespace-nowrap bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-3 h-9 rounded-lg text-sm font-medium">✕ সরান</button>
                                </>
                              )}
                            </div>
                          ))}
                          {(
                            <div className="flex flex-wrap items-center gap-2 mt-3">
                              <input type="email" value={addAdminForm.email} onChange={(e) => setAddAdminForm({ ...addAdminForm, email: e.target.value })} placeholder={own ? 'ম্যানেজারের ইমেইল' : 'আরেকজন অ্যাডমিনের ইমেইল'} aria-label="নতুন অ্যাডমিনের ইমেইল" autoComplete="off" className="h-9 px-3 text-sm border border-gray-300 rounded-lg flex-1 min-w-[10rem] bg-white" />
                              <PasswordField value={addAdminForm.password} onChange={(v) => setAddAdminForm({ ...addAdminForm, password: v })} placeholder="পাসওয়ার্ড" label="নতুন অ্যাডমিনের পাসওয়ার্ড" width="w-44" />
                              <button onClick={() => addSomitiAdmin(row.somiti_id)} className="whitespace-nowrap bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-3 h-9 rounded-lg text-sm font-semibold">➕ অ্যাডমিন যোগ</button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="p-3 md:p-8 max-w-6xl mx-auto">
              <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-3 md:mb-6">📉 খরচ ব্যবস্থাপনা</h2>

              {/* Add Expense Button */}
              <button
                onClick={() => { setShowExpenseForm(!showExpenseForm); setEditingExpenseId(null); }}
                className="mb-4 md:mb-6 bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-3 h-9 rounded-lg font-medium text-sm hover:shadow-lg transition"
              >
                ➕ নতুন খরচ যোগ করুন
              </button>

              {/* Add Expense Form */}
              {showExpenseForm && (
                <div className="bg-white rounded-xl border border-teal-200 p-3 md:p-6 mb-4 md:mb-8">
                  <h3 className="text-base md:text-lg font-bold text-gray-900 mb-3 md:mb-4">{editingExpenseId ? 'খরচ সংশোধন' : 'নতুন খরচ রেকর্ড'}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4 mb-3 md:mb-4">
                    <input
                      type="text"
                      placeholder="খরচের বর্ণনা" aria-label="খরচের বর্ণনা" maxLength={100}
                      value={expenseForm.description}
                      onChange={(e) => setExpenseForm({...expenseForm, description: e.target.value})}
                      className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    />
                    <input
                      type="number" step="0.01"
                      placeholder="পরিমাণ (টাকা)" aria-label="খরচের পরিমাণ"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})}
                      className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    />
                    <select
                      value={expenseForm.category}
                      aria-label="খরচের ধরন"
                      onChange={(e) => setExpenseForm({...expenseForm, category: e.target.value})}
                      className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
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
                      aria-label="খরচের তারিখ"
                      onChange={(e) => setExpenseForm({...expenseForm, date: e.target.value})}
                      className="h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={addExpense}
                      className="whitespace-nowrap bg-gradient-to-r from-teal-700 to-cyan-700 text-white px-4 h-9 rounded-lg text-sm font-semibold hover:shadow-lg transition"
                    >
                      ✓ সংরক্ষণ করুন
                    </button>
                    <button
                      onClick={() => { setShowExpenseForm(false); setEditingExpenseId(null); setExpenseForm({ description: '', amount: '', category: 'অন্যান্য', date: dhakaNow().date }); }}
                      className="whitespace-nowrap bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 px-4 h-9 rounded-lg text-sm font-medium transition"
                    >
                      ✕ ফিরে যান
                    </button>
                  </div>
                </div>
              )}

              {/* Expense Summary - KPI Cards */}
              <div className="grid grid-cols-3 gap-2 md:gap-6 mb-4 md:mb-8">
                <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl border border-teal-200 p-2.5 md:p-6">
                  <p className="text-[11px] md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">মোট খরচ</p>
                  <p className="text-sm md:text-2xl font-bold text-teal-700">৳{money(expenses.reduce((s,e)=>s+e.amount,0))}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">{expenses.length} টি রেকর্ড</p>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-2.5 md:p-6">
                  <p className="text-[11px] md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">এই মাসের খরচ</p>
                  <p className="text-sm md:text-2xl font-bold text-blue-600">৳{money(expenses.filter(e=>e.date.startsWith(currentMonth)).reduce((s,e)=>s+e.amount,0))}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">চলমান মাস</p>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl border border-purple-200 p-2.5 md:p-6">
                  <p className="text-[11px] md:text-sm text-gray-600 font-semibold mb-1 md:mb-2">গড় খরচ</p>
                  <p className="text-sm md:text-2xl font-bold text-purple-600">৳{expenses.length > 0 ? money(expenses.reduce((s,e)=>s+e.amount,0)/expenses.length) : 0}</p>
                  <p className="text-[10px] md:text-xs text-gray-500 mt-1 md:mt-2">প্রতি রেকর্ড</p>
                </div>
              </div>

              {/* Expenses List */}
              <div className="flex gap-2 mb-3">
                {[['active', '📋 সক্রিয় (' + expenses.length + ')'], ['cancelled', '🚫 বাতিল (' + cancelledExpenses.length + ')']].map(([k, label]) => (
                  <button key={k} role="tab" aria-selected={expenseView === k} onClick={() => setExpenseView(k)}
                    className={'whitespace-nowrap h-9 px-3 rounded-lg text-sm font-semibold transition ' + (expenseView === k ? 'bg-teal-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200')}>
                    {label}
                  </button>
                ))}
              </div>
              {expenseView === 'cancelled' ? (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="px-4 md:px-6 py-3 bg-gray-50 border-b border-gray-200">
                  <h3 className="text-base md:text-lg font-bold text-gray-900">🚫 বাতিল খরচ</h3>
                  <p className="text-xs text-gray-600">এই খরচগুলো হিসাবে (মোট খরচ ও ব্যালেন্সে) ধরা হয় না। কারণসহ রেকর্ড হিসেবে থাকে।</p>
                </div>
                <div className="divide-y divide-gray-200">
                  {cancelledExpenses.length === 0 && <p className="px-4 py-6 text-center text-sm text-gray-600">কোনো বাতিল খরচ নেই</p>}
                  {cancelledExpenses.map((e) => (
                    <div key={e.id} className="px-4 md:px-6 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 break-words [overflow-wrap:anywhere] line-through decoration-gray-500">{e.description}</p>
                          <p className="text-xs text-gray-600">{e.category} · খরচের তারিখ {new Date(e.date).toLocaleDateString('bn-BD')}</p>
                        </div>
                        <p className="font-bold text-gray-600 line-through whitespace-nowrap">৳{money(e.amount)}</p>
                      </div>
                      <p className="mt-2 text-xs md:text-sm text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 break-words [overflow-wrap:anywhere]">
                        <span className="font-semibold">বাতিলের কারণ:</span> {e.cancelReason}
                        <span className="block text-gray-600 mt-1">বাতিলের সময়: {new Date(e.cancelledAt).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              ) : (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="px-6 py-4 bg-gradient-to-r from-teal-50 to-cyan-50 border-b border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900">📋 খরচের রেকর্ড</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs md:text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        <th className="px-2 md:px-6 py-2 md:py-3 text-center font-semibold text-gray-900 w-10 md:w-16">ক্রম</th>
                        <th className="px-2 md:px-6 py-2 md:py-3 text-left font-semibold text-gray-900">বর্ণনা</th>
                        <th className="hidden md:table-cell px-2 md:px-6 py-2 md:py-3 text-left font-semibold text-gray-900">বিভাগ</th>
                        <th className="px-2 md:px-6 py-2 md:py-3 text-left font-semibold text-gray-900">তারিখ</th>
                        <th className="px-2 md:px-6 py-2 md:py-3 text-right font-semibold text-gray-900">পরিমাণ</th>
                        <th className="px-2 md:px-6 py-2 md:py-3 text-center font-semibold text-gray-900"><span className="hidden md:inline">অ্যাকশন</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((expense, idx) => (
                        <React.Fragment key={expense.id}>
                        <tr className="border-b border-gray-200 hover:bg-gray-50 transition">
                          <td className="px-2 md:px-6 py-2 md:py-3 text-center text-gray-600">{(idx + 1).toLocaleString('bn-BD')}</td>
                          <td className="px-2 md:px-6 py-2 md:py-3 font-medium text-gray-900">{expense.description}<span className="md:hidden block text-[10px] font-normal text-gray-500">{expense.category}</span></td>
                          <td className="hidden md:table-cell px-2 md:px-6 py-2 md:py-3 text-gray-600"><span className="bg-gray-200 px-3 py-1 rounded-full text-xs font-semibold">{expense.category}</span></td>
                          <td className="px-2 md:px-6 py-2 md:py-3 text-gray-600 text-[11px] md:text-xs whitespace-nowrap">{new Date(expense.date).toLocaleDateString('bn-BD')}</td>
                          <td className="px-2 md:px-6 py-2 md:py-3 text-right font-bold text-gray-900">৳{money(expense.amount)}</td>
                          <td className="px-2 md:px-6 py-2 md:py-3 text-center whitespace-nowrap">
                            <button
                              onClick={() => startEditExpense(expense)}
                              aria-label="সংশোধন" title="সংশোধন" className="text-teal-700 hover:text-teal-800 font-semibold transition px-1.5"
                            >
                              ✏️<span className="hidden md:inline"> সংশোধন</span>
                            </button>
                            {canDeleteExpense(expense) ? (
                              <button
                                onClick={() => deleteExpense(expense.id)}
                                aria-label="মুছুন" title={'যোগ করার ' + DELETE_MINUTES + ' মিনিটের মধ্যে মোছা যায়'} className="text-red-700 hover:bg-red-50 rounded font-semibold transition px-1.5"
                              >
                                🗑<span className="hidden md:inline"> মুছুন</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => { setCancelingId(cancelingId === expense.id ? null : expense.id); setCancelReason(''); }}
                                aria-label="বাতিল" title="কারণ লিখে বাতিল করুন" className="text-gray-700 hover:text-gray-900 font-semibold transition px-1.5"
                              >
                                🚫<span className="hidden md:inline"> বাতিল</span>
                              </button>
                            )}
                          </td>
                        </tr>
                        {cancelingId === expense.id && (
                          <tr className="bg-gray-50 border-b border-gray-200">
                            <td colSpan={6} className="px-3 md:px-6 py-3">
                              <p className="text-xs md:text-sm font-semibold text-gray-900 mb-2">বাতিলের যৌক্তিক কারণ লিখুন (সবাই দেখতে পাবে)</p>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text" maxLength={200} value={cancelReason}
                                  onChange={(e) => setCancelReason(e.target.value)}
                                  aria-label="বাতিলের কারণ" placeholder="যেমন: ভুল পরিমাণ লেখা হয়েছিল, সঠিক খরচ আলাদা যোগ করা হয়েছে"
                                  className="flex-1 h-9 px-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                                />
                                <button
                                  onClick={() => cancelExpense(expense.id)}
                                  disabled={cancelReason.trim().length < 5}
                                  className="whitespace-nowrap bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-4 h-9 rounded-lg text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  ✓ বাতিল নিশ্চিত করুন
                                </button>
                                <button
                                  onClick={() => { setCancelingId(null); setCancelReason(''); }}
                                  className="whitespace-nowrap bg-gray-100 border border-gray-300 text-gray-700 px-4 h-9 rounded-lg text-sm font-medium"
                                >
                                  ✕ থাক
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              )}
            </div>
          )}

          {showResetConfirm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div role="dialog" aria-modal="true" aria-labelledby="reset-title" tabIndex={-1} className="relative bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-md max-h-[90vh] overflow-y-auto outline-none">
                <button type="button" onClick={() => { setShowResetConfirm(false); setResetText(''); }} aria-label="বন্ধ করুন" title="বন্ধ করুন" className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition text-lg leading-none">✕</button>
                <div className="text-center mb-5">
                  <div className="text-5xl mb-3">🧹</div>
                  <h2 id="reset-title" className="text-xl font-bold text-gray-900 mb-2">সব তথ্য মুছে ফেলবেন?</h2>
                  <p className="text-sm text-gray-600">সব সদস্য, জমা, লোন ও খরচ স্থায়ীভাবে মুছে যাবে। নিশ্চিত করতে নিচে <span className="font-semibold text-gray-900">মুছে ফেলুন</span> লিখুন।</p>
                </div>
                <input
                  type="text"
                  value={resetText}
                  onChange={(e) => setResetText(e.target.value)}
                  placeholder="মুছে ফেলুন" aria-label="নিশ্চিত করতে মুছে ফেলুন লিখুন"
                  className="w-full h-10 px-3 mb-4 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                />
                <div className="flex flex-col gap-3">
                  <button
                    onClick={resetEverything}
                    disabled={resetText.trim() !== 'মুছে ফেলুন' || resetting}
                    className="w-full bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-4 py-2 rounded-lg font-medium transition text-sm disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {resetting ? 'মুছে ফেলা হচ্ছে...' : '✓ সব মুছে ফেলুন'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Logout Confirmation Modal */}
          {toast && (
            <div role="status" aria-live="polite" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-teal-700 text-white text-sm px-4 py-2 rounded-lg shadow-lg">{toast}</div>
          )}
          {showLogoutConfirm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div role="dialog" aria-modal="true" aria-labelledby="logout-title" tabIndex={-1} className="relative bg-white rounded-2xl border-2 border-teal-200 p-6 md:p-8 w-full max-w-sm mx-4 shadow-2xl outline-none">
                <button type="button" onClick={() => setShowLogoutConfirm(false)} aria-label="বন্ধ করুন" title="বন্ধ করুন" className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition text-lg leading-none">✕</button>
                <div className="text-center mb-8">
                  <div className="text-6xl mb-4">🚪</div>
                  <h2 id="logout-title" className="text-2xl font-bold bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent mb-2">লগআউট করবেন?</h2>
                  <p className="text-gray-600 text-sm md:text-base">আপনি কি নিশ্চিত যে লগআউট করতে চান?</p>
                </div>
                <div className="flex flex-col gap-3 w-full">
                  <button
                    onClick={() => {
                      setShowLogoutConfirm(false);
                      handleLogout();
                    }}
                    className="w-full bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 px-4 py-2 rounded-lg font-medium transition text-sm"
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

// ===== অ্যাপের নিজস্ব ডায়ালগ (ব্রাউজারের alert/confirm/prompt-এর বদলে) =====
// window-এ রাখা হয়েছে, যাতে কোড হট-রিলোড হলেও ডায়ালগ হোস্ট হারিয়ে না যায়
const getDialogPush = () => window.__somitiDialogPush || null;
function askDialog(opts) {
  return new Promise((resolve) => {
    const dialogPush = getDialogPush();
    if (!dialogPush) {
      if (opts.type === 'confirm') resolve(window.confirm(opts.message));
      else if (opts.type === 'prompt') resolve(window.prompt(opts.message));
      else { window.alert(opts.message); resolve(true); }
      return;
    }
    dialogPush({ ...opts, resolve });
  });
}
const notify = (message) => askDialog({ type: 'alert', message: String(message) });
const askConfirm = (message) => askDialog({ type: 'confirm', message: String(message) });
const askPrompt = (message) => askDialog({ type: 'prompt', message: String(message) });

function DialogHost() {
  const [queue, setQueue] = useState([]);
  const [text, setText] = useState('');
  const okRef = useRef(null);
  const inputRef = useRef(null);
  const prevFocus = useRef(null);
  useEffect(() => {
    const push = (d) => setQueue(q => [...q, d]);
    window.__somitiDialogPush = push;
    return () => { if (window.__somitiDialogPush === push) window.__somitiDialogPush = null; };
  }, []);
  const cur = queue[0];
  useEffect(() => {
    if (!cur) return;
    prevFocus.current = document.activeElement;
    setText('');
    const t = setTimeout(() => { (inputRef.current || okRef.current)?.focus(); }, 0);
    return () => clearTimeout(t);
  }, [cur]);
  if (!cur) return null;
  const finish = (value) => {
    const prev = prevFocus.current;
    setQueue(q => q.slice(1));
    cur.resolve(value);
    if (prev && prev.focus) setTimeout(() => { try { prev.focus(); } catch (e) { /* ignore */ } }, 0);
  };
  const cancelValue = cur.type === 'prompt' ? null : false;
  const okValue = cur.type === 'prompt' ? text : true;
  const lines = cur.message.split('\n');
  const title = cur.type === 'alert' ? 'জানানো হচ্ছে' : cur.type === 'prompt' ? 'নিশ্চিত করুন' : 'আপনি কি নিশ্চিত?';
  const icon = cur.type === 'alert' ? 'ℹ️' : cur.type === 'prompt' ? '✍️' : '❓';
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100] p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(cancelValue); }
        else if (e.key === 'Enter' && cur.type !== 'prompt') { e.preventDefault(); finish(okValue); }
      }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="app-dialog-title" aria-describedby="app-dialog-msg"
        className="relative bg-white rounded-2xl border-2 border-teal-200 p-6 w-full max-w-sm shadow-2xl">
        {cur.type !== 'alert' && <button type="button" onClick={() => finish(cancelValue)} aria-label="বন্ধ করুন" title="বন্ধ করুন" className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition text-lg leading-none">✕</button>}
        <div className="text-center mb-5">
          <div className="text-5xl mb-3">{icon}</div>
          <h2 id="app-dialog-title" className="text-xl font-bold bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent mb-2">{title}</h2>
          <div id="app-dialog-msg" className="text-gray-700 text-sm break-words">
            {lines.map((l, i) => <p key={i} className={i ? 'mt-1' : ''}>{l}</p>)}
          </div>
          {cur.type === 'prompt' && (
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish(text); } }}
              className="mt-3 w-full h-9 px-3 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500" aria-label="লিখুন" />
          )}
        </div>
        <div className="flex flex-col gap-2 w-full">
          <button ref={okRef} onClick={() => finish(okValue)}
            className="w-full bg-gradient-to-r from-teal-700 to-cyan-700 hover:shadow-lg text-white h-9 px-4 rounded-lg font-medium transition text-sm">
            {cur.type === 'alert' ? 'ঠিক আছে' : '✓ নিশ্চিত করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AppWithDialogs() {
  return (<><App /><DialogHost /></>);
}

export default AppWithDialogs;
