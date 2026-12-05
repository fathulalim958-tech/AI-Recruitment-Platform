export const JOB_POSITION_GROUPS = [
  {
    label: 'Teknologi & Rekayasa (IT)',
    positions: [
      'Frontend Developer',
      'Backend Developer',
      'Fullstack Web Developer',
      'Mobile App Developer',
      'UI/UX Designer',
      'Data Analyst / Data Scientist',
      'QA / Automation Engineer',
      'DevOps / Cloud Engineer',
    ],
  },
  {
    label: 'Bisnis, Keuangan & SDM (HR)',
    positions: [
      'Staf Keuangan & Akuntansi',
      'Business Analyst',
      'Spesialis Human Resources (HR)',
      'Product Manager',
    ],
  },
  {
    label: 'Pemasaran, Penjualan & Layanan Pelanggan',
    positions: [
      'Spesialis Digital Marketing',
      'Content Writer & Copywriter',
      'Sales & Business Development',
      'Spesialis Layanan Pelanggan (CS)',
    ],
  },
  {
    label: 'Operasional, Jasa & Umum',
    positions: [
      'Staf Administrasi Perkantoran',
      'Supply Chain & Logistik',
      'Hospitality / Barista / Barber',
      'Guru / Pendidik',
    ],
  },
];

export const STAGE_LABELS = {
  INTRODUCTION: { id: 'Perkenalan', en: 'Introduction' },
  BACKGROUND_EXPERIENCE: { id: 'Pengalaman & Latar Belakang', en: 'Background & Experience' },
  FUNDAMENTAL_KNOWLEDGE: { id: 'Pengetahuan Dasar', en: 'Fundamental Knowledge' },
  TECHNICAL_KNOWLEDGE: { id: 'Kompetensi Teknis', en: 'Technical Knowledge' },
  PROBLEM_SOLVING: { id: 'Pemecahan Masalah', en: 'Problem Solving' },
  BEHAVIORAL: { id: 'Perilaku & Kolaborasi', en: 'Behavioral' },
  CLOSING: { id: 'Penutupan', en: 'Closing' },
};

export const RUBRIC_PRESETS = {
  balanced: {
    label: 'Seimbang (Default)',
    weights: {
      technical_accuracy: 30,
      conceptual_understanding: 25,
      answer_relevance: 20,
      problem_solving: 15,
      communication: 10,
    },
  },
  technical: {
    label: 'Fokus Teknis',
    weights: {
      technical_accuracy: 40,
      conceptual_understanding: 25,
      answer_relevance: 15,
      problem_solving: 15,
      communication: 5,
    },
  },
  communication: {
    label: 'Fokus Komunikasi & Kesesuaian Peran',
    weights: {
      technical_accuracy: 15,
      conceptual_understanding: 20,
      answer_relevance: 25,
      problem_solving: 15,
      communication: 25,
    },
  },
};
