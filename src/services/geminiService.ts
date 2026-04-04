import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AIAnalysis, UserProfile } from "../types";

const getAIClient = () => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing Gemini API key. Set VITE_GEMINI_API_KEY in your environment or .env file.');
  }
  return new GoogleGenAI({ apiKey });
};

export const analyzeFinancialBehavior = async (transactions: Transaction[], userProfile: UserProfile | null): Promise<AIAnalysis> => {
  const ai = getAIClient();
  const currentMonth = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
  const budget = userProfile?.monthlyBudget || 0;
  
  const prompt = `You are a professional financial advisor AI. Analyze the following financial data for ${currentMonth} and provide a deep, accurate analysis.
  
  User Profile:
  - Monthly Budget: ₹${budget}
  - Name: ${userProfile?.name || 'User'}
  
  Transaction History (Last 100 transactions):
  ${JSON.stringify(transactions.map(t => ({ 
    amount: t.amount, 
    date: t.date, 
    category: t.category, 
    type: t.type, 
    description: t.description,
    source: t.source
  })))}
  
  Please provide:
  1. A financial health score (0-100) based on:
     - Savings rate (Income vs Expense)
     - Budget adherence (if budget is set)
     - Spending diversity (over-reliance on certain categories)
  2. A spending behavior type: 'Saver' (saves >30%), 'Normal Spender' (saves 10-30%), or 'Overspender' (saves <10% or spends > budget).
  3. Personalized insights:
     - Identify the top 3 spending categories.
     - Detect unusual spikes or patterns.
     - Provide 3 specific, actionable tips to save money based on THEIR data.
  4. Risky Financial Patterns & Anomalies:
     - Identify any high-risk spending (e.g., gambling, excessive subscriptions, sudden spikes).
     - Alert if debt-to-income ratio seems high.
  5. Personalized Savings & Investment Suggestions:
     - Suggest specific investment types (e.g., Index Funds, SIPs, Emergency Fund) based on their current savings.
     - Recommend a target savings amount for the next 6 months.
  6. Automated Budgeting Insights & Forecasts:
     - Provide specific budget adjustments (e.g., "Reduce Dining Out by 20% to save ₹2000").
     - Predict total expenses for the next month based on historical trends.

  Return the response in JSON format. Use Markdown for all text fields to make them readable with bullet points and bold text.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          healthScore: { type: Type.NUMBER, description: "Financial health score (0-100)" },
          behaviorType: { type: Type.STRING, enum: ["Saver", "Normal Spender", "Overspender"], description: "Detected behavior type" },
          insights: { type: Type.STRING, description: "Personalized financial insights in Markdown" },
          futurePredictions: { type: Type.STRING, description: "Predictions for future expenses in Markdown" },
          riskyPatterns: { type: Type.STRING, description: "Identification of risky patterns in Markdown" },
          investmentSuggestions: { type: Type.STRING, description: "Investment and savings tips in Markdown" },
          budgetAdjustments: { type: Type.STRING, description: "Specific budget adjustment recommendations in Markdown" }
        },
        required: ["healthScore", "behaviorType", "insights", "futurePredictions", "riskyPatterns", "investmentSuggestions", "budgetAdjustments"]
      }
    }
  });

  return JSON.parse(response.text) as AIAnalysis;
};

export const extractTransactionFromText = async (text: string): Promise<Partial<Transaction>> => {
  const prompt = `Extract transaction details (amount, date, category, type [income/expense], description) from the following text (SMS, Email, or Receipt OCR):
  "${text}"
  `;

  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          date: { type: Type.STRING, description: "ISO 8601 date string" },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["income", "expense"] },
          description: { type: Type.STRING }
        }
      }
    }
  });

  return JSON.parse(response.text);
};

export const extractTransactionFromImage = async (base64Image: string, mimeType: string): Promise<Partial<Transaction>> => {
  const prompt = "Extract transaction details (amount, date, category, type [income/expense], description) from this receipt image.";
  
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      { text: prompt },
      { inlineData: { data: base64Image, mimeType } }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          date: { type: Type.STRING, description: "ISO 8601 date string" },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["income", "expense"] },
          description: { type: Type.STRING }
        }
      }
    }
  });

  return JSON.parse(response.text);
};
