import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Analytics } from '@vercel/analytics/react';
import { supabase, ensureUserProfile, type Profile } from './supabase';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';

const isNativePlatform = Capacitor.isNativePlatform();

function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Get initial session on mount
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      if (initialSession?.user) {
        syncProfile(initialSession.user);
      } else {
        setLoading(false);
      }
    });

    // 2. Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_, currentSession) => {
      setSession(currentSession);
      if (currentSession?.user) {
        await syncProfile(currentSession.user);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    // 3. Handle OAuth deep-link callbacks in native Capacitor apps
    const urlListenerPromise = isNativePlatform
      ? CapApp.addListener('appUrlOpen', async ({ url }) => {
          if (!url.startsWith('com.loanmanager.app://auth/callback')) return;

          await Browser.close().catch(() => {});

          try {
            const parsedUrl = new URL(url);
            const code = parsedUrl.searchParams.get('code');

            if (code) {
              await supabase.auth.exchangeCodeForSession(code);
              return;
            }

            const hashParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ''));
            const accessToken = hashParams.get('access_token');
            const refreshToken = hashParams.get('refresh_token');

            if (accessToken && refreshToken) {
              await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
            }
          } catch (err) {
            console.error('Error handling OAuth deep link:', err);
          }
        })
      : null;

    return () => {
      subscription.unsubscribe();
      urlListenerPromise?.then((listener) => listener.remove());
    };
  }, []);

  // Helper to fetch/create profile
  const syncProfile = async (user: any) => {
    try {
      setLoading(true);
      // Ensure the profile exists in the database
      const userProfile = await ensureUserProfile(user.id, user.user_metadata, user.email);
      setProfile(userProfile);
    } catch (err) {
      console.error('Error syncing profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setProfile(null);
  };

  if (loading) {
    return (
      <>
        <div style={styles.loadingScreen}>
          <div className="ambient-bg">
            <div className="ambient-blob-1"></div>
            <div className="ambient-blob-2"></div>
          </div>
          <div style={styles.loaderContainer}>
            <div style={styles.spinner}></div>
            <p style={styles.loadingText}>Initializing secure authentication...</p>
          </div>
        </div>
        <Analytics />
      </>
    );
  }

  // 1. If authenticated, show dashboard
  if (session?.user) {
    return (
      <>
        <Dashboard 
          user={session.user} 
          profile={profile} 
          onLogout={handleLogout} 
          onProfileUpdated={(updatedProfile) => setProfile(updatedProfile)}
        />
        <Analytics />
      </>
    );
  }

  // 2. Otherwise, show login screen
  return (
    <>
      <Login />
      <Analytics />
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  loadingScreen: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: '#05060f',
    color: '#fff',
  },
  loaderContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1rem',
  },
  spinner: {
    width: '40px',
    height: '40px',
    border: '3px solid rgba(99, 102, 241, 0.1)',
    borderTop: '3px solid #6366f1',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    fontSize: '0.95rem',
    color: '#94a3b8',
    fontFamily: 'var(--font-heading)',
    fontWeight: '500',
  },
};

export default App;
