import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Loader,
  Mail,
  Phone,
  LogIn,
} from 'lucide-react';
import { RecaptchaVerifier, isSignInWithEmailLink } from 'firebase/auth';
import { auth } from '../firebase';
import { authService } from '../lib/authService';
import { getRoleRedirectPath } from '../lib/roleRedirect';
import {
  formatPhoneNumber,
  validateEmail,
  validateFullName,
  validatePhoneNumber,
  normalizePhoneNumber,
} from '../lib/validation';
import { useAuth } from '../hooks/useAuth';
import RoleSelectionModal from '../components/RoleSelectionModal';

type AuthStep =
  | 'method'
  | 'phone-enter'
  | 'phone-verify'
  | 'email-enter'
  | 'email-verify';

interface AuthState {
  step: AuthStep;
  phoneNumber: string;
  email: string;
  fullName: string;
  code: string;
  loading: boolean;
  error: string;
  success: string;
}

const RESEND_SECONDS = 60;
const RECAPTCHA_CONTAINER_ID = 'recaptcha-container';

export function AuthPage() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, userRole } = useAuth();

  const [state, setState] = useState<AuthState>({
    step: 'method',
    phoneNumber: '',
    email: '',
    fullName: '',
    code: '',
    loading: false,
    error: '',
    success: '',
  });

  const [resendTimer, setResendTimer] = useState(0);
  const [showRoleSelection, setShowRoleSelection] = useState(false);

  // RecaptchaVerifier refs - use stable references across re-renders
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const initializingRecaptchaRef = useRef(false);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  const setPartialState = useCallback((patch: Partial<AuthState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  // Redirect on successful auth — must wait for both user AND profile
  // (profile listener in AuthContext fires after profile is created in Firestore)
  useEffect(() => {
    if (authLoading) return;
    
    // If user exists but no profile, don't redirect - wait for role selection
    if (user && !profile && !showRoleSelection) {
      console.log('[AuthPage] User exists but no profile, waiting for role selection');
      return;
    }
    
    if (user && profile) {
      const redirectPath = getRoleRedirectPath(userRole);
      console.log('[AuthPage] Auth complete, redirecting:', { role: userRole, redirectPath });
      navigate(redirectPath, { replace: true });
    }
  }, [user, profile, userRole, authLoading, navigate, showRoleSelection]);

  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = window.setTimeout(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendTimer]);

  // Check for email link sign-in on mount
  useEffect(() => {
    const completeEmailLink = async () => {
      if (!isSignInWithEmailLink(auth, window.location.href)) {
        return;
      }

      setState((prev) => ({
        ...prev,
        loading: true,
        error: '',
        success: 'Email link tekshirilmoqda...',
        step: 'email-verify',
      }));

      const result = await authService.completeEmailLinkSignIn(window.location.href);

      if (result.success) {
        if (result.needsRoleSelection) {
          setState((prev) => ({
            ...prev,
            loading: false,
            success: '',
            error: '',
          }));
          setShowRoleSelection(true);
        } else {
          setState((prev) => ({
            ...prev,
            loading: false,
            success: 'Email muvaffaqiyatli tasdiqlandi. Kirilmoqda...',
            error: '',
          }));
        }
        return;
      }

      setState((prev) => ({
        ...prev,
        loading: false,
        error: result.error || 'Email linkni tekshirib bo\'lmadi.',
        success: '',
        step: 'email-enter',
      }));
    };

    void completeEmailLink();
  }, []);

  // Cleanup RecaptchaVerifier on unmount
  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
          recaptchaVerifierRef.current = null;
        } catch (err) {
          console.warn('[Auth] Error clearing recaptcha:', err);
        }
      }
    };
  }, []);

  // Initialize RecaptchaVerifier only once per session
  const ensureRecaptcha = useCallback(async (): Promise<RecaptchaVerifier> => {
    // Return existing verifier
    if (recaptchaVerifierRef.current) {
      console.log('[Auth] Using existing RecaptchaVerifier instance');
      return recaptchaVerifierRef.current;
    }

    // Wait if another initialization is in progress
    if (initializingRecaptchaRef.current) {
      console.log('[Auth] Waiting for ongoing RecaptchaVerifier initialization...');
      return new Promise((resolve, reject) => {
        const startedAt = Date.now();

        const waitForInstance = () => {
          if (recaptchaVerifierRef.current) {
            resolve(recaptchaVerifierRef.current);
            return;
          }

          if (Date.now() - startedAt > 10000) {
            reject(new Error("reCAPTCHA tayyor bo'lmadi."));
            return;
          }

          window.setTimeout(waitForInstance, 100);
        };

        waitForInstance();
      });
    }

    // Start initialization
    initializingRecaptchaRef.current = true;

    try {
      const container = recaptchaContainerRef.current || (document.getElementById(RECAPTCHA_CONTAINER_ID) as HTMLDivElement | null);
      if (!container) {
        throw new Error('reCAPTCHA container topilmadi');
      }

      recaptchaContainerRef.current = container;

      console.log('[Auth] Creating new RecaptchaVerifier instance...');

      const verifier = new RecaptchaVerifier(auth, RECAPTCHA_CONTAINER_ID, {
        size: 'invisible',
        callback: (token: string) => {
          console.log('[Auth] reCAPTCHA verification successful');
          setPartialState({ error: '' });
        },
        'expired-callback': () => {
          console.warn('[Auth] reCAPTCHA expired, clearing...');
          recaptchaVerifierRef.current = null;
        },
        'error-callback': () => {
          console.error('[Auth] reCAPTCHA error');
          recaptchaVerifierRef.current = null;
          setPartialState({ error: 'reCAPTCHA tekshiruvi muvaffaqiyatsiz tugadi. Qayta urinib ko\'ring.' });
        },
      });

      recaptchaVerifierRef.current = verifier;
      console.log('[Auth] RecaptchaVerifier created successfully');

      return verifier;
    } catch (err) {
      console.error('[Auth] RecaptchaVerifier initialization error:', err);
      initializingRecaptchaRef.current = false;
      throw err;
    } finally {
      initializingRecaptchaRef.current = false;
    }
  }, [setPartialState]);

  const clearMessages = useCallback(() => {
    setPartialState({ error: '', success: '' });
  }, [setPartialState]);

  const goToMethodStep = useCallback(() => {
    clearMessages();
    // Don't clear phone session when going back
    // authService.clearPhoneSession();
    setState((prev) => ({
      ...prev,
      step: 'method',
      phoneNumber: '',
      email: '',
      fullName: '',
      code: '',
    }));
  }, [clearMessages]);

  const handlePhoneSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      clearMessages();

      if (!validatePhoneNumber(state.phoneNumber).isValid) {
        setPartialState({ error: 'Telefon raqam noto\'g\'ri formatda.' });
        return;
      }

      setPartialState({ loading: true });

      try {
        // Demo mode: no recaptcha needed
        const result = await authService.sendPhoneOTP(state.phoneNumber, null as any);

        if (result.success) {
          setPartialState({
            loading: false,
            step: 'phone-verify',
            code: '',
            success: 'Demo rejim: 111111 kodini kiriting',
          });
          setResendTimer(RESEND_SECONDS);
        } else {
          setPartialState({
            loading: false,
            error: result.error || 'Xatolik yuz berdi.',
          });
        }
      } catch (err) {
        console.error('[Auth] Phone submit error:', err);
        setPartialState({
          loading: false,
          error: 'Xatolik yuz berdi. Qayta urinib ko\'ring.',
        });
      }
    },
    [state.phoneNumber, clearMessages, setPartialState]
  );

  const handlePhoneVerify = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      clearMessages();

      if (state.code.length < 6) {
        setPartialState({ error: '6 ta raqamli kod kiriting.' });
        return;
      }

      setPartialState({ loading: true });

      try {
        const result = await authService.verifyPhoneOTP(state.code);

        if (result.success) {
          if (result.needsRoleSelection) {
            setPartialState({ loading: false });
            setShowRoleSelection(true);
          } else {
            setPartialState({
              loading: false,
              success: 'Tasdiqlandi! Kirilmoqda...',
              error: '',
            });
          }
        } else {
          // If session not found, go back to phone entry
          if (result.error?.includes('topilmadi')) {
            setPartialState({
              loading: false,
              error: 'Sessiya tugadi. Iltimos, qaytadan telefon raqam kiriting.',
              step: 'phone-enter',
            });
          } else {
            setPartialState({
              loading: false,
              error: result.error || 'Kod noto\'g\'ri.',
            });
          }
        }
      } catch (err) {
        console.error('[Auth] Phone verify error:', err);
        setPartialState({
          loading: false,
          error: 'Tekshiruv muvaffaqiyatsiz. Qayta urinib ko\'ring.',
        });
      }
    },
    [state.code, clearMessages, setPartialState]
  );

  const handleResendPhone = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      clearMessages();

      setPartialState({ loading: true });

      try {
        // Demo mode: no recaptcha needed
        const result = await authService.sendPhoneOTP(state.phoneNumber, null as any);

        if (result.success) {
          setPartialState({
            loading: false,
            success: 'Demo rejim: 111111 kodini kiriting',
            code: '',
          });
          setResendTimer(RESEND_SECONDS);
        } else {
          setPartialState({
            loading: false,
            error: result.error || 'Xatolik yuz berdi.',
          });
        }
      } catch (err) {
        console.error('[Auth] Resend phone error:', err);
        setPartialState({
          loading: false,
          error: 'Xatolik yuz berdi. Qayta urinib ko\'ring.',
        });
      }
    },
    [state.phoneNumber, clearMessages, setPartialState]
  );

  const handleEmailSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      clearMessages();

      if (!validateEmail(state.email).isValid) {
        setPartialState({ error: 'Email manzili noto\'g\'ri.' });
        return;
      }

      if (!validateFullName(state.fullName).isValid) {
        setPartialState({ error: 'To\'liq ism kamida 3 ta belgi bo\'lishi kerak.' });
        return;
      }

      setPartialState({ loading: true });

      try {
        const result = await authService.sendEmailLink(state.email, state.fullName);

        if (result.success) {
          setPartialState({
            loading: false,
            success: 'Tasdiqlash linki emailingizga yuborildi!',
            step: 'email-verify',
            error: '',
          });
        } else {
          setPartialState({
            loading: false,
            error: result.error || 'Email yuborilib bo\'lmadi.',
          });
        }
      } catch (err) {
        console.error('[Auth] Email send error:', err);
        setPartialState({
          loading: false,
          error: 'Email yuborilib bo\'lmadi. Qayta urinib ko\'ring.',
        });
      }
    },
    [state.email, state.fullName, clearMessages, setPartialState]
  );

  const handleResendEmail = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      clearMessages();

      setPartialState({ loading: true });

      try {
        const result = await authService.sendEmailLink(state.email, state.fullName);

        if (result.success) {
          setPartialState({
            loading: false,
            success: 'Yangi tasdiqlash linki emailingizga yuborildi!',
          });
          setResendTimer(RESEND_SECONDS);
        } else {
          setPartialState({
            loading: false,
            error: result.error || 'Email yuborilib bo\'lmadi.',
          });
        }
      } catch (err) {
        console.error('[Auth] Resend email error:', err);
        setPartialState({
          loading: false,
          error: 'Email yuborilib bo\'lmadi. Qayta urinib ko\'ring.',
        });
      }
    },
    [state.email, state.fullName, clearMessages, setPartialState]
  );



  return (
    <>
      {showRoleSelection && (
        <RoleSelectionModal onComplete={() => setShowRoleSelection(false)} />
      )}
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4 py-8">
      {/* Content container */}
      <div className="w-full max-w-md">
        {/* Auth Card */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-8 space-y-6 border border-gray-200 dark:border-slate-700">
          {/* Header */}
          {state.step === 'method' && (
            <div className="space-y-2 text-center">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Qulay Ish
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Kiringanlardan o'tish
              </p>
            </div>
          )}

          {/* Phone Login Section */}
          {state.step === 'phone-enter' && (
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <button
                type="button"
                onClick={goToMethodStep}
                className="flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium text-sm transition"
              >
                <ArrowLeft size={16} /> Orqaga
              </button>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Telefon Raqamingiz
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  Istalgan telefon raqam kiriting
                </p>
                <p className="text-blue-600 dark:text-blue-400 text-xs font-semibold">
                  Keyingi sahifada 111111 kodini kiriting
                </p>
              </div>

              <input
                type="tel"
                value={state.phoneNumber}
                onChange={(e) => {
                  clearMessages();
                  setPartialState({
                    phoneNumber: formatPhoneNumber(e.target.value),
                  });
                }}
                placeholder="+998 XX XXX XXXX"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                disabled={state.loading}
                autoComplete="tel"
              />

              <button
                type="submit"
                disabled={state.loading || !state.phoneNumber}
                className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200 flex items-center justify-center gap-2"
              >
                {state.loading ? (
                  <>
                    <Loader size={18} className="animate-spin" /> Yuborilmoqda...
                  </>
                ) : (
                  <>
                    <Phone size={18} /> SMS Kod Yuborish
                  </>
                )}
              </button>
            </form>
          )}

          {/* Phone Verify Section */}
          {state.step === 'phone-verify' && (
            <form onSubmit={handlePhoneVerify} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setPartialState({ step: 'phone-enter', code: '' });
                }}
                className="flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium text-sm transition"
              >
                <ArrowLeft size={16} /> Orqaga
              </button>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  SMS Kodni Kiriting
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  {state.phoneNumber} raqamiga yuborildi
                </p>
                <p className="text-blue-600 dark:text-blue-400 text-xs font-semibold">
                  Demo rejim: 111111 ni kiriting
                </p>
              </div>

              <input
                type="text"
                value={state.code}
                onChange={(e) => {
                  clearMessages();
                  setPartialState({
                    code: e.target.value.replace(/\D/g, '').slice(0, 6),
                  });
                }}
                placeholder="000000"
                maxLength={6}
                className="w-full px-4 py-4 text-center text-3xl font-bold tracking-widest border-2 border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                disabled={state.loading}
                inputMode="numeric"
              />

              <button
                type="submit"
                disabled={state.loading || state.code.length < 6}
                className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200 flex items-center justify-center gap-2"
              >
                {state.loading ? (
                  <>
                    <Loader size={18} className="animate-spin" /> Tekshirilmoqda...
                  </>
                ) : (
                  <>
                    <CheckCircle size={18} /> Tekshirish
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResendPhone}
                disabled={resendTimer > 0 || state.loading}
                className="w-full text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 disabled:text-gray-400 dark:disabled:text-gray-500 font-medium py-2 transition text-sm"
              >
                {resendTimer > 0
                  ? `Qayta yuborish (${resendTimer}s)`
                  : 'Kodni qayta yuborish'}
              </button>
            </form>
          )}

          {/* Email Section */}
          {state.step === 'email-enter' && (
            <form onSubmit={handleEmailSend} className="space-y-4">
              <button
                type="button"
                onClick={goToMethodStep}
                className="flex items-center gap-2 text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 font-medium text-sm transition"
              >
                <ArrowLeft size={16} /> Orqaga
              </button>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Email va Ismni Kiriting
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  Tasdiqlash kodi emailingizga yuboriladi
                </p>
              </div>

              <input
                type="text"
                value={state.fullName}
                onChange={(e) => {
                  clearMessages();
                  setPartialState({ fullName: e.target.value });
                }}
                placeholder="To'liq ismingiz"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent outline-none transition bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                disabled={state.loading}
              />

              <input
                type="email"
                value={state.email}
                onChange={(e) => {
                  clearMessages();
                  setPartialState({ email: e.target.value });
                }}
                placeholder="email@example.com"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent outline-none transition bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                disabled={state.loading}
                autoComplete="email"
              />

              <button
                type="submit"
                disabled={state.loading || !state.email || !state.fullName}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200 flex items-center justify-center gap-2"
              >
                {state.loading ? (
                  <>
                    <Loader size={18} className="animate-spin" /> Yuborilmoqda...
                  </>
                ) : (
                  <>
                    <Mail size={18} /> Kod Yuborish
                  </>
                )}
              </button>
            </form>
          )}

          {/* Email Verify Section */}
          {state.step === 'email-verify' && (
            <div className="space-y-4 text-center">
              <button
                type="button"
                onClick={goToMethodStep}
                className="flex items-center gap-2 text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 font-medium text-sm transition"
              >
                <ArrowLeft size={16} /> Orqaga
              </button>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Email Link Tekshirilmoqda
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  Emailingizga yuborilgan linkni tekshiring
                </p>
              </div>

              <button
                type="button"
                onClick={handleResendEmail}
                disabled={resendTimer > 0 || state.loading}
                className="w-full text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 disabled:text-gray-400 dark:disabled:text-gray-500 font-medium py-2 transition text-sm"
              >
                {resendTimer > 0
                  ? `Qayta yuborish (${resendTimer}s)`
                  : 'Linkni qayta yuborish'}
              </button>
            </div>
          )}

          {/* Method Selection */}
          {state.step === 'method' && (
            <div className="space-y-3">
              <button
                onClick={() => {
                  clearMessages();
                  setPartialState({ step: 'phone-enter' });
                }}
                className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 rounded-lg transition duration-200 flex items-center justify-center gap-2"
              >
                <Phone size={18} /> Telefon bilan kirish
              </button>

              <button
                onClick={() => {
                  clearMessages();
                  setPartialState({ step: 'email-enter' });
                }}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-lg transition duration-200 flex items-center justify-center gap-2"
              >
                <Mail size={18} /> Email bilan kirish
              </button>
            </div>
          )}

          {/* Error Message */}
          {state.error && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4 flex gap-3">
              <AlertCircle size={20} className="text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-red-800 dark:text-red-200 text-sm whitespace-pre-wrap">{state.error}</p>
            </div>
          )}

          {/* Success Message */}
          {state.success && (
            <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-4 flex gap-3">
              <CheckCircle size={20} className="text-green-600 dark:text-green-400 flex-shrink-0" />
              <p className="text-green-800 dark:text-green-200 text-sm">{state.success}</p>
            </div>
          )}


        </div>

        {/* reCAPTCHA Container - Outside card */}
        <div
          id={RECAPTCHA_CONTAINER_ID}
          ref={recaptchaContainerRef}
          className="mt-4 flex justify-center"
        />
      </div>
      </div>
    </>
  );
}

export default AuthPage;
