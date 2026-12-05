import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import AppLayout from './layouts/AppLayout';
import ToastContainer from './components/common/ToastContainer';

// Public & Auth
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';

// User Role Pages
import DashboardPage from './pages/DashboardPage';
import CvAnalyzerPage from './pages/CvAnalyzerPage';
import InterviewPage from './pages/InterviewPage';
import HistoryPage from './pages/HistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import RecommendationsPage from './pages/RecommendationsPage';
import ProfilePage from './pages/ProfilePage';

// Company Role Pages
import CompanyDashboardPage from './pages/company/CompanyDashboardPage';
import CompanyProfilePage from './pages/company/CompanyProfilePage';
import CompanyJobsPage from './pages/company/CompanyJobsPage';
import CompanyApplicantsPage from './pages/company/CompanyApplicantsPage';
import CompanyCvScreeningPage from './pages/company/CompanyCvScreeningPage';
import CompanyInterviewsPage from './pages/company/CompanyInterviewsPage';
import CompanyComparisonPage from './pages/company/CompanyComparisonPage';
import CompanyReportsPage from './pages/company/CompanyReportsPage';
import CompanySettingsPage from './pages/company/CompanySettingsPage';

function MainRouter() {
  const { user, authLoading } = useApp();

  // Public navigation state ('landing' | 'auth')
  const [publicView, setPublicView] = useState('landing');
  const [authConfig, setAuthConfig] = useState({ mode: 'login', role: 'user' });

  // Authenticated route state
  const [route, setRoute] = useState('dashboard');
  const [preselectedJob, setPreselectedJob] = useState(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [selectedApplicantId, setSelectedApplicantId] = useState(null);

  // Sync default dashboard route whenever logged-in user role changes
  useEffect(() => {
    if (user?.role === 'company') {
      setRoute((prev) => (prev.startsWith('company-') ? prev : 'company-dashboard'));
    } else if (user?.role === 'user') {
      setRoute((prev) => (prev.startsWith('company-') ? 'dashboard' : prev));
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] text-sm font-semibold text-slate-500">
        Memuat AI Recruitment...
      </div>
    );
  }

  // 1. PUBLIC LANDING & AUTH VIEWS (Public Landing Page is ALWAYS shown first!)
  if (!user) {
    if (publicView === 'auth') {
      return (
        <>
          <AuthPage
            initialMode={authConfig.mode}
            initialRole={authConfig.role}
            onBackToLanding={() => setPublicView('landing')}
            onSuccess={(loggedInUser) => {
              setPublicView('landing');
              setRoute(loggedInUser.role === 'company' ? 'company-dashboard' : 'dashboard');
            }}
          />
          <ToastContainer />
        </>
      );
    }

    return (
      <>
        <LandingPage
          onOpenAuth={(mode = 'login', role = 'user') => {
            setAuthConfig({ mode, role });
            setPublicView('auth');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <ToastContainer />
      </>
    );
  }

  const handleNavigate = (nextRoute) => {
    if (nextRoute !== 'interview') setPreselectedJob(null);
    if (nextRoute !== 'history') setSelectedHistoryId(null);
    if (nextRoute !== 'company-applicants') setSelectedApplicantId(null);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 2. COMPANY ROLE DASHBOARD & MODULES
  if (user.role === 'company') {
    const openApplicantDetail = (appId) => {
      setSelectedApplicantId(appId);
      setRoute('company-applicants');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
      <AppLayout activeRoute={route} onNavigate={handleNavigate}>
        {route === 'company-dashboard' && (
          <CompanyDashboardPage onNavigate={handleNavigate} onOpenApplicant={openApplicantDetail} />
        )}
        {route === 'company-profile' && <CompanyProfilePage />}
        {route === 'company-jobs' && <CompanyJobsPage />}
        {route === 'company-applicants' && (
          <CompanyApplicantsPage
            selectedAppId={selectedApplicantId}
            onSelectApp={setSelectedApplicantId}
          />
        )}
        {route === 'company-cv-screening' && (
          <CompanyCvScreeningPage onOpenApplicant={openApplicantDetail} />
        )}
        {route === 'company-interviews' && (
          <CompanyInterviewsPage onOpenApplicant={openApplicantDetail} />
        )}
        {route === 'company-comparison' && (
          <CompanyComparisonPage onOpenApplicant={openApplicantDetail} />
        )}
        {route === 'company-reports' && <CompanyReportsPage />}
        {route === 'company-settings' && <CompanySettingsPage />}
        <ToastContainer />
      </AppLayout>
    );
  }

  // 3. USER (JOB SEEKER) ROLE DASHBOARD & MODULES
  return (
    <AppLayout activeRoute={route} onNavigate={handleNavigate}>
      {route === 'dashboard' && (
        <DashboardPage
          onNavigate={handleNavigate}
          onApplyJob={(job) => {
            setPreselectedJob(job);
            setRoute('interview');
          }}
          onOpenInterviewDetail={(intId) => {
            setSelectedHistoryId(intId);
            setRoute('history');
          }}
        />
      )}
      {route === 'cv-analyzer' && <CvAnalyzerPage />}
      {route === 'interview' && (
        <InterviewPage
          preselectedJob={preselectedJob}
          onInterviewFinished={(intId) => {
            setSelectedHistoryId(intId);
            setRoute('history');
          }}
        />
      )}
      {route === 'history' && (
        <HistoryPage
          selectedDetailId={selectedHistoryId}
          onSelectDetail={setSelectedHistoryId}
          onStartInterview={() => handleNavigate('interview')}
        />
      )}
      {route === 'analytics' && (
        <AnalyticsPage onStartInterview={() => handleNavigate('interview')} />
      )}
      {route === 'learning' && (
        <RecommendationsPage onStartInterview={() => handleNavigate('interview')} />
      )}
      {route === 'profile' && <ProfilePage />}
      <ToastContainer />
    </AppLayout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
