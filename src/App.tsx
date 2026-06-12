import React, { useState, useEffect } from 'react';
import { 
  getUserProfile, 
  saveUserProfile, 
  getBrandingConfig, 
  initializeDatabase,
  getStoredChapters,
  getStoredQuestions
} from './utils/storage';
import { UserProfile, BrandingConfig, ChapterVideo, Exam } from './types';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Hero from './components/Hero';
import Features from './components/Features';
import Onboarding from './components/Onboarding';
import Dashboard from './components/Dashboard';
import PracticeSession from './components/PracticeSession';
import DoubtSupport from './components/DoubtSupport';
import Mentorship from './components/Mentorship';
import Subscription from './components/Subscription';
import AdminPanel from './components/AdminPanel';
import LoginModal from './components/LoginModal';
import { Play, X, Sparkles, BookOpen, Clock, Layers, Database, ShieldAlert, Terminal, Activity } from 'lucide-react';

import { auth } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

export default function App() {
  // Database Initialized flag
  useEffect(() => {
    initializeDatabase();
  }, []);

  // Application Global States
  const [user, setUser] = useState<UserProfile>(() => getUserProfile());
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [postgresUserFound, setPostgresUserFound] = useState<'Checking' | 'Found' | 'Not Found' | 'Offline' | 'Logged Out'>('Checking');
  const [firebaseInitialized, setFirebaseInitialized] = useState<boolean>(false);
  const [showDebugPanel, setShowDebugPanel] = useState<boolean>(true);

  // Check if Firebase Auth is initialized
  useEffect(() => {
    if (auth && auth.app) {
      setFirebaseInitialized(true);
    }
  }, []);

  // Listen to Firebase Auth state change and handle session persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("onAuthStateChanged triggered:", firebaseUser ? `UID: ${firebaseUser.uid}` : "Logged-out");
      try {
        if (firebaseUser) {
          setPostgresUserFound('Checking');
          const token = await firebaseUser.getIdToken();
          
          // Request user profile from database
          const res = await fetch('/api/users/me', {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          
          if (res.ok) {
            const data = await res.json();
            if (data && data.user) {
              const dbUser = data.user;
              const syncedProfile: UserProfile = {
                name: dbUser.name || firebaseUser.displayName || 'Student',
                targetExam: dbUser.targetExam || 'JEE',
                academicLevel: dbUser.classLevel || 'Class 12',
                role: dbUser.plan === 'Admin' ? 'Admin' : 'Student',
                isPremium: dbUser.plan === 'Premium' || dbUser.plan === 'Admin',
                avatarUrl: firebaseUser.photoURL || undefined,
                firebaseUid: firebaseUser.uid,
                email: firebaseUser.email || undefined
              };
              setUser(syncedProfile);
              saveUserProfile(syncedProfile);
              setPostgresUserFound('Found');
            } else {
              setPostgresUserFound('Not Found');
            }
          } else {
            // Unregistered in SQL, let's sync/register them
            console.log("User not found in SQL database, triggering automated sync registration...");
            const syncRes = await fetch('/api/users/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                targetExam: user.targetExam || 'JEE',
                academicLevel: user.academicLevel || 'Class 12',
                name: firebaseUser.displayName || 'Student',
                email: firebaseUser.email
              })
            });
            if (syncRes.ok) {
              const syncData = await syncRes.json();
              if (syncData && syncData.user) {
                const dbUser = syncData.user;
                const syncedProfile: UserProfile = {
                  name: dbUser.name || firebaseUser.displayName || 'Student',
                  targetExam: dbUser.targetExam || 'JEE',
                  academicLevel: dbUser.classLevel || 'Class 12',
                  role: dbUser.plan === 'Admin' ? 'Admin' : 'Student',
                  isPremium: dbUser.plan === 'Premium' || dbUser.plan === 'Admin',
                  avatarUrl: firebaseUser.photoURL || undefined,
                  firebaseUid: firebaseUser.uid,
                  email: firebaseUser.email || undefined
                };
                setUser(syncedProfile);
                saveUserProfile(syncedProfile);
                setPostgresUserFound('Found');
              } else {
                setPostgresUserFound('Not Found');
              }
            } else {
              setPostgresUserFound('Not Found');
            }
          }
        } else {
          // Logged out
          setPostgresUserFound('Logged Out');
          const guest = getUserProfile();
          if (guest.firebaseUid) {
            // If the profile had a firebaseUid, it was a logged-in user who logged out
            const resetGuest: UserProfile = {
              name: 'Advitiya Kumar',
              targetExam: 'JEE',
              academicLevel: 'Class 12',
              role: 'Student',
              isPremium: false,
              avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'
            };
            setUser(resetGuest);
            saveUserProfile(resetGuest);
          }
        }
      } catch (authErr) {
        console.error('Error syncing auth profile:', authErr);
        setPostgresUserFound('Offline');
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const [branding, setBranding] = useState<BrandingConfig>(() => getBrandingConfig());
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Practice state
  const [activeChapterIdForPractice, setActiveChapterIdForPractice] = useState<string | null>(null);
  const [loginGatewayChapterId, setLoginGatewayChapterId] = useState<string | null>(null);

  // Onboarding Exam deep path CTA trigger
  const [onboardExamDeepPath, setOnboardExamDeepPath] = useState<Exam | null>(null);

  // Concept Streaming Video state (YouTube Embed overlays)
  const [activePlayVideo, setActivePlayVideo] = useState<ChapterVideo | null>(null);

  // Sync dark mode style class attributes on change
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Sync dynamic database reloads
  const refreshUserProfileState = () => {
    setUser(getUserProfile());
  };

  const refreshBrandingState = () => {
    setBranding(getBrandingConfig());
  };

  // Toggle user permissions roles dynamically for rapid testing
  const handleToggleUserRole = () => {
    const nextRole = user.role === 'Admin' ? 'Student' : 'Admin';
    const updated: UserProfile = {
      ...user,
      role: nextRole
    };
    saveUserProfile(updated);
    setUser(updated);
  };

  // Switch dark mode values
  const handleToggleDarkMode = () => {
    setDarkMode(prev => !prev);
  };

  // On onboarding Chapter node card click
  const handleStartChapterPractice = (chapterId: string) => {
    setLoginGatewayChapterId(chapterId);
  };

  // Watch one-shot video inside frame popup
  const handleLaunchConceptVideo = (video: ChapterVideo) => {
    setActivePlayVideo(video);
  };

  // Initializing CTA actions on Home Screen hero
  const handleLaunchDirectExamPath = (selectedExam: Exam) => {
    setOnboardExamDeepPath(selectedExam);
    setCurrentTab('practice-onboarding');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center font-sans space-y-4">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-14 h-14">
            <div className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-slate-850"></div>
            <div className="absolute inset-0 rounded-full border-4 border-t-red-600 animate-spin"></div>
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase animate-pulse">
            Verifying Student Session & Syncing Database...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors duration-300">
      
      {/* Dynamic branding styled top sticky Navbar banner */}
      <Navbar 
        user={user}
        branding={branding}
        currentTab={currentTab}
        onChangeTab={(tab) => {
          setCurrentTab(tab);
          // Clear active session pointers if they switch away
          if (tab !== 'practice-session') {
            setActiveChapterIdForPractice(null);
            setOnboardExamDeepPath(null);
          }
        }}
        onToggleUserRole={handleToggleUserRole}
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
      />

      {/* Main active views panels route router */}
      <main className="flex-grow">
        
        {/* HOMEPAGE VIEW (Combining Hero CTR and pre-organized SaaS Features list) */}
        {currentTab === 'home' && (
          <div className="space-y-12 pb-16 animate-fade-in">
            <Hero 
              branding={branding} 
              onInitiateExam={handleLaunchDirectExamPath} 
            />
            
            {/* Features section displaying six visual bento points */}
            <div className="max-w-7xl mx-auto px-4">
              <div className="text-center max-w-xl mx-auto space-y-2 mb-10">
                <span className="text-[10px] bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-400 font-extrabold px-3 py-1 rounded-full uppercase tracking-wider font-poppins">
                  🚀 APNE TICKET TO COLLEGE PAYEIN
                </span>
                <h3 className="text-3xl font-extrabold font-poppins text-slate-900 dark:text-white tracking-tight">
                  Study Yatra Special Features
                </h3>
                <p className="text-xs text-slate-400 leading-normal">
                  Chalo padhai ko aur easy banayein. Simple concept notes se lekar live mentorship panels tak, sab kuch preinstalled hai hamesha ke liye.
                </p>
              </div>

              <Features 
                onSelectFeature={(featureTab) => {
                  if (featureTab === 'videos' || featureTab === 'concepts' || featureTab === 'pyqs') {
                    setCurrentTab('practice-onboarding');
                  } else if (featureTab === 'doubts') {
                    setCurrentTab('doubt-support');
                  } else if (featureTab === 'mentorship') {
                    setCurrentTab('mentorship');
                  }
                }} 
              />
            </div>
          </div>
        )}

        {/* PRACTICE MULTI-STEP ONBOARDING GRID */}
        {currentTab === 'practice-onboarding' && (
          <div className="animate-fade-in">
            <Onboarding 
              initialExam={onboardExamDeepPath}
              onSelectChapter={handleStartChapterPractice}
              onLaunchVideo={handleLaunchConceptVideo}
              branding={branding}
            />
          </div>
        )}

        {/* ACTIVE CLASSROOM TESTING FRAME AREA WORKSPACE */}
        {currentTab === 'practice-session' && activeChapterIdForPractice && (
          <div className="animate-fade-in">
            <PracticeSession 
              chapterId={activeChapterIdForPractice}
              onExit={() => {
                setActiveChapterIdForPractice(null);
                setOnboardExamDeepPath(null);
                setCurrentTab('dashboard'); // take them to dashboard stats on exit so they see results live!
              }}
            />
          </div>
        )}

        {/* SELF HEATMAP CONSISTENCY TRACKER DASHBOARD */}
        {currentTab === 'dashboard' && (
          <div className="animate-fade-in">
            <Dashboard 
              user={user}
              onChangeTab={setCurrentTab}
              onEditProfile={() => {
                setOnboardExamDeepPath(null);
                setCurrentTab('practice-onboarding');
              }}
              onUpdateProfile={refreshUserProfileState}
            />
          </div>
        )}

        {/* DOUBT SUBMIT AND PUBLIC DISCUSSION LOG */}
        {currentTab === 'doubt-support' && (
          <div className="animate-fade-in">
            <DoubtSupport user={user} />
          </div>
        )}

        {/* 1-on-1 LIVE LECTURES SCHEDULER */}
        {currentTab === 'mentorship' && (
          <div className="animate-fade-in">
            <Mentorship user={user} />
          </div>
        )}

        {/* YATRA UNLIMITED CHOOSE PLANS */}
        {currentTab === 'subscription' && (
          <div className="animate-fade-in">
            <Subscription 
              user={user} 
              onUpgradeComplete={refreshUserProfileState} 
            />
          </div>
        )}

        {/* ADVANCED BRANDING AND EXAM CURRICULUM CONTROLLER */}
        {currentTab === 'admin' && (
          <div className="animate-fade-in">
            <AdminPanel 
              user={user} 
              branding={branding} 
              onRefreshBranding={refreshBrandingState}
              onRefreshUser={refreshUserProfileState}
            />
          </div>
        )}

      </main>

      {/* Persistent EdTech Footer banner */}
      <Footer branding={branding} onChangeTab={setCurrentTab} />

      {/* ONE-SHOT CONCEPT VIDEO MODAL STREAM OVERLAY */}
      {activePlayVideo && (
        <div id="video-streaming-player" className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 select-none animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-3xl border border-slate-205 dark:border-slate-800 shadow-premium overflow-hidden text-left font-sans">
            
            {/* Header title */}
            <div className="p-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Play className="h-5 w-5 text-red-500 fill-current" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold font-poppins">{activePlayVideo.title}</h4>
                  <span className="text-[10px] text-slate-400">Classroom One-Shot Webinar Lecture play</span>
                </div>
              </div>
              
              <button 
                onClick={() => setActivePlayVideo(null)}
                className="p-1 px-2.5 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-300 rounded-lg text-xs cursor-pointer font-bold transition-all"
              >
                Close Video [X]
              </button>
            </div>

            {/* Embed video container */}
            <div className="aspect-video w-full bg-black relative">
              <iframe
                id="chapter-youtube-iframe"
                src={activePlayVideo.url}
                title={activePlayVideo.title}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="w-full h-full"
              />
            </div>

            {/* Play overlay tags details */}
            <div className="p-5 space-y-3 bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center space-x-2 text-xs font-semibold">
                <span className="px-2.5 py-0.5 bg-red-105 text-red-600 bg-red-100 rounded uppercase text-[10px]">YouTube Streaming</span>
                <span className="text-slate-400">Chapter Topic Reference:</span>
                <span className="text-blue-600 dark:text-blue-400 font-mono text-[11px] font-bold">{activePlayVideo.chapterId}</span>
              </div>
              <p className="text-[11px] text-slate-450 leading-relaxed">
                Study Yatra brings standard revision series directly to help analyze numerical equations efficiently. Focus on keynotes and solve core chapters PYQs on completion.
              </p>
            </div>

          </div>
        </div>
      )}

      {/* LOGIN MODAL AFTER CLICKING CONTINUE PRACTICE */}
      {loginGatewayChapterId && (
        <LoginModal
          chapterId={loginGatewayChapterId}
          currentUser={user}
          branding={branding}
          onSuccess={(updatedProfile) => {
            setUser(updatedProfile);
            setActiveChapterIdForPractice(loginGatewayChapterId);
            setLoginGatewayChapterId(null);
            setCurrentTab('practice-session');
          }}
          onClose={() => {
            setLoginGatewayChapterId(null);
          }}
        />
      )}
    </div>
  );
}
