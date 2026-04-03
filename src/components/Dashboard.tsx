import React, { useMemo, useState } from 'react';
import { Transaction, AIAnalysis, UserProfile } from '../types';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, LineChart, Line } from 'recharts';
import { TrendingUp, TrendingDown, Wallet, Activity, Brain, Target, Bell, AlertTriangle, Settings, Loader2, ShieldAlert, Coins, Lightbulb } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from '../lib/utils';

interface DashboardProps {
  transactions: Transaction[];
  analysis: AIAnalysis | null;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  userProfile: UserProfile | null;
  onUpdateBudget: (budget: number) => void;
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#6366F1', '#14B8A6'];

export const Dashboard: React.FC<DashboardProps> = ({ transactions, analysis, isAnalyzing, onAnalyze, userProfile, onUpdateBudget }) => {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [newBudget, setNewBudget] = useState(userProfile?.monthlyBudget?.toString() || '0');

  const stats = useMemo(() => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    
    const currentMonthExpenses = transactions
      .filter(t => {
        const d = new Date(t.date);
        return t.type === 'expense' && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const balance = income - expenses;
    
    const categoryData = transactions
      .filter(t => t.type === 'expense')
      .reduce((acc: any[], t) => {
        const existing = acc.find(item => item.name === t.category);
        if (existing) {
          existing.value += t.amount;
        } else {
          acc.push({ name: t.category, value: t.amount });
        }
        return acc;
      }, []);

    const monthlyData = transactions.reduce((acc: any[], t) => {
      const month = new Date(t.date).toLocaleString('default', { month: 'short' });
      const existing = acc.find(item => item.month === month);
      if (existing) {
        if (t.type === 'income') existing.income += t.amount;
        else existing.expense += t.amount;
      } else {
        acc.push({ month, income: t.type === 'income' ? t.amount : 0, expense: t.type === 'expense' ? t.amount : 0 });
      }
      return acc;
    }, []).sort((a, b) => {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return months.indexOf(a.month) - months.indexOf(b.month);
    });

    // Trend data for last 30 days
    const daily: Record<string, { income: number; expense: number }> = {};
    const last30Days = [...Array(30)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    }).reverse();

    last30Days.forEach(date => {
      daily[date] = { income: 0, expense: 0 };
    });

    transactions.forEach(t => {
      const date = t.date.split('T')[0];
      if (daily[date]) {
        if (t.type === 'income') daily[date].income += t.amount;
        else daily[date].expense += t.amount;
      }
    });

    const trendData = Object.entries(daily).map(([date, data]) => ({
      date: new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      ...data
    }));

    return { income, expenses, balance, categoryData, monthlyData, currentMonthExpenses, trendData };
  }, [transactions]);

  const budget = userProfile?.monthlyBudget || 0;
  const overspent = budget > 0 && stats.currentMonthExpenses > budget;
  const budgetProgress = budget > 0 ? (stats.currentMonthExpenses / budget) * 100 : 0;

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateBudget(parseFloat(newBudget));
    setIsEditingBudget(false);
  };

  return (
    <div className="space-y-8">
      {/* Overspending Alert */}
      {overspent && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl flex items-center gap-4 animate-pulse">
          <div className="p-2 bg-red-100 text-red-600 rounded-full">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h4 className="text-red-800 font-bold">Overspending Alert!</h4>
            <p className="text-red-700 text-sm">You have exceeded your monthly budget of ₹{budget.toLocaleString()} by ₹{(stats.currentMonthExpenses - budget).toLocaleString()}.</p>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="p-3 bg-green-50 text-green-600 rounded-xl">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Total Income</p>
            <p className="text-2xl font-bold text-gray-900">₹{stats.income.toLocaleString()}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <TrendingDown size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Total Expenses</p>
            <p className="text-2xl font-bold text-gray-900">₹{stats.expenses.toLocaleString()}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Wallet size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Current Balance</p>
            <p className="text-2xl font-bold text-gray-900">₹{stats.balance.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Budget Section */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Target size={20} />
            </div>
            <h3 className="text-xl font-bold text-gray-900">Monthly Budget</h3>
          </div>
          <button 
            onClick={() => setIsEditingBudget(!isEditingBudget)}
            className="p-2 text-gray-400 hover:text-indigo-600 transition-colors"
          >
            <Settings size={20} />
          </button>
        </div>

        {isEditingBudget ? (
          <form onSubmit={handleBudgetSubmit} className="flex gap-4">
            <input
              type="number"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              className="flex-1 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="Set your monthly budget"
            />
            <button type="submit" className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all">
              Save
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <div>
                <p className="text-sm text-gray-500 font-medium">Spent this month</p>
                <p className="text-3xl font-black text-gray-900">₹{stats.currentMonthExpenses.toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500 font-medium">Budget</p>
                <p className="text-xl font-bold text-gray-700">₹{budget.toLocaleString()}</p>
              </div>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
              <div 
                className={cn(
                  "h-full transition-all duration-1000",
                  budgetProgress > 100 ? "bg-red-500" : budgetProgress > 80 ? "bg-amber-500" : "bg-indigo-500"
                )}
                style={{ width: `${Math.min(budgetProgress, 100)}%` }}
              />
            </div>
            <p className="text-sm text-gray-500 font-medium">
              {budget > 0 
                ? `${budgetProgress.toFixed(1)}% of your budget used` 
                : "Set a budget to track your monthly spending limit."}
            </p>
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">Expense by Category</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">Spending Trends (Last 30 Days)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.trendData}>
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  formatter={(value: number) => `₹${value.toLocaleString()}`}
                />
                <Legend />
                <Line type="monotone" dataKey="expense" stroke="#EF4444" strokeWidth={3} dot={false} />
                <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Analysis Section */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-blue-200 overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur-md rounded-2xl shrink-0">
              <Brain size={32} />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-bold">AI Financial Intelligence</h2>
              <p className="text-sm text-blue-100">Deep behavioral analysis & predictive forecasting</p>
            </div>
          </div>
          <button
            onClick={onAnalyze}
            disabled={isAnalyzing || transactions.length === 0}
            className="w-full md:w-auto px-6 py-3 bg-white text-blue-600 font-bold rounded-xl hover:bg-blue-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
          >
            {isAnalyzing ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Analyzing Behavior...
              </>
            ) : "Generate Intelligence Report"}
          </button>
        </div>

        {analysis ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <Activity size={20} className="text-blue-200" />
                  <h4 className="font-semibold">Health Score</h4>
                </div>
                <div className="text-4xl md:text-5xl font-black mb-2">{analysis.healthScore}</div>
                <div className="w-full bg-white/20 rounded-full h-2">
                  <div 
                    className="bg-white h-2 rounded-full transition-all duration-1000" 
                    style={{ width: `${analysis.healthScore}%` }}
                  />
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <Target size={20} className="text-blue-200" />
                  <h4 className="font-semibold">Behavior Type</h4>
                </div>
                <div className="text-2xl md:text-3xl font-bold mb-2">{analysis.behaviorType}</div>
                <p className="text-sm text-blue-100">AI-detected spending persona</p>
              </div>

              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <ShieldAlert size={20} className="text-red-300" />
                  <h4 className="font-semibold">Risks & Anomalies</h4>
                </div>
                <div className="prose prose-invert prose-xs max-w-none text-blue-50">
                  <ReactMarkdown>{analysis.riskyPatterns}</ReactMarkdown>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <h4 className="font-semibold mb-4 flex items-center gap-2">
                  <Lightbulb size={18} className="text-amber-300" /> Personalized Insights
                </h4>
                <div className="prose prose-invert prose-sm max-w-none text-blue-50">
                  <ReactMarkdown>{analysis.insights}</ReactMarkdown>
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <h4 className="font-semibold mb-4 flex items-center gap-2">
                  <TrendingUp size={18} className="text-green-300" /> Forecasting & Predictions
                </h4>
                <div className="prose prose-invert prose-sm max-w-none text-blue-50">
                  <ReactMarkdown>{analysis.futurePredictions}</ReactMarkdown>
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <h4 className="font-semibold mb-4 flex items-center gap-2">
                  <Coins size={18} className="text-yellow-300" /> Savings & Investment Suggestions
                </h4>
                <div className="prose prose-invert prose-sm max-w-none text-blue-50">
                  <ReactMarkdown>{analysis.investmentSuggestions}</ReactMarkdown>
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                <h4 className="font-semibold mb-4 flex items-center gap-2">
                  <Settings size={18} className="text-blue-300" /> Automated Budget Adjustments
                </h4>
                <div className="prose prose-invert prose-sm max-w-none text-blue-50">
                  <ReactMarkdown>{analysis.budgetAdjustments}</ReactMarkdown>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 bg-white/5 rounded-2xl border border-dashed border-white/20">
            <p className="text-blue-100">Add some transactions and click "Generate Intelligence Report" to unlock deep financial insights.</p>
          </div>
        )}
      </div>
    </div>
  );
};
