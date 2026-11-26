import React, { useState } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  CheckCircle,
  AlertCircle,
  LogIn,
  UserPlus,
  Shield,
  Zap,
  KeyRound,
  ArrowLeft,
  Send,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { UserProfile } from '../types/auth.js';
import {
  authenticateUser,
  registerNewUser,
  getRememberMeSetting,
  checkUserExists,
  resetUserPassword,
  getOwnerProfile,
  getAdminProfile,
} from '../utils/authStorage.js';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile, message: string) => void;
  initialTab?: 'signin' | 'signup';
}

type AuthMode = 'signin' | 'signup' | 'forgot_request' | 'forgot_reset';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialTab = 'signin',
}) => {
  const [mode, setMode] = useState<AuthMode>(initialTab);

  // Sign In State
  const [signInEmail, setSignInEmail] = useState<string>('admin@arinaplatform.com');
  const [signInPassword, setSignInPassword] = useState<string>('Admin@2026!');
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMeSetting());
  const [showSignInPassword, setShowSignInPassword] = useState<boolean>(false);

  // Sign Up State
  const [signUpName, setSignUpName] = useState<string>('');
  const [signUpEmail, setSignUpEmail] = useState<string>('');
  const [signUpPassword, setSignUpPassword] = useState<string>('');
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState<string>('');
  const [showSignUpPassword, setShowSignUpPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Forgot / Reset Password State
  const [resetEmail, setResetEmail] = useState<string>('shahanul.islam@gmail.com');
  const [resetGenerated, setResetGenerated] = useState<boolean>(false);
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState<boolean>(false);

  // Notifications & Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (!isOpen) return null;

  const validateEmail = (email: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!signInEmail.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (!validateEmail(signInEmail)) {
      setErrorMsg('Please enter a valid email format (e.g., name@example.com).');
      return;
    }

    if (!signInPassword) {
      setErrorMsg('Please enter your password.');
      return;
    }

    if (signInPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authenticateUser(signInEmail, signInPassword, rememberMe);
      setIsSubmitting(false);

      if (res.success && res.user) {
        onSuccess(res.user, `Welcome back, ${res.user.name}!`);
        onClose();
      } else {
        setErrorMsg(res.error || 'Authentication failed. Please check your credentials.');
      }
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg('An error occurred during authentication. Please try again.');
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!signUpName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    if (!signUpEmail.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (!validateEmail(signUpEmail)) {
      setErrorMsg('Please enter a valid email format (e.g., name@example.com).');
      return;
    }

    if (!signUpPassword) {
      setErrorMsg('Please choose a password.');
      return;
    }

    if (signUpPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters in length.');
      return;
    }

    if (signUpPassword !== signUpConfirmPassword) {
      setErrorMsg('Passwords do not match. Please ensure both fields are identical.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerNewUser(signUpName, signUpEmail, signUpPassword);
      setIsSubmitting(false);

      if (res.success) {
        if (res.pendingApproval) {
          setSignUpPassword('');
          setSignUpConfirmPassword('');
          setSignInEmail(signUpEmail);
          setSignInPassword('');
          setMode('signin');
          setSuccessMsg(
            'Registration submitted! Your request has been sent to the Approval Desk and an authorization email was dispatched to admin@arinaplatform.com. You will be able to log in once the admin approves your account.'
          );
        } else if (res.user) {
          onSuccess(res.user, `Account created successfully! Welcome to DSE Smart Analyst, ${res.user.name}.`);
          onClose();
        }
      } else {
        setErrorMsg(res.error || 'Failed to create account.');
      }
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg('Failed to submit registration request. Please try again.');
    }
  };

  const handleRequestResetLink = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!resetEmail.trim()) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    if (!validateEmail(resetEmail)) {
      setErrorMsg('Please enter a valid email format (e.g., name@example.com).');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const exists = checkUserExists(resetEmail);

      if (!exists) {
        setErrorMsg('No registered account found with this email address. Please sign up or verify spelling.');
        return;
      }

      setResetGenerated(true);
      setSuccessMsg(`A password reset link has been generated for ${resetEmail}.`);
    }, 350);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!newPassword) {
      setErrorMsg('Please enter a new password.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match. Please verify both fields.');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const res = resetUserPassword(resetEmail, newPassword);

      if (res.success) {
        // Prefill sign in with updated credentials
        setSignInEmail(resetEmail);
        setSignInPassword(newPassword);
        setMode('signin');
        setResetGenerated(false);
        setNewPassword('');
        setConfirmNewPassword('');
        setSuccessMsg('Password updated successfully! Please sign in with your new password.');
      } else {
        setErrorMsg(res.error || 'Failed to reset password.');
      }
    }, 400);
  };

  const handleDemoSignIn = () => {
    setSignInEmail('shahanul.islam@gmail.com');
    setSignInPassword('Dse@2026!');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {mode === 'forgot_request' || mode === 'forgot_reset' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setResetGenerated(false);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                title="Back to Sign In"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-emerald-400 flex items-center justify-center text-slate-950 font-bold shadow">
                <Shield className="w-4 h-4 stroke-[2.5]" />
              </div>
            )}
            <div>
              <h3 className="font-bold text-white text-sm">
                {mode === 'signin' && 'Sign In to Terminal'}
                {mode === 'signup' && 'Create New Account'}
                {mode === 'forgot_request' && 'Reset Password (Step 1 of 2)'}
                {mode === 'forgot_reset' && 'Set New Password (Step 2 of 2)'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === 'signin' && 'Access Authenticated Market Leaderboard & Analytics'}
                {mode === 'signup' && 'Join DSE Smart Analyst AI Platform'}
                {mode === 'forgot_request' && 'Request secure account recovery verification'}
                {mode === 'forgot_reset' && 'Define your updated login credentials'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher for Sign In / Sign Up (visible in main modes) */}
        {(mode === 'signin' || mode === 'signup') && (
          <div className="flex border-b border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition ${
                mode === 'signin'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition ${
                mode === 'signup'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Sign Up
            </button>
          </div>
        )}

        {/* Notifications */}
        {errorMsg && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-start gap-2 animate-fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5">
          {/* VIEW 1: SIGN IN */}
          {mode === 'signin' && (
            <div className="space-y-4">
              {/* 1-Click Admin & Owner VIP Quick Access */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const owner = getOwnerProfile();
                    onSuccess(owner, 'Welcome back, Shahanul Islam! Owner privileges activated (Payment Not Required).');
                    onClose();
                  }}
                  className="py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-600 hover:to-indigo-600 text-white font-bold text-[11px] shadow-md border border-purple-400/30 transition flex items-center justify-center gap-1.5 group"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 group-hover:scale-110 transition-transform shrink-0" />
                  <span className="truncate">Owner Sign-In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const admin = getAdminProfile();
                    onSuccess(admin, 'Welcome back, Administrator! Platform Approval Authority activated.');
                    onClose();
                  }}
                  className="py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-cyan-700 via-teal-700 to-cyan-800 hover:from-cyan-600 hover:to-teal-600 text-white font-bold text-[11px] shadow-md border border-cyan-400/30 transition flex items-center justify-center gap-1.5 group"
                >
                  <Shield className="w-3.5 h-3.5 text-cyan-300 group-hover:scale-110 transition-transform shrink-0" />
                  <span className="truncate">admin@arinaplatform.com</span>
                </button>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-800 w-full"></div>
                <span className="bg-slate-900 px-3 text-[10px] uppercase font-mono text-slate-500 tracking-wider">
                  or standard credentials
                </span>
              </div>

              <form onSubmit={handleSignIn} className="space-y-4">
              {/* Email */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  Email Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-cyan-400" />
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(signInEmail || 'shahanul.islam@gmail.com');
                      setMode('forgot_request');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setResetGenerated(false);
                    }}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 hover:underline transition"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showSignInPassword ? 'text' : 'password'}
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Enter password (min 6 characters)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignInPassword(!showSignInPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition"
                  >
                    {showSignInPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Demo Fill */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded bg-slate-950 border-slate-700 text-cyan-500 focus:ring-0 focus:ring-offset-0"
                  />
                  <span className="text-[11px]">Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={handleDemoSignIn}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 transition flex items-center gap-1"
                >
                  <Zap className="w-3 h-3 text-cyan-400" />
                  Quick Fill Demo
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Authenticating...</span>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 stroke-[2.5]" />
                    <span>Sign In to Terminal</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

          {/* VIEW 2: SIGN UP */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-3.5">
              {/* Approval Notice Banner */}
              <div className="p-3 rounded-xl bg-indigo-950/50 border border-indigo-800/60 text-slate-300 text-[11px] leading-relaxed flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block font-semibold">Admin Authorization Required</strong>
                  All registrations are submitted to the <strong>Approval Desk</strong> and an authorization email is dispatched to <strong className="text-cyan-300 font-mono">admin@arinaplatform.com</strong>. You can sign in once approved.
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-cyan-400" />
                  Full Name
                </label>
                <input
                  type="text"
                  value={signUpName}
                  onChange={(e) => setSignUpName(e.target.value)}
                  placeholder="e.g. Shahanul Islam"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                />
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  Email Address
                </label>
                <input
                  type="email"
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                />
              </div>

              {/* Password */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-cyan-400" />
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showSignUpPassword ? 'text' : 'password'}
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition"
                  >
                    {showSignUpPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-cyan-400" />
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={signUpConfirmPassword}
                    onChange={(e) => setSignUpConfirmPassword(e.target.value)}
                    placeholder="Re-enter identical password"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition"
                  >
                    {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Submitting to Approval Desk...</span>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 stroke-[2.5]" />
                    <span>Submit Registration for Admin Approval</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* VIEW 3: FORGOT PASSWORD - STEP 1 (REQUEST LINK) */}
          {mode === 'forgot_request' && (
            <form onSubmit={handleRequestResetLink} className="space-y-4">
              <div className="text-xs text-slate-300 leading-relaxed">
                Enter your registered email address below. We'll generate a secure password reset link to recover your terminal access.
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  Registered Email Address
                </label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                />
              </div>

              {/* Action Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Generating Link...</span>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Reset Link</span>
                  </>
                )}
              </button>

              {/* Simulated Mail Banner for Preview / Development */}
              {resetGenerated && (
                <div className="mt-4 p-3.5 bg-cyan-950/40 border border-cyan-800/80 rounded-xl space-y-2 animate-fade-in text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                    <Mail className="w-4 h-4 text-cyan-400" />
                    <span>Simulated Mail Server (Instant Preview Testing)</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Reset link generated for <strong>{resetEmail}</strong>. Click below to proceed to Step 2:
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot_reset');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="w-full py-2 rounded-lg bg-cyan-900/80 hover:bg-cyan-800 text-cyan-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-cyan-700 transition shadow"
                  >
                    <span>Click here to reset password for {resetEmail}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs text-slate-400 hover:text-white transition"
                >
                  Remember your password? <span className="text-cyan-400 hover:underline">Back to Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* VIEW 4: RESET PASSWORD - STEP 2 (SET NEW PASSWORD) */}
          {mode === 'forgot_reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400 font-mono">
                Updating credentials for: <strong className="text-cyan-300">{resetEmail}</strong>
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-cyan-400" />
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 6 characters)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition"
                  >
                    {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-cyan-400" />
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter identical new password"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition"
                  >
                    {showConfirmNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Updating Password...</span>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Update Password</span>
                  </>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs text-slate-400 hover:text-white transition"
                >
                  Cancel and <span className="text-cyan-400 hover:underline">Return to Sign In</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 bg-slate-950 border-t border-slate-800 text-center text-[10px] text-slate-500 flex items-center justify-center gap-1.5">
          <Shield className="w-3 h-3 text-cyan-400" />
          <span>Encrypted Local Credential Storage • DSE Smart Analyst AI</span>
        </div>
      </div>
    </div>
  );
};
