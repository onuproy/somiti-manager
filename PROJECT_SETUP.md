# Somiti Manager - সমিতি ব্যবস্থাপনা সিস্টেম

## ✅ সম্পূর্ণ সেটআপ তালিকা

### ইতিমধ্যে করা হয়েছে:
- ✅ React প্রজেক্ট তৈরি (create-react-app)
- ✅ Tailwind CSS সেটআপ
- ✅ Firebase কনফিগারেশন ফাইল
- ✅ প্রজেক্ট ফোল্ডার স্ট্রাকচার
- ✅ Git ইনিশিয়ালাইজেশন
- ✅ প্যাকেজ ইনস্টলেশন:
  - React Router DOM
  - Firebase
  - Recharts (চার্টের জন্য)
  - Axios (API কল)

### পরবর্তী ধাপ:

#### 1️⃣ Firebase সেটআপ
```bash
# .env.local ফাইল তৈরি করুন (.env.example থেকে কপি করে)
# Firebase console থেকে আপনার credentials পূরণ করুন
```

#### 2️⃣ কম্পোনেন্ট তৈরি
- Dashboard.jsx (মূল ড্যাশবোর্ড)
- MemberList.jsx (সদস্য তালিকা)
- LoanManager.jsx (লোন ম্যানেজার)
- ExpenseTracker.jsx (খরচ ট্র্যাকিং)
- Reports.jsx (রিপোর্ট)

#### 3️⃣ সার্ভিস তৈরি
- memberService.js
- loanService.js
- expenseService.js
- balanceService.js (ব্যালেন্স ক্যালকুলেশন)

#### 4️⃣ প্রজেক্ট চালানো
```bash
npm start
# http://localhost:3000 এ খুলবে
```

#### 5️⃣ Vercel এ ডিপ্লয়
```bash
npm run build
# GitHub এ push করুন
# Vercel এ import করুন
```

---

## 📋 সমিতি ফিচার স্পেসিফিকেশন

### 1. সদস্য ব্যবস্থাপনা
- সদস্য যোগ/বাদ করা
- সদস্যের মোট অবদান ট্র্যাক করা
- সদস্যের ভাগ % গণনা করা

### 2. অবদান ট্র্যাকিং
- মাসিক 1,000 টাকা অবদান
- স্বয়ংক্রিয় ট্র্যাকিং
- মিস করা অবদান নোটিফিকেশন

### 3. লোন ব্যবস্থাপনা
**ফ্লেক্সিবল রিপেমেন্ট:**
- কাস্টম সুদের হার (8-12%)
- কাস্টম মেয়াদ (6/8/12 মাস)
- কাস্টম কিস্তি সংখ্যা
- Early Repayment সুবিধা
- যেকোনো সময় সম্পূর্ণ পরিশোধের অপশন

### 4. খরচ ট্র্যাকিং
- প্রতিটি খরচ বিস্তারিত বর্ণনা
- মূল অ্যাকাউন্ট থেকে টাকা কাটা
- সম্পূর্ণ খরচ ইতিহাস

### 5. মাসিক বিতরণ
- সব টাকা ইকট্ঠা (অবদান + সুদ)
- খরচ বাদ করা
- বাকি টাকা সদস্যদের মধ্যে ভাগ করা
- জনপ্রতি কত টাকা পাবে - স্বয়ংক্রিয় গণনা

### 6. ড্যাশবোর্ড মেট্রিক্স
- 📊 মোট সংগ্রহ
- 📊 মোট খরচ
- 📊 বকেয়া লোন
- 📊 উপলব্ধ ব্যালেন্স
- 📊 মাসিক লাভ
- 📊 সদস্য সংখ্যা
- 📊 সক্রিয় লোন সংখ্যা

### 7. রিপোর্ট
- সদস্য-wise বিস্তারিত
- মাসিক বিতরণ রিপোর্ট
- লোন স্ট্যাটাস রিপোর্ট
- খরচ ব্রেকডাউন
- লেনদেন ইতিহাস

---

## 🗂️ প্রজেক্ট ফোল্ডার স্ট্রাকচার

```
somiti-manager/
├── public/
├── src/
│  ├── components/          # React কম্পোনেন্ট
│  │  ├── Dashboard.jsx
│  │  ├── MemberList.jsx
│  │  ├── LoanManager.jsx
│  │  ├── ExpenseTracker.jsx
│  │  ├── Reports.jsx
│  │  └── AdminPanel.jsx
│  ├── services/            # Firebase এবং API সার্ভিস
│  │  ├── firebase.js
│  │  ├── memberService.js
│  │  ├── loanService.js
│  │  ├── expenseService.js
│  │  └── balanceService.js
│  ├── hooks/               # কাস্টম React hooks
│  │  ├── useMembers.js
│  │  ├── useLoans.js
│  │  ├── useExpenses.js
│  │  └── useBalance.js
│  ├── pages/               # পেজ কম্পোনেন্ট
│  │  ├── Home.jsx
│  │  ├── Members.jsx
│  │  ├── Loans.jsx
│  │  ├── Expenses.jsx
│  │  └── Reports.jsx
│  ├── utils/               # ইউটিলিটি ফাংশন
│  │  ├── calculators.js    # কিস্তি, লাভ গণনা
│  │  └── formatters.js     # তারিখ, সংখ্যা ফরম্যাট
│  ├── App.jsx
│  ├── index.jsx
│  └── index.css
├── .env.example
├── .env.local              # (তৈরি করতে হবে)
├── package.json
├── tailwind.config.js
├── postcss.config.js
└── vercel.json             # (তৈরি করতে হবে)
```

---

## 🚀 শুরু করার ধাপ

### 1. লোকাল ডেভেলপমেন্ট
```bash
cd D:\Cloud\Projects\somiti-manager
npm start
```

### 2. Firebase সেটআপ করুন
- [Firebase Console](https://console.firebase.google.com) এ লগইন করুন
- নতুন প্রজেক্ট তৈরি করুন (নাম: somiti-manager)
- Firestore Database চালু করুন
- Authentication চালু করুন
- API keys কপি করুন
- `.env.local` ফাইলে পেস্ট করুন

### 3. GitHub এ রেপো তৈরি করুন
```bash
git add .
git commit -m "Initial commit: Setup React + Tailwind + Firebase"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/somiti-manager.git
git push -u origin main
```

### 4. Vercel এ ডিপ্লয় করুন
- [Vercel.com](https://vercel.com) এ লগইন করুন
- GitHub রেপো import করুন
- Environment variables সেট করুন
- Deploy বাটন ক্লিক করুন

---

## 📱 টেস্টিং চেকলিস্ট

- [ ] ড্যাশবোর্ড সব ডিভাইসে দেখা যাচ্ছে (desktop, tablet, mobile)
- [ ] সদস্য যোগ/বাদ কাজ করছে
- [ ] লোন তৈরি করা যাচ্ছে
- [ ] কিস্তি গণনা সঠিক
- [ ] খরচ ট্র্যাকিং কাজ করছে
- [ ] ব্যালেন্স সঠিক দেখা যাচ্ছে
- [ ] মাসিক বিতরণ গণনা সঠিক
- [ ] Real-time আপডেট হচ্ছে সব ডিভাইসে

---

## ⚠️ গুরুত্বপূর্ণ

1. **Never commit `.env.local`** - `.gitignore` এ ইতিমধ্যে আছে
2. **Firebase credentials রক্ষা করুন** - সবাইকে শেয়ার করবেন না
3. **Regular backup নিন** - Firestore ডাটা গুরুত্বপূর্ণ

---

**তৈরি:** 2026-12-19
**স্ট্যাটাস:** সেটআপ সম্পূর্ণ, কম্পোনেন্ট ডেভেলপমেন্ট শুরু হতে প্রস্তুত
