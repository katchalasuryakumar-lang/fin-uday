import React, { useState, useRef } from 'react';
import { Transaction } from '../types';
import { Plus, Loader2, Scan, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { cn } from '../lib/utils';

interface TransactionFormProps {
  onAdd: (transaction: Omit<Transaction, 'id'>) => void;
  uid: string;
}

export const TransactionForm: React.FC<TransactionFormProps> = ({ onAdd, uid }) => {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState('Food');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [description, setDescription] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [rawText, setRawText] = useState('');
  const [extractMode, setExtractMode] = useState<'text' | 'image'>('text');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !date || !category) return;

    onAdd({
      uid,
      amount: parseFloat(amount),
      date: new Date(date).toISOString(),
      category,
      type,
      description,
      source: 'manual',
    });

    setAmount('');
    setDescription('');
  };

  const handleExtract = async () => {
    if (!rawText) return;
    setIsExtracting(true);
    try {
      const { extractTransactionFromText } = await import('../services/geminiService');
      const extracted = await extractTransactionFromText(rawText);
      applyExtractedData(extracted);
      setRawText('');
    } catch (error) {
      console.error('Extraction failed:', error);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const { extractTransactionFromImage } = await import('../services/geminiService');
        const extracted = await extractTransactionFromImage(base64, file.type);
        applyExtractedData(extracted);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('OCR Extraction failed:', error);
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applyExtractedData = (data: Partial<Transaction>) => {
    if (data.amount) setAmount(data.amount.toString());
    if (data.date) {
      try {
        const parsedDate = new Date(data.date);
        if (!isNaN(parsedDate.getTime())) {
          setDate(parsedDate.toISOString().split('T')[0]);
        }
      } catch (e) {
        console.warn('Invalid date extracted:', data.date);
      }
    }
    if (data.category) setCategory(data.category);
    if (data.type) setType(data.type as 'income' | 'expense');
    if (data.description) setDescription(data.description);
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Add Transaction</h2>
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setType('expense')}
            className={cn(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
              type === 'expense' ? "bg-white text-red-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            Expense
          </button>
          <button
            onClick={() => setType('income')}
            className={cn(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
              type === 'income' ? "bg-white text-green-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            Income
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Amount</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            placeholder="0.00"
            required
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            required
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
          >
            <option>Food</option>
            <option>Travel</option>
            <option>Shopping</option>
            <option>Bills</option>
            <option>Entertainment</option>
            <option>Health</option>
            <option>Education</option>
            <option>Salary</option>
            <option>Investment</option>
            <option>Other</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            placeholder="Optional notes"
          />
        </div>
        <button
          type="submit"
          className="md:col-span-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-200"
        >
          <Plus size={20} />
          Add Transaction
        </button>
      </form>

      <div className="pt-6 border-t border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <label className="text-sm font-bold text-gray-900">Smart Extraction</label>
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setExtractMode('text')}
              className={cn(
                "p-2 rounded-md transition-all",
                extractMode === 'text' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"
              )}
            >
              <MessageSquare size={18} />
            </button>
            <button
              onClick={() => setExtractMode('image')}
              className={cn(
                "p-2 rounded-md transition-all",
                extractMode === 'image' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"
              )}
            >
              <ImageIcon size={18} />
            </button>
          </div>
        </div>

        {extractMode === 'text' ? (
          <div className="relative">
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all min-h-[100px] text-sm"
              placeholder="Paste SMS, Email, or Receipt text here..."
            />
            <button
              onClick={handleExtract}
              disabled={isExtracting || !rawText}
              className="absolute bottom-3 right-3 bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isExtracting ? <Loader2 size={16} className="animate-spin" /> : <Scan size={16} />}
              Extract
            </button>
          </div>
        ) : (
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-all group"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              className="hidden" 
              accept="image/*" 
            />
            {isExtracting ? (
              <Loader2 size={32} className="text-blue-600 animate-spin" />
            ) : (
              <>
                <div className="p-3 bg-blue-50 text-blue-600 rounded-full group-hover:bg-blue-100 transition-colors">
                  <ImageIcon size={24} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-gray-900">Upload Receipt Image</p>
                  <p className="text-xs text-gray-500">Click to browse or drag and drop</p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
