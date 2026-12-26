// R2025 grade table (grade-band sheet supplied by the faculty). U, SA and WC are failed grades.
export const R2025_GRADES = [
  { grade: "S", gradePoint: 10, markRange: "91-100", meaning: "Outstanding", isFail: false },
  { grade: "A+", gradePoint: 9, markRange: "81-90", meaning: "Excellent", isFail: false },
  { grade: "A", gradePoint: 8, markRange: "71-80", meaning: "Very good", isFail: false },
  { grade: "B+", gradePoint: 7, markRange: "66-70", meaning: "Good", isFail: false },
  { grade: "B", gradePoint: 6.5, markRange: "61-65", meaning: "Above average", isFail: false },
  { grade: "C+", gradePoint: 6, markRange: "56-60", meaning: "Average", isFail: false },
  { grade: "C", gradePoint: 5, markRange: "50-55", meaning: "Satisfactory", isFail: false },
  { grade: "U", gradePoint: 0, markRange: "<50", meaning: "Re-appearance", isFail: true },
  { grade: "SA", gradePoint: 0, markRange: "-", meaning: "Shortage of attendance", isFail: true },
  { grade: "WC", gradePoint: 0, markRange: "-", meaning: "Withdrawal of course", isFail: true },
] as const;
