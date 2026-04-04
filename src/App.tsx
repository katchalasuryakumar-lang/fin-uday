import React, { useState, useEffect, Suspense } from 'react';
import { auth, db, logOut, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  doc, 
  setDoc, 
  getDoc,
  orderBy,
  limit
} from 'firebase/firestore';
import { Auth } from './components/Auth';
import { TransactionForm } from './components/TransactionForm';
import { Transaction, AIAnalysis, UserProfile, SavingsGoal, BillReminder } from './types';
import { 
  LayoutDashboard, 
  ReceiptText, 
  Target, 
  Bell, 
  LogOut, 
  User as UserIcon,
  Plus,
  CheckCircle2,
  Circle,
  Loader2,
  Menu,
  X,
  AlertCircle
} from 'lucide-react';
import { cn } from './lib/utils';

// Lazy load heavy components
const Dashboard = React.lazy(() => import('./components/Dashboard').then(module => ({ default: module.Dashboard })));

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
          <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl border border-red-100 text-center space-y-6">
            <div className="p-4 bg-red-50 text-red-600 rounded-full w-fit mx-auto flex items-center justify-center">
              <AlertCircle size={40} />
            </div>
            <h2 className="text-2xl font-black text-gray-900">Something went wrong</h2>
            <p className="text-gray-500 text-sm">
              The application encountered an unexpected error. Please try refreshing the page.
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-all"
            >
              Refresh Page
            </button>
            <div className="text-left text-xs bg-gray-50 p-4 rounded-lg overflow-auto max-h-40 text-red-500 font-mono">
              {this.state.error?.message || String(this.state.error)}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'transactions' | 'goals' | 'reminders'>('dashboard');
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [reminders, setReminders] = useState<BillReminder[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    // Fetch User Profile with retry for race conditions
    const fetchProfile = async (retries = 3) => {
      if (!user.uid) return;
      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUserProfile(userSnap.data() as UserProfile);
        } else if (user.email) {
          const newProfile: UserProfile = {
            uid: user.uid,
            name: user.displayName || 'User',
            email: user.email,
          };
          await setDoc(userRef, newProfile);
          setUserProfile(newProfile);
        }
      } catch (error: any) {
        if (retries > 0 && error?.code === 'permission-denied') {
          console.warn(`Permission denied, retrying profile fetch... (${retries} left)`);
          setTimeout(() => fetchProfile(retries - 1), 1000);
        } else {
          console.error('Profile fetch error:', error);
          // Only throw if we're out of retries
          if (retries === 0) {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
          }
        }
      }
    };
    fetchProfile();

    // Listen for Transactions
    const qTransactions = query(
      collection(db, 'transactions'),
      where('uid', '==', user.uid)
    );
    const unsubTransactions = onSnapshot(qTransactions, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      // Sort client-side to avoid index requirement
      data.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setTransactions(data.slice(0, 100)); // Keep only last 100
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'transactions'));

    // Listen for Goals
    const qGoals = query(collection(db, 'savingsGoals'), where('uid', '==', user.uid));
    const unsubGoals = onSnapshot(qGoals, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SavingsGoal));
      // Sort client-side
      data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setGoals(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'savingsGoals'));

    // Listen for Reminders
    const qReminders = query(collection(db, 'billReminders'), where('uid', '==', user.uid));
    const unsubReminders = onSnapshot(qReminders, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BillReminder));
      // Sort client-side
      data.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
      setReminders(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'billReminders'));

    return () => {
      unsubTransactions();
      unsubGoals();
      unsubReminders();
    };
  }, [user]);

  const handleAddTransaction = async (transaction: Omit<Transaction, 'id'>) => {
    try {
      await addDoc(collection(db, 'transactions'), transaction);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'transactions');
    }
  };

  const handleAddGoal = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const formData = new FormData(e.currentTarget);
    const goal: Omit<SavingsGoal, 'id'> = {
      uid: user.uid,
      name: formData.get('name') as string,
      targetAmount: parseFloat(formData.get('targetAmount') as string),
      currentAmount: 0,
      deadline: new Date(formData.get('deadline') as string).toISOString(),
    };
    try {
      await addDoc(collection(db, 'savingsGoals'), goal);
      (e.target as HTMLFormElement).reset();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'savingsGoals');
    }
  };

  const handleAddReminder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const formData = new FormData(e.currentTarget);
    const reminder: Omit<BillReminder, 'id'> = {
      uid: user.uid,
      name: formData.get('name') as string,
      amount: parseFloat(formData.get('amount') as string),
      dueDate: new Date(formData.get('dueDate') as string).toISOString(),
      isPaid: false,
    };
    try {
      await addDoc(collection(db, 'billReminders'), reminder);
      (e.target as HTMLFormElement).reset();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'billReminders');
    }
  };

  const toggleReminderPaid = async (reminder: BillReminder) => {
    if (!reminder.id) return;
    try {
      await setDoc(doc(db, 'billReminders', reminder.id), { ...reminder, isPaid: !reminder.isPaid });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `billReminders/${reminder.id}`);
    }
  };

  const handleAnalyze = async () => {
    if (transactions.length === 0) return;
    setIsAnalyzing(true);
    try {
      // Lazy load the AI analysis function
      const { analyzeFinancialBehavior } = await import('./services/geminiService');
      const result = await analyzeFinancialBehavior(transactions, userProfile);
      setAnalysis(result);
      if (user) {
        await setDoc(doc(db, 'users', user.uid), {
          ...userProfile,
          financialHealthScore: result.healthScore,
          behaviorType: result.behaviorType,
          lastAnalysisDate: new Date().toISOString(),
        }, { merge: true });
      }
    } catch (error) {
      console.error('Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateBudget = async (budget: number) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid), { monthlyBudget: budget }, { merge: true });
      setUserProfile(prev => prev ? { ...prev, monthlyBudget: budget } : null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: ReceiptText },
    { id: 'goals', label: 'Savings Goals', icon: Target },
    { id: 'reminders', label: 'Bill Reminders', icon: Bell },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-600 text-white rounded-lg">
            <LayoutDashboard size={20} />
          </div>
          <h1 className="text-xl font-black text-gray-900 tracking-tight">FinAI</h1>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-gray-500 hover:bg-gray-50 rounded-lg transition-colors"
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-0 z-20 bg-white md:relative md:translate-x-0 transition-transform duration-300 ease-in-out md:w-72 border-r border-gray-100 flex flex-col h-screen",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-8 hidden md:flex items-center gap-3">
          <div className="p-2 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-100">
            <LayoutDashboard size={24} />
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">FinAI</h1>
        </div>

        <nav className="flex-1 px-4 space-y-2 pt-20 md:pt-0">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id as any);
                setIsMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all",
                activeTab === item.id ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-gray-50 space-y-4">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 overflow-hidden shrink-0">
              {user.photoURL ? <img src={user.photoURL} alt="User" className="w-full h-full object-cover" /> : <UserIcon size={20} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{user.displayName}</p>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={logOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-red-500 hover:bg-red-50 transition-all"
          >
            <LogOut size={20} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay for mobile menu */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-10 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-12 max-w-7xl mx-auto w-full overflow-x-hidden">
        {activeTab === 'dashboard' && (
          <Suspense fallback={
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-600">Loading dashboard...</span>
            </div>
          }>
            <Dashboard 
              transactions={transactions} 
              analysis={analysis} 
              isAnalyzing={isAnalyzing} 
              onAnalyze={handleAnalyze}
              userProfile={userProfile}
              onUpdateBudget={handleUpdateBudget}
            />
          </Suspense>
        )}

        {activeTab === 'transactions' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1">
              <TransactionForm onAdd={handleAddTransaction} uid={user.uid} />
            </div>
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-50">
                  <h2 className="text-xl font-bold text-gray-900">Recent Transactions</h2>
                </div>
                <div className="divide-y divide-gray-50">
                  {transactions.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">No transactions yet.</div>
                  ) : (
                    transactions.map((t) => (
                      <div key={t.id} className="p-6 flex items-center justify-between hover:bg-gray-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "p-3 rounded-xl",
                            t.type === 'income' ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                          )}>
                            {t.type === 'income' ? <Plus size={20} /> : <ReceiptText size={20} />}
                          </div>
                          <div>
                            <p className="font-bold text-gray-900">{t.category}</p>
                            <p className="text-sm text-gray-500">{new Date(t.date).toLocaleDateString()} • {t.description || 'No description'}</p>
                          </div>
                        </div>
                        <p className={cn(
                          "text-lg font-black",
                          t.type === 'income' ? "text-green-600" : "text-gray-900"
                        )}>
                          {t.type === 'income' ? '+' : '-'}₹{t.amount.toLocaleString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'goals' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="text-3xl font-black text-gray-900">Savings Goals</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="md:col-span-1">
                <form onSubmit={handleAddGoal} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                  <h3 className="text-lg font-bold text-gray-900">New Goal</h3>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Goal Name</label>
                    <input name="name" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g., New Car" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Target Amount</label>
                    <input name="targetAmount" type="number" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" placeholder="0.00" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Deadline</label>
                    <input name="deadline" type="date" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-all">Create Goal</button>
                </form>
              </div>

              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {goals.map((goal) => {
                  const progress = (goal.currentAmount / goal.targetAmount) * 100;
                  return (
                    <div key={goal.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-gray-900">{goal.name}</h4>
                        <Target className="text-blue-500" size={20} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Progress</span>
                          <span className="font-bold text-gray-900">{progress.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-500">₹{goal.currentAmount.toLocaleString()}</span>
                          <span className="text-gray-900 font-medium">Target: ₹{goal.targetAmount.toLocaleString()}</span>
                        </div>
                      </div>
                      <p className="text-xs text-gray-400">Deadline: {new Date(goal.deadline).toLocaleDateString()}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reminders' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="text-3xl font-black text-gray-900">Bill Reminders</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="md:col-span-1">
                <form onSubmit={handleAddReminder} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                  <h3 className="text-lg font-bold text-gray-900">Add Reminder</h3>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Bill Name</label>
                    <input name="name" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g., Electricity Bill" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Amount</label>
                    <input name="amount" type="number" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" placeholder="0.00" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Due Date</label>
                    <input name="dueDate" type="date" required className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-all">Add Reminder</button>
                </form>
              </div>

              <div className="md:col-span-2 space-y-4">
                {reminders.map((reminder) => (
                  <div key={reminder.id} className={cn(
                    "bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between transition-all",
                    reminder.isPaid ? "opacity-60 grayscale" : ""
                  )}>
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => toggleReminderPaid(reminder)}
                        className={cn(
                          "p-2 rounded-full transition-all",
                          reminder.isPaid ? "bg-green-100 text-green-600" : "bg-gray-100 text-gray-400 hover:bg-blue-50 hover:text-blue-500"
                        )}
                      >
                        {reminder.isPaid ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                      </button>
                      <div>
                        <h4 className="font-bold text-gray-900">{reminder.name}</h4>
                        <p className="text-sm text-gray-500">Due: {new Date(reminder.dueDate).toLocaleDateString()} • ₹{reminder.amount.toLocaleString()}</p>
                      </div>
                    </div>
                    {reminder.isPaid && <span className="text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full uppercase tracking-wider">Paid</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
    </ErrorBoundary>
  );
}
