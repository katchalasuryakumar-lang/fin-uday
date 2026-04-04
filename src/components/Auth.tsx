import React, { useState } from 'react';
import { signInWithGoogle, loginWithEmail, registerWithEmail } from '../firebase';
import { Wallet, LogIn, Mail, UserPlus, ArrowLeft, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

type AuthMode = 'initial' | 'login' | 'register';

export const Auth: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('initial');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        await registerWithEmail(email, password, name);
      }
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is not enabled. Please enable it in the Firebase Console or use Google Sign-In.');
      } else if (err.code === 'auth/invalid-credential') {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completion. Please try again.');
      } else {
        setError(err.message || 'Google Sign-In failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-gray-200 border border-gray-100 p-8 md:p-10 text-center space-y-8">
        {/* Header */}
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-200">
            <Wallet size={40} />
          </div>
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">FinAI</h1>
            <p className="text-gray-500 font-medium">Smart Financial Intelligence</p>
          </div>
        </div>

        {mode === 'initial' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex flex-col items-center justify-center gap-2 bg-white border-2 border-gray-100 hover:border-blue-500 hover:bg-blue-50 p-4 rounded-2xl transition-all group"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-8 h-8" />
                <span className="text-sm font-bold text-gray-700">Google</span>
              </button>
              <button
                onClick={() => setMode('login')}
                className="flex flex-col items-center justify-center gap-2 bg-white border-2 border-gray-100 hover:border-blue-500 hover:bg-blue-50 p-4 rounded-2xl transition-all group"
              >
                <div className="p-2 bg-gray-50 text-gray-600 rounded-lg group-hover:bg-blue-100 group-hover:text-blue-600">
                  <Mail size={24} />
                </div>
                <span className="text-sm font-bold text-gray-700">Email</span>
              </button>
            </div>

            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-4 text-gray-400 font-bold tracking-widest">Or Continue With</span></div>
            </div>

            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-gray-900 hover:bg-black text-white font-bold py-4 rounded-2xl transition-all shadow-lg"
            >
              {loading ? <Loader2 className="animate-spin" /> : <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6 invert" />}
              <span>Continue with Google</span>
            </button>

            <button
              onClick={() => setMode('register')}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-100 hover:border-blue-500 hover:bg-blue-50 text-gray-700 font-bold py-4 rounded-2xl transition-all"
            >
              <UserPlus size={20} />
              <span>Create Account</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6 text-left">
            <button 
              onClick={() => setMode('initial')}
              className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft size={16} />
              Back to options
            </button>

            <h2 className="text-2xl font-bold text-gray-900">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-gray-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    placeholder="John Doe"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-gray-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  placeholder="name@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-gray-700">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  placeholder="••••••••"
                />
              </div>

              {error && <p className="text-sm font-medium text-red-500 bg-red-50 p-3 rounded-lg">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="animate-spin" /> : (mode === 'login' ? <LogIn size={20} /> : <UserPlus size={20} />)}
                {mode === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            </form>
          </div>
        )}

        <div className="pt-6 border-t border-gray-50">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest">Secure & Private</p>
        </div>
      </div>
    </div>
  );
};
