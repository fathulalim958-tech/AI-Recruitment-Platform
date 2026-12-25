const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'devinterview_v2_auth_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const message = payload?.error?.message || `Permintaan gagal (${response.status})`;
    const error = new Error(message);
    error.code = payload?.error?.code || 'REQUEST_FAILED';
    error.status = response.status;
    error.applicationId = payload?.error?.applicationId;
    throw error;
  }

  return payload.data;
}

export const api = {
  getHealth: () => request('/health'),

  // Auth
  getAuthMeta: () => request('/auth/meta'),
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  quickLogin: (role) => request('/auth/quick-login', { method: 'POST', body: JSON.stringify({ role }) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getMe: () => request('/auth/me'),
  changePassword: (data) => request('/auth/password', { method: 'PUT', body: JSON.stringify(data) }),
  forgotPassword: (data) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  markNotificationsRead: () => request('/notifications/read-all', { method: 'PUT' }),

  // Candidate
  getCandidateDashboard: () => request('/candidate/dashboard'),
  getCandidateProfile: () => request('/candidate/profile'),
  updateCandidateProfile: (data) => request('/candidate/profile', { method: 'PUT', body: JSON.stringify(data) }),
  getEligibleCompanies: () => request('/candidate/companies'),
  getCandidateApplications: () => request('/candidate/applications'),
  submitApplication: (data) => request('/candidate/applications', { method: 'POST', body: JSON.stringify(data) }),
  deleteCandidateApplication: (id) => request(`/candidate/applications/${id}`, { method: 'DELETE' }),
  getCandidateAnalytics: () => request('/candidate/analytics'),
  getLearningGuide: () => request('/candidate/learning'),
  updateLearningProgress: (materialId, status) =>
    request(`/candidate/learning/${materialId}`, { method: 'PUT', body: JSON.stringify({ status }) }),

  // CV Analyzer
  uploadCv: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/cv/upload', { method: 'POST', body: fd });
  },
  analyzeCv: (data) => request('/cv/analyze', { method: 'POST', body: JSON.stringify(data) }),
  confirmCvFacts: (analysisId, extractedFacts, syncToProfile = true) =>
    request(`/cv/${analysisId}/confirm`, {
      method: 'PUT',
      body: JSON.stringify({ extractedFacts, syncToProfile }),
    }),
  listCvAnalyses: () => request('/cv'),
  deleteCvAnalysis: (analysisId) => request(`/cv/${analysisId}`, { method: 'DELETE' }),
  deleteCvDocument: (docId) => request(`/cv/document/${docId}`, { method: 'DELETE' }),

  // Adaptive AI Interview & Speech
  startInterview: (data) => request('/interview/start', { method: 'POST', body: JSON.stringify(data) }),
  submitAnswer: (data) => request('/interview/answer', { method: 'POST', body: JSON.stringify(data) }),
  finishInterview: (data) => request('/interview/finish', { method: 'POST', body: JSON.stringify(data) }),
  getInterviewHistory: () => request('/interview/history'),
  getInterviewDetail: (id) => request(`/interview/${id}`),
  deleteInterview: (id) => request(`/interview/${id}`, { method: 'DELETE' }),
  transcribeAudio: (audioBlob, language = 'id') => {
    const fd = new FormData();
    fd.append('audio', audioBlob, 'answer.webm');
    fd.append('language', language);
    return request('/speech/transcribe', { method: 'POST', body: fd });
  },

  // Company
  getCompanyDashboard: () => request('/company/dashboard'),
  getCompanyProfile: () => request('/company/profile'),
  updateCompanyProfile: (data) => request('/company/profile', { method: 'PUT', body: JSON.stringify(data) }),
  listCompanyJobs: () => request('/company/jobs'),
  createCompanyJob: (data) => request('/company/jobs', { method: 'POST', body: JSON.stringify(data) }),
  updateCompanyJob: (id, data) => request(`/company/jobs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleCompanyJobStatus: (id, status) =>
    request(`/company/jobs/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteCompanyJob: (id) => request(`/company/jobs/${id}`, { method: 'DELETE' }),
  listCompanyApplicants: () => request('/company/applicants'),
  getCompanyApplicantDetail: (applicationId) => request(`/company/applicants/${applicationId}`),
  reviewCompanyApplicant: (applicationId, data) =>
    request(`/company/applicants/${applicationId}/review`, { method: 'PUT', body: JSON.stringify(data) }),
  addApplicantNote: (applicationId, data) =>
    request(`/company/applicants/${applicationId}/notes`, { method: 'POST', body: JSON.stringify(data) }),
  togglePinApplicantNote: (applicationId, noteId) =>
    request(`/company/applicants/${applicationId}/notes/${noteId}`, { method: 'PATCH' }),
  deleteApplicantNote: (applicationId, noteId) =>
    request(`/company/applicants/${applicationId}/notes/${noteId}`, { method: 'DELETE' }),
  listCompanySchedules: () => request('/company/schedules'),
  createApplicantSchedule: (applicationId, data) =>
    request(`/company/applicants/${applicationId}/schedules`, { method: 'POST', body: JSON.stringify(data) }),
  updateCompanySchedule: (scheduleId, data) =>
    request(`/company/schedules/${scheduleId}`, { method: 'PUT', body: JSON.stringify(data) }),
  downloadScheduleIcs: async (scheduleId) => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE}/schedules/${scheduleId}/ics`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error('Gagal mengunduh file kalender (.ics).');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jadwal-wawancara-${scheduleId}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  getCompanyCvScreening: () => request('/company/cv-screening'),
  getCompanyComparison: (jobId) =>
    request(`/company/comparison${jobId ? `?jobId=${encodeURIComponent(jobId)}` : ''}`),
  getCompanyComparisonEvidence: (applicationIds) =>
    request(`/company/comparison/evidence?applicationIds=${encodeURIComponent(applicationIds.join(','))}`),
  generateCompanyComparisonInsights: ({ jobId, applicationIds }) =>
    request('/company/comparison/insights', {
      method: 'POST',
      body: JSON.stringify({ jobId, applicationIds }),
    }),
  getCompanyReports: () => request('/company/reports'),
  getCompanyRecruitmentReports: () => request('/company/reports'),
  getCompanySettings: () => request('/company/settings'),
  updateCompanySettings: (data) => request('/company/settings', { method: 'PUT', body: JSON.stringify(data) }),
};
