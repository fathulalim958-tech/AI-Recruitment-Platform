import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { groqKeyPool } from '../services/ai/groqKeyPool.js';
import { getDb } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  register,
  login,
  quickLogin,
  getAuthMeta,
  logout,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
  markNotificationsRead,
} from '../controllers/authController.js';
import {
  getCandidateDashboard,
  getCandidateProfile,
  updateCandidateProfile,
  getEligibleCompaniesAndJobs,
  submitApplication,
  listCandidateApplications,
  deleteCandidateApplication,
  getCandidateAnalytics,
  getLearningGuide,
  updateLearningProgress,
} from '../controllers/candidateController.js';
import {
  uploadCandidateCv,
  getCompanyApplicantCvFile,
  analyzeCandidateCv,
  confirmCvExtractedFacts,
  listCandidateCvAnalyses,
  deleteCandidateCvAnalysis,
  deleteCandidateDocument,
  getCandidateDocumentFile,
} from '../controllers/cvSqlController.js';
import {
  startSqlInterview,
  submitSqlAnswer,
  finishSqlInterview,
  listSqlInterviewHistory,
  getSqlInterviewDetail,
  deleteSqlInterview,
} from '../controllers/interviewSqlController.js';
import {
  getCompanyDashboard,
  getCompanyProfile,
  updateCompanyProfile,
  listCompanyJobs,
  createCompanyJob,
  updateCompanyJob,
  toggleCompanyJobStatus,
  deleteCompanyJob,
  listCompanyApplicants,
  getCompanyApplicantDetail,
  reviewCompanyApplicant,
  getCompanyCvScreening,
  getCompanyCandidateComparison,
  getCompanyComparisonEvidence,
  generateCompanyComparisonInsights,
  getCompanyRecruitmentReports,
  getCompanySettings,
  updateCompanySettings,
} from '../controllers/companyController.js';
import {
  addApplicantInternalNote,
  togglePinInternalNote,
  deleteApplicantInternalNote,
  listCompanySchedules,
  createApplicantSchedule,
  updateCompanySchedule,
  downloadScheduleIcs,
} from '../controllers/collaborationController.js';
import { transcribeAudio, synthesizeSpeech } from '../controllers/speechController.js';

const router = Router();

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// Public Health
router.get('/health', async (_req, res) => {
  const db = await getDb();
  const poolStats = groqKeyPool.getStats();
  res.json({
    success: true,
    data: {
      status: 'ok',
      version: '2.0.0',
      database: db.engine,
      aiConfigured: env.HAS_GROQ_KEY,
      emailConfigured: env.HAS_EMAIL_CONFIG,
      emailProvider: env.EMAIL_PROVIDER,
      aiKeyPool: {
        totalKeys: poolStats.totalKeys,
        activeKeys: poolStats.activeKeys,
        coolingDownKeys: poolStats.coolingDownKeys,
      },
    },
  });
});

// Auth & Account
router.get('/auth/meta', getAuthMeta);
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/quick-login', (req, res, next) => {
  if (process.env.ENABLE_QUICK_LOGIN !== 'true') {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Endpoint quick-login dinonaktifkan.' },
    });
  }
  return quickLogin(req, res, next);
});
router.post('/auth/forgot-password', forgotPassword);
router.post('/auth/reset-password', resetPassword);
router.post('/auth/logout', requireAuth, logout);
router.get('/auth/me', requireAuth, getMe);
router.put('/auth/password', requireAuth, changePassword);
router.put('/notifications/read-all', requireAuth, markNotificationsRead);

// Candidate ('user' role)
router.get('/candidate/dashboard', requireAuth, requireRole('user'), getCandidateDashboard);
router.get('/candidate/profile', requireAuth, requireRole('user'), getCandidateProfile);
router.put('/candidate/profile', requireAuth, requireRole('user'), updateCandidateProfile);
router.get('/candidate/companies', requireAuth, requireRole('user'), getEligibleCompaniesAndJobs);
router.get('/candidate/applications', requireAuth, requireRole('user'), listCandidateApplications);
router.post('/candidate/applications', requireAuth, requireRole('user'), submitApplication);
router.delete('/candidate/applications/:id', requireAuth, requireRole('user'), deleteCandidateApplication);
router.get('/candidate/analytics', requireAuth, requireRole('user'), getCandidateAnalytics);
router.get('/candidate/learning', requireAuth, requireRole('user'), getLearningGuide);
router.put('/candidate/learning/:materialId', requireAuth, requireRole('user'), updateLearningProgress);

// Candidate CV Analyzer
router.post('/cv/upload', requireAuth, requireRole('user'), cvUpload.single('file'), uploadCandidateCv);
router.post('/cv/analyze', requireAuth, requireRole('user'), analyzeCandidateCv);
router.put('/cv/:analysisId/confirm', requireAuth, requireRole('user'), confirmCvExtractedFacts);
router.get('/cv', requireAuth, requireRole('user'), listCandidateCvAnalyses);
router.delete('/cv/:analysisId', requireAuth, requireRole('user'), deleteCandidateCvAnalysis);
router.delete('/cv/document/:docId', requireAuth, requireRole('user'), deleteCandidateDocument);
router.get('/cv/document/:docId/file', requireAuth, requireRole('user'), getCandidateDocumentFile);

// Adaptive AI Interview & Speech
router.post('/interview/start', requireAuth, requireRole('user'), startSqlInterview);
router.post('/interview/answer', requireAuth, requireRole('user'), submitSqlAnswer);
router.post('/interview/finish', requireAuth, requireRole('user'), finishSqlInterview);
router.get('/interview/history', requireAuth, requireRole('user'), listSqlInterviewHistory);
router.get('/interview/:id', requireAuth, requireRole('user'), getSqlInterviewDetail);
router.delete('/interview/:id', requireAuth, requireRole('user'), deleteSqlInterview);
router.post('/speech/transcribe', requireAuth, audioUpload.single('audio'), transcribeAudio);
router.post('/speech/tts', requireAuth, synthesizeSpeech);

// Company ('company' role — strictly isolated by company_id)
router.get('/company/dashboard', requireAuth, requireRole('company'), getCompanyDashboard);
router.get('/company/profile', requireAuth, requireRole('company'), getCompanyProfile);
router.put('/company/profile', requireAuth, requireRole('company'), updateCompanyProfile);
router.get('/company/jobs', requireAuth, requireRole('company'), listCompanyJobs);
router.post('/company/jobs', requireAuth, requireRole('company'), createCompanyJob);
router.put('/company/jobs/:id', requireAuth, requireRole('company'), updateCompanyJob);
router.patch('/company/jobs/:id/status', requireAuth, requireRole('company'), toggleCompanyJobStatus);
router.delete('/company/jobs/:id', requireAuth, requireRole('company'), deleteCompanyJob);
router.get('/company/applicants', requireAuth, requireRole('company'), listCompanyApplicants);
router.get('/company/applicants/:applicationId', requireAuth, requireRole('company'), getCompanyApplicantDetail);
router.get('/company/applicants/:applicationId/cv-file', requireAuth, requireRole('company'), getCompanyApplicantCvFile);
router.put('/company/applicants/:applicationId/review', requireAuth, requireRole('company'), reviewCompanyApplicant);
router.post('/company/applicants/:applicationId/notes', requireAuth, requireRole('company'), addApplicantInternalNote);
router.patch('/company/applicants/:applicationId/notes/:noteId', requireAuth, requireRole('company'), togglePinInternalNote);
router.delete('/company/applicants/:applicationId/notes/:noteId', requireAuth, requireRole('company'), deleteApplicantInternalNote);
router.get('/company/schedules', requireAuth, requireRole('company'), listCompanySchedules);
router.post('/company/applicants/:applicationId/schedules', requireAuth, requireRole('company'), createApplicantSchedule);
router.put('/company/schedules/:scheduleId', requireAuth, requireRole('company'), updateCompanySchedule);
router.get('/schedules/:scheduleId/ics', requireAuth, downloadScheduleIcs);
router.get('/company/cv-screening', requireAuth, requireRole('company'), getCompanyCvScreening);
router.get('/company/comparison', requireAuth, requireRole('company'), getCompanyCandidateComparison);
router.get('/company/comparison/evidence', requireAuth, requireRole('company'), getCompanyComparisonEvidence);
router.post('/company/comparison/insights', requireAuth, requireRole('company'), generateCompanyComparisonInsights);
router.get('/company/reports', requireAuth, requireRole('company'), getCompanyRecruitmentReports);
router.get('/company/settings', requireAuth, requireRole('company'), getCompanySettings);
router.put('/company/settings', requireAuth, requireRole('company'), updateCompanySettings);

export default router;
