import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { BreadcrumbProvider } from './contexts/BreadcrumbContext';
import AppLayout from './layouts/AppLayout';
import ToastContainer from './components/common/ToastContainer';

import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';

import DashboardPage from './pages/DashboardPage';
import CvBuilderPage from './pages/CvBuilderPage';
import CvAnalyzerPage from './pages/CvAnalyzerPage';
import InterviewPage from './pages/InterviewPage';
import HistoryPage from './pages/HistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import RecommendationsPage from './pages/RecommendationsPage';
import ProfilePage from './pages/ProfilePage';

import CompanyDashboardPage from './pages/company/CompanyDashboardPage';
import CompanyProfilePage from './pages/company/CompanyProfilePage';
import CompanyJobsPage from './pages/company/CompanyJobsPage';
import CompanyApplicantsPage from './pages/company/CompanyApplicantsPage';
import CompanyCvScreeningPage from './pages/company/CompanyCvScreeningPage';
import CompanyInterviewsPage from './pages/company/CompanyInterviewsPage';
import CompanyComparisonPage from './pages/company/CompanyComparisonPage';
import CompanyReportsPage from './pages/company/CompanyReportsPage';

function MainRouter() {
  const { user, authLoading } = useApp();

  const [publicView, setPublicView] = useState('landing');
  const [authConfig, setAuthConfig] = useState({ mode: 'login', role: 'user' });

  const [route, setRoute] = useState('dashboard');
  const [preselectedJob, setPreselectedJob] = useState(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [selectedApplicantId, setSelectedApplicantId] = useState(null);

  useEffect(() => {
    if (user?.role === 'company') {
      setRoute((prev) => (prev.startsWith('company-') ? prev : 'company-dashboard'));
    } else if (user?.role === 'user') {
      setRoute((prev) => (prev.startsWith('company-') ? 'dashboard' : prev));
    }
  }, [user]);

  if (authLoading) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg-page)] text-sm font-medium text-[var(--text-secondary)]"
        role="status"
      >
        <div className="w-10 h-10 rounded-full border-3 border-[var(--md-surface-container-highest)] border-t-[var(--md-primary)] animate-spin" aria-hidden="true" />
        <span>Memuat sesi AI Recruitment...</span>
      </div>
    );
  }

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

  if (user.role === 'company') {
    const openApplicantDetail = (appId) => {
      setSelectedApplicantId(appId);
      setRoute('company-applicants');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const companySubBreadcrumb =
      route === 'company-applicants' && selectedApplicantId
        ? {
            fallbackLabel: 'Detail Pelamar',
            onBackToParent: () => setSelectedApplicantId(null),
          }
        : null;

    return (
      <AppLayout
        activeRoute={route}
        onNavigate={handleNavigate}
        subBreadcrumb={companySubBreadcrumb}
      >
        {route === 'company-dashboard' && (
          <CompanyDashboardPage onNavigate={handleNavigate} onOpenApplicant={openApplicantDetail} />
        )}
        {(route === 'company-profile' || route === 'company-settings') && (
          <CompanyProfilePage onNavigate={handleNavigate} />
        )}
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
        <ToastContainer />
      </AppLayout>
    );
  }

  const userSubBreadcrumb =
    route === 'history' && selectedHistoryId
      ? {
          fallbackLabel: 'Detail Evaluasi',
          onBackToParent: () => setSelectedHistoryId(null),
        }
      : route === 'interview' && preselectedJob
        ? {
            fallbackLabel: preselectedJob.title,
            onBackToParent: () => setPreselectedJob(null),
          }
        : null;

  return (
    <AppLayout
      activeRoute={route}
      onNavigate={handleNavigate}
      subBreadcrumb={userSubBreadcrumb}
    >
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
      {route === 'cv-builder' && <CvBuilderPage onNavigate={handleNavigate} />}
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
      <BreadcrumbProvider>
        <MainRouter />
      </BreadcrumbProvider>
    </AppProvider>
  );
}
