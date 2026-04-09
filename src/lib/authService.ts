import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export interface AuthResult {
  success: boolean;
  error?: string;
  needsRoleSelection?: boolean;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  role: 'worker' | 'employer' | 'admin' | 'super_admin';
  region: string;
  district?: string;
  neighborhood?: string;
  bio?: string;
  skills?: string[];
  isVerified?: boolean;
  verificationStatus?: 'none' | 'pending' | 'verified' | 'rejected';
  rating?: number;
  reviewCount?: number;
  completedJobs?: number;
  createdAt?: any;
  updatedAt?: any;
  lastActive?: any;
}

const EMAIL_STORAGE_KEY = 'qulayish_email_for_signin';
const NAME_STORAGE_KEY = 'qulayish_name_for_signin';
const PHONE_SESSION_KEY = 'qulayish_phone_session';

let phoneConfirmationResult: ConfirmationResult | null = null;
let phoneConfirmationTimestamp: number | null = null;

declare global {
  interface Window {
    grecaptcha?: {
      reset: (widgetId?: number) => void;
    };
  }
}

function normalizePhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('998')) {
    return `+${digits}`;
  }

  if (digits.startsWith('9') && digits.length === 9) {
    return `+998${digits}`;
  }

  if (digits.startsWith('8') && digits.length === 12) {
    return `+9${digits}`;
  }

  return phone.startsWith('+') ? phone : `+${digits}`;
}

function mapFirebaseError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  const message = (error as { message?: string })?.message ?? '';

  console.error('[Auth Error]', { code, message, error });

  switch (code) {
    case 'auth/operation-not-allowed':
      return "Firebase Phone Authentication yoqilmagan. Firebase Console > Authentication > Sign-in method > Phone ni yoqing.";
    case 'auth/invalid-phone-number':
      return "Telefon raqam noto'g'ri formatda. +998XXXXXXXXX ko'rinishida kiriting.";
    case 'auth/too-many-requests':
      return "Juda ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring.";
    case 'auth/quota-exceeded':
      return "SMS limiti tugagan. Keyinroq qayta urinib ko'ring.";
    case 'auth/code-expired':
      return "Tasdiqlash kodi eskirib qolgan. Yangi kod so'rang.";
    case 'auth/invalid-verification-code':
      return "Tasdiqlash kodi noto'g'ri. 6 ta raqamni to'g'ri kiriting.";
    case 'auth/missing-verification-code':
      return "Tasdiqlash kodini kiriting.";
    case 'auth/captcha-check-failed':
      return "reCAPTCHA tekshiruvi muvaffaqiyatsiz tugadi. Qayta urinib ko'ring.";
    case 'auth/popup-closed-by-user':
      return 'Google oynasi yopib yuborildi.';
    case 'auth/popup-blocked':
      return 'Brauzer popup oynani blokladi.';
    case 'auth/unauthorized-domain':
      return "Domain ruxsat etilmagan. Firebase Console da localhost ni authorized domains ga qo'shing.";
    case 'auth/invalid-email':
      return "Email manzili noto'g'ri.";
    case 'auth/email-already-in-use':
      return "Bu email allaqachon ro'yxatdan o'tgan.";
    case 'auth/weak-password':
      return 'Parol juda oson. Kamida 6 ta belgi kiriting.';
    case 'auth/user-not-found':
      return "Foydalanuvchi topilmadi.";
    case 'auth/wrong-password':
      return "Parol noto'g'ri.";
    case 'auth/invalid-credential':
      return "Email yoki parol noto'g'ri. Qayta urinib ko'ring.";
    case 'auth/user-disabled':
      return 'Bu akkaunt bloklangan.';
    case 'auth/argument-error':
      return "Autentifikatsiya parametrlari noto'g'ri.";
    case 'auth/network-request-failed':
      return "Tarmoq xatosi. Internetni tekshiring.";
    case 'auth/invalid-app-credential':
      return "Firebase sozlamalari noto'g'ri.";
    case 'auth/internal-error':
      return "Firebase xatosi. Keyinroq qayta urinib ko'ring.";
    default:
      return message || "Autentifikatsiya xatosi. Qayta urinib ko'ring.";
  }
}

export async function checkProfileExists(uid: string): Promise<boolean> {
  const profileRef = doc(db, 'profiles', uid);
  const profileSnap = await getDoc(profileRef);
  return profileSnap.exists();
}

export async function createProfileWithRole(
  user: User,
  role: 'worker' | 'employer',
  fullName?: string
): Promise<void> {
  const profileRef = doc(db, 'profiles', user.uid);
  
  const resolvedFullName =
    fullName?.trim() ||
    user.displayName ||
    user.phoneNumber ||
    user.email?.split('@')[0] ||
    'User';

  await setDoc(profileRef, {
    uid: user.uid,
    fullName: resolvedFullName,
    email: user.email || '',
    phoneNumber: user.phoneNumber || '',
    role,
    region: 'Samarqand',
    district: '',
    neighborhood: '',
    bio: '',
    skills: [],
    isVerified: false,
    verificationStatus: 'none',
    rating: 0,
    reviewCount: 0,
    completedJobs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });
}

async function updateExistingProfile(user: User): Promise<void> {
  const profileRef = doc(db, 'profiles', user.uid);
  await setDoc(
    profileRef,
    {
      email: user.email || '',
      phoneNumber: user.phoneNumber || '',
      updatedAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    },
    { merge: true }
  );
}

export const authService = {
  normalizePhoneNumber,
  checkProfileExists,
  createProfileWithRole,

  async sendPhoneOTP(phoneNumber: string, verifier: RecaptchaVerifier): Promise<AuthResult> {
    try {
      // DEMO MODE: Skip real SMS, just save phone number for demo verification
      const normalizedPhone = normalizePhoneNumber(phoneNumber);

      if (!normalizedPhone.startsWith('+998') || normalizedPhone.replace(/\D/g, '').length !== 12) {
        return {
          success: false,
          error: "Telefon raqam noto'g'ri formatda: +998XXXXXXXXX",
        };
      }

      console.log('[DEMO MODE] Phone number saved for verification:', normalizedPhone);

      // Save phone number to session for demo verification
      sessionStorage.setItem(
        PHONE_SESSION_KEY,
        JSON.stringify({
          phoneNumber: normalizedPhone,
          timestamp: Date.now(),
        })
      );

      return { success: true };
    } catch (error) {
      console.error('[Phone Auth Send Error]', error);
      sessionStorage.removeItem(PHONE_SESSION_KEY);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async verifyPhoneOTP(code: string): Promise<AuthResult> {
    try {
      // Get phone number from session
      const sessionData = sessionStorage.getItem(PHONE_SESSION_KEY);
      if (!sessionData) {
        return {
          success: false,
          error: 'SMS kodi topilmadi. Avval SMS kod yuboring.',
        };
      }
      
      const { phoneNumber, timestamp } = JSON.parse(sessionData);
      
      // Check session timeout (10 minutes)
      if (Date.now() - timestamp > 10 * 60 * 1000) {
        sessionStorage.removeItem(PHONE_SESSION_KEY);
        return {
          success: false,
          error: "Sessiya muddati tugadi. Yangi kod so'rang.",
        };
      }

      // DEMO MODE: Accept 111111 as universal OTP
      if (code === '111111') {
        console.log('[DEMO MODE] Universal OTP accepted for:', phoneNumber);
        
        // Create or get demo user with this phone number
        const demoEmail = `demo${phoneNumber.replace(/\D/g, '')}@test.com`;
        const demoPassword = '123456';
        
        try {
          // Try to sign in with existing demo account
          const result = await signInWithEmailAndPassword(auth, demoEmail, demoPassword);
          
          const profileExists = await checkProfileExists(result.user.uid);
          
          sessionStorage.removeItem(PHONE_SESSION_KEY);
          
          if (!profileExists) {
            return { success: true, needsRoleSelection: true };
          }
          
          await updateExistingProfile(result.user);
          return { success: true, needsRoleSelection: false };
        } catch (error: any) {
          // If user doesn't exist, create new demo account
          if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
            await createUserWithEmailAndPassword(auth, demoEmail, demoPassword);
            
            sessionStorage.removeItem(PHONE_SESSION_KEY);
            
            return { success: true, needsRoleSelection: true };
          }
          throw error;
        }
      }
      
      // Invalid OTP
      return {
        success: false,
        error: "Tasdiqlash kodi noto'g'ri. Demo rejimda 111111 kiriting.",
      };
    } catch (error) {
      console.error('[Phone Auth Verify Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async sendEmailLink(email: string, fullName: string): Promise<AuthResult> {
    try {
      const actionCodeSettings = {
        url: `${window.location.origin}/auth`,
        handleCodeInApp: true,
      };

      await sendSignInLinkToEmail(auth, email, actionCodeSettings);

      window.localStorage.setItem(EMAIL_STORAGE_KEY, email);
      window.localStorage.setItem(NAME_STORAGE_KEY, fullName.trim());

      return { success: true };
    } catch (error) {
      console.error('[Email Auth Send Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async completeEmailLinkSignIn(currentUrl: string): Promise<AuthResult> {
    try {
      if (!isSignInWithEmailLink(auth, currentUrl)) {
        return { success: false, error: 'Bu email kirish linki emas.' };
      }

      const email = window.localStorage.getItem(EMAIL_STORAGE_KEY);
      const fullName = window.localStorage.getItem(NAME_STORAGE_KEY) || '';

      if (!email) {
        return {
          success: false,
          error: "Email topilmadi. Linkni o'sha qurilmada oching yoki qayta yuboring.",
        };
      }

      const result = await signInWithEmailLink(auth, email, currentUrl);
      
      const profileExists = await checkProfileExists(result.user.uid);

      window.localStorage.removeItem(EMAIL_STORAGE_KEY);
      window.localStorage.removeItem(NAME_STORAGE_KEY);

      if (!profileExists) {
        return { success: true, needsRoleSelection: true };
      }

      await updateExistingProfile(result.user);
      return { success: true, needsRoleSelection: false };
    } catch (error) {
      console.error('[Email Link Sign In Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async demoSignIn(role: string): Promise<AuthResult> {
    try {
      const demoUserMap: Record<string, { email: string; password: string; fullName: string }> = {
        worker: { email: 'worker@test.com', password: '123456', fullName: 'Demo Worker' },
        employer: { email: 'employer@test.com', password: '123456', fullName: 'Demo Employer' },
        admin: { email: 'admin@test.com', password: '123456', fullName: 'Demo Admin' },
        super_admin: { email: 'superadmin@test.com', password: '123456', fullName: 'Demo Super Admin' },
      };

      const normalizedRole = role
        .toLowerCase()
        .replace('super admin', 'super_admin')
        .replace(/\s+/g, '_') as 'worker' | 'employer' | 'admin' | 'super_admin';

      const credentials = demoUserMap[normalizedRole];

      if (!credentials) {
        throw new Error(`Unknown demo role: ${role}`);
      }

      let result;
      try {
        result = await signInWithEmailAndPassword(auth, credentials.email, credentials.password);
      } catch (signInError: any) {
        // Account mavjud emas — yangi yaratamiz
        if (signInError.code === 'auth/user-not-found' || signInError.code === 'auth/invalid-credential') {
          result = await createUserWithEmailAndPassword(auth, credentials.email, credentials.password);
        } else {
          throw signInError;
        }
      }

      if (result.user) {
        const profileExists = await checkProfileExists(result.user.uid);

        if (!profileExists) {
          await setDoc(doc(db, 'profiles', result.user.uid), {
            uid: result.user.uid,
            fullName: credentials.fullName,
            email: credentials.email,
            phoneNumber: '',
            role: normalizedRole,
            region: 'Samarqand',
            district: '',
            neighborhood: '',
            bio: '',
            skills: [],
            isVerified: true,
            verificationStatus: 'verified',
            rating: 0,
            reviewCount: 0,
            completedJobs: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            lastActive: serverTimestamp(),
          });
        } else {
          await updateExistingProfile(result.user);
        }
      }

      return { success: true, needsRoleSelection: false };
    } catch (error) {
      console.error('[Demo Auth Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async superAdminSignIn(email: string, password: string): Promise<AuthResult> {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      
      if (result.user) {
        const profileRef = doc(db, 'profiles', result.user.uid);
        const profileSnap = await getDoc(profileRef);
        
        if (!profileSnap.exists() || profileSnap.data()?.role !== 'super_admin') {
          await auth.signOut();
          return {
            success: false,
            error: 'Super Admin hisobi topilmadi. Faqat super admin kirishi mumkin.',
          };
        }

        await updateExistingProfile(result.user);
      }

      return { success: true, needsRoleSelection: false };
    } catch (error) {
      console.error('[Super Admin Auth Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  async signInWithGoogle(): Promise<AuthResult> {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      
      const profileExists = await checkProfileExists(result.user.uid);

      if (!profileExists) {
        return { success: true, needsRoleSelection: true };
      }

      await updateExistingProfile(result.user);
      return { success: true, needsRoleSelection: false };
    } catch (error) {
      console.error('[Google Auth Error]', error);

      return {
        success: false,
        error: mapFirebaseError(error),
      };
    }
  },

  clearPhoneSession(): void {
    phoneConfirmationResult = null;
    phoneConfirmationTimestamp = null;
    sessionStorage.removeItem(PHONE_SESSION_KEY);
  },
};
