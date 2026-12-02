import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabase';
import { friendlyError, throwIf } from './errors';
import type { Profile } from './types';

type SignUpInput = {
  email: string;
  password: string;
  username: string;
  displayName: string;
  city?: string;
};

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  loadingProfile: boolean;
  error: string | null;
  isAdmin: boolean;
  isModerator: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function redirectUrl(path = '/'): string | undefined {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`;
  }
  return undefined;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    setLoadingProfile(true);
    try {
      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) throw new Error(friendlyError(profileError));

      if (!data) {
        // Filet de sécurité : si le trigger de création de profil n'a pas
        // tourné (installation partielle), on crée le profil du membre.
        const { data: created, error: createError } = await supabase
          .from('profiles')
          .insert({ id: userId })
          .select('*')
          .maybeSingle();
        if (createError) throw new Error(friendlyError(createError));
        setProfile((created as Profile) ?? null);
      } else {
        setProfile(data as Profile);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Profil indisponible.');
      setProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setReady(true);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session?.user.id) {
          void loadProfile(data.session.user.id);
        }
        setReady(true);
      })
      .catch(() => {
        if (mounted) setReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user.id) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (authError) throw new Error(friendlyError(authError));
  }, []);

  const signUp = useCallback(async ({ email, password, username, displayName, city }: SignUpInput) => {
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    if (cleanUsername.length < 3) {
      throw new Error('Le nom d’utilisateur doit contenir au moins 3 caractères (lettres, chiffres, . ou _).');
    }
    if (password.length < 8) {
      throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
    }

    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          username: cleanUsername,
          display_name: displayName.trim() || cleanUsername,
          city: city?.trim() || 'Montréal',
        },
        emailRedirectTo: redirectUrl('/'),
      },
    });

    if (authError) throw new Error(friendlyError(authError));
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    const { error: authError } = await supabase.auth.signOut();
    if (authError && !/session/i.test(authError.message)) {
      throw new Error(friendlyError(authError));
    }
    setProfile(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error: authError } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: redirectUrl('/nouveau-mot-de-passe') },
    );
    if (authError) throw new Error(friendlyError(authError));
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (password.length < 8) {
      throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
    }
    const { error: authError } = await supabase.auth.updateUser({ password });
    if (authError) throw new Error(friendlyError(authError));
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user.id) {
      await loadProfile(session.user.id);
    }
  }, [loadProfile, session?.user.id]);

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!session?.user.id) throw new Error('Tu dois être connecté.');
      const { data, error: updateError } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', session.user.id)
        .select('*')
        .maybeSingle();
      if (updateError) throw new Error(friendlyError(updateError));
      if (data) setProfile(data as Profile);
    },
    [session?.user.id],
  );

  const deleteAccount = useCallback(async () => {
    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) throw new Error(friendlyError(rpcError));
    await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      profile,
      loadingProfile,
      error,
      isAdmin: profile?.role === 'admin',
      isModerator: profile?.role === 'admin' || profile?.role === 'moderateur',
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
      updateProfile,
      refreshProfile,
      deleteAccount,
    }),
    [
      ready, session, profile, loadingProfile, error,
      signIn, signUp, signOut, resetPassword, updatePassword,
      updateProfile, refreshProfile, deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans AuthProvider');
  }
  return context;
}

/** Utilitaire : identifiant du membre connecté, sinon exception claire. */
export function useRequireUserId(): () => string {
  const { session } = useAuth();
  return useCallback(() => {
    if (!session?.user.id) throw new Error('Tu dois être connecté pour faire ça.');
    return session.user.id;
  }, [session?.user.id]);
}

export { throwIf };
