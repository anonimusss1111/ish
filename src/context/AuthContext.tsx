import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, User, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Profile } from '../types';

type UserRole = 'worker' | 'employer' | 'admin' | 'super_admin';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  setDemoProfile: (role: UserRole) => void;
  isDemo: boolean;
  userRole: UserRole | null;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Never seed user/profile from localStorage for real Firebase sessions.
  // Demo state is handled separately.
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  // Track whether we are still waiting for the first profile snapshot after a user signs in.
  // This prevents the "no profile → redirect" flash that happens before ensureProfile finishes.
  const profileListenerActiveRef = useRef(false);

  const userRole = useMemo(
    () => (profile?.role as UserRole | null) || null,
    [profile]
  );

  // On mount: restore demo session if it was active, otherwise let Firebase auth drive state.
  useEffect(() => {
    const savedDemo = localStorage.getItem('is_demo') === 'true';
    if (savedDemo) {
      const savedUser = localStorage.getItem('demo_user');
      const savedProfile = localStorage.getItem('demo_profile');
      if (savedUser && savedProfile) {
        setIsDemo(true);
        setUser(JSON.parse(savedUser) as User);
        setProfile(JSON.parse(savedProfile) as Profile);
        setLoading(false);
        return;
      }
      // Stale demo keys without data — clear them
      localStorage.removeItem('is_demo');
      localStorage.removeItem('demo_user');
      localStorage.removeItem('demo_profile');
    }

    // Real Firebase auth listener
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      console.log('[Auth] Firebase user changed:', {
        uid: firebaseUser?.uid,
        phoneNumber: firebaseUser?.phoneNumber,
        email: firebaseUser?.email,
      });

      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        profileListenerActiveRef.current = false;
        return;
      }

      // User is signed in — keep loading=true until profile snapshot arrives
      setUser(firebaseUser);
      setLoading(true);
    });

    return () => unsubscribeAuth();
  }, []);

  // Profile listener — runs whenever the real Firebase user changes
  useEffect(() => {
    if (isDemo || !user) return;

    profileListenerActiveRef.current = true;
    const profileRef = doc(db, 'profiles', user.uid);

    // Timeout: 8 soniyadan keyin hali ham profil yuklanmasa, loading=false qilamiz
    const timeoutId = setTimeout(() => {
      if (profileListenerActiveRef.current) {
        console.warn('[Auth] Profile load timeout for user:', user.uid);
        setLoading(false);
      }
    }, 8000);

    const unsubscribeProfile = onSnapshot(
      profileRef,
      (profileDoc) => {
        if (!profileListenerActiveRef.current) return;
        clearTimeout(timeoutId);

        if (profileDoc.exists()) {
          const profileData = profileDoc.data() as Profile;
          console.log('[Auth] Firestore profile loaded:', profileData);
          setProfile(profileData);
        } else {
          console.warn('[Auth] No Firestore profile found for user:', user.uid);
          setProfile(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('[Auth] Firestore profile fetch error:', error);
        clearTimeout(timeoutId);
        setProfile(null);
        setLoading(false);
      }
    );

    return () => {
      profileListenerActiveRef.current = false;
      clearTimeout(timeoutId);
      unsubscribeProfile();
    };
  }, [user, isDemo]);

  const signOut = async () => {
    profileListenerActiveRef.current = false;
    
    if (isDemo) {
      setIsDemo(false);
      setUser(null);
      setProfile(null);
      setLoading(false);
      localStorage.removeItem('is_demo');
      localStorage.removeItem('demo_user');
      localStorage.removeItem('demo_profile');
      return;
    }
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
    setLoading(false);
  };

  const setDemoProfile = (role: UserRole) => {
    const demoUser = {
      uid: `demo_${role}`,
      email: getEmailForDemoRole(role),
      displayName: `Demo ${capitalizeRole(role)}`,
      phoneNumber: '',
    } as User;

    const demoProfile: Profile = {
      uid: `demo_${role}`,
      fullName: `Demo ${capitalizeRole(role)}`,
      role,
      email: getEmailForDemoRole(role),
      phoneNumber: '',
      region: 'Samarqand',
      district: '',
      neighborhood: '',
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
      isVerified: true,
      verificationStatus: 'verified',
      rating: 0,
      reviewCount: 0,
      completedJobs: 0,
    };

    setIsDemo(true);
    setUser(demoUser);
    setProfile(demoProfile);
    setLoading(false);

    localStorage.setItem('is_demo', 'true');
    localStorage.setItem('demo_user', JSON.stringify(demoUser));
    localStorage.setItem('demo_profile', JSON.stringify(demoProfile));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signOut,
        setDemoProfile,
        isDemo,
        userRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

function getEmailForDemoRole(role: UserRole): string {
  const emailMap: Record<UserRole, string> = {
    worker: 'worker@test.com',
    employer: 'employer@test.com',
    admin: 'admin@test.com',
    super_admin: 'superadmin@test.com',
  };
  return emailMap[role];
}

function capitalizeRole(role: string) {
  return role
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}