export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  financialHealthScore?: number;
  behaviorType?: 'Saver' | 'Normal Spender' | 'Overspender';
  lastAnalysisDate?: string;
  monthlyBudget?: number;
}

export interface Transaction {
  id?: string;
  uid: string;
  amount: number;
  date: string;
  category: string;
  type: 'income' | 'expense';
  description?: string;
  source: 'manual' | 'sms' | 'email' | 'ocr';
}

export interface SavingsGoal {
  id?: string;
  uid: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
}

export interface BillReminder {
  id?: string;
  uid: string;
  name: string;
  amount: number;
  dueDate: string;
  isPaid: boolean;
}

export interface AIAnalysis {
  healthScore: number;
  behaviorType: 'Saver' | 'Normal Spender' | 'Overspender';
  insights: string;
  futurePredictions: string;
  riskyPatterns: string;
  investmentSuggestions: string;
  budgetAdjustments: string;
}
