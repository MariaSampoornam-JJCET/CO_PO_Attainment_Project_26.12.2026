# CO-PO Attainment System: Plan

Status: v2 (2026-12-26). `spec.md` is written and Milestone 1 stages 1 to 7 are built on the `dev` branch. Open: the A19 test with two faculty, the impact analysis (needs university grades), the slow-learner action plan. Next: deployment.
Source of truth for formulas: `COPO-DisComp-CS3551 -2024-25.xls` (the workbook is the golden test case).

---

## 1. Goal

A web dashboard that lets any faculty member of the **computing branches** (for example Information Technology, Computer Science) compute CO-PO attainment for a course.
The faculty uploads the basics (student list, course code, COs, CO-PO matrix, syllabus). The system then calculates everything
and produces the final report. It looks and behaves like the 7-step Excel workbook, with one tab per step.

**Ease of use is a top requirement.** Every faculty member should be able to use it without training:
- A guided, step-by-step flow with a progress bar (Step 1 → 7). The next step is always obvious.
- Plain language labels, no formulas to type, and calculations appear automatically as data is entered.
- Excel templates are pre-filled for the course, so faculty only fill in the marks.
- Mistakes are caught early, with clear messages (for example "Q23(b) marks exceed the maximum of 4").
- Each page has a short help text. Nothing is hidden behind menus.

## 2. Users and access

| Role | Can do |
|---|---|
| **Admin** (HOD, one per department) | Create, disable and reset faculty accounts of their own department. View that department's courses (read-only). Manage regulations (PO lists, grade tables). |
| **Faculty** | Create and manage their own courses, upload data, enter marks, run the survey, view results, download reports. |

- Login: college email + password. There is no open sign-up. The admin creates the accounts.
- Faculty see only their own courses. The admin sees all courses of their own department, and no other department's.
- Scope: the dashboard serves **all computing branches**. A faculty member can handle several subjects (for example 6 subjects for
  one section), and the subject differs per course. So **department, subject, regulation, year/sem and section are fields of each
  course**, and the department name printed on reports comes from the course (for example "Department of Information Technology"). It is not a fixed app-wide value.

## 3. Course workflow (tabs, same as the Excel steps)

| Tab | Content | Input by faculty |
|---|---|---|
| 0. Course setup | Course code, name, academic year, regulation, year/sem, faculty, student list (name, register no.) | Upload Excel/CSV or type |
| 1. CO-PO matrix | COs, text, K-level, mapping to PO1..PO12 / PSOs (1,2,3 or "-"), column averages | Upload, type, or **Claude agent** suggestion |
| 2. Internal assessment | IA-1, IA-2, Model Exam: editable question pattern, question-wise marks, CO attainment marks, %, level | Grid typing and/or Excel upload |
| 3. Course end survey | Public link, 2 questions per CO, 5-point scale, summary table | Students answer; the faculty only reviews |
| 4. University result | Register no. + grade, grade → attainment value, average | Upload or type |
| 5. CO attainment | Internal, survey, direct internal, semester end, overall direct | Auto-calculated |
| 6. PO attainment | PO-CO computation matrix, PO attainment vs target | Auto-calculated |
| 7. Report | Excel (7-step layout) and a PDF consolidated summary | Download |

## 4. Calculation rules (confirmed)

Let `N` be the number of students.

**4.1 Question pattern (per exam).** The pattern is **strict and fixed by regulation**. Only the sub-divisions of the 12-mark
questions are editable.

**Regulation 2025 (IAT-1, IAT-2 and Model Exam; each is 100 marks):**

| Part | Questions | Marks each | Total | Rules |
|---|---|---|---|---|
| A | Q1 – Q10 | 1 | 10 | Fixed. No sub-divisions. One CO per question. |
| B | Q11 – Q20 | 3 | 30 | Fixed. No sub-divisions. One CO per question. |
| C | Q21 – Q25 | 12 | 60 | Each has an **either/or** choice (21A or 21B). Each option can have **sub-divisions**. |

- A student answers only 21A or 21B (likewise for 22–25). The faculty enters marks for the option the student attempted.
- **Each option has its own CO.** In the real AT-II and Model papers (CS25C07), 21(a) is CO2 and 21(b) is CO3. The 12 marks go to
  the CO of the option the student attempted.
- **One CO per option, strictly.** An option (and all its sub-divisions) maps to exactly one CO. If an uploaded paper has a
  question mapped to two COs (as Q25 in the CS25C07 Model paper), the app shows a clear error and asks the faculty to correct the
  paper. Nothing is split automatically.
- If a student answered both options, only one is evaluated and the faculty enters marks for that one.
- The papers also record Unit, Area, Bloom's level (KL1–KL6) and Complexity for every question. The app stores these too.
- Part naming follows the college paper: **Part A (10 × 1)**, **Part A (10 × 3)** and **Part B (5 × 12)**.
- Exams are optional. If an exam was not conducted (AT-I was skipped for the 2026-27 odd batch), internal attainment is
  calculated from the exams that were conducted.
- Sub-divisions are the only editable part. For each option, the faculty can add or remove sub-parts (for example 2 + 3 + 7, or
  4 + 8), as long as the sub-parts add up to 12. Each sub-part has its own max marks and takes the CO of its option.
- Parts A and B cannot be changed (marks, count, or sub-divisions). The CO of each question is chosen by the faculty.
- Validation: Part A total = 10, Part B total = 30, Part C = 60, grand total = 100. Option A and option B of the same question must both total 12.
- The Excel template for marks is generated from the pattern, with one column per question or sub-part.

**Regulation 2021:** the same approach, but with the 2021 pattern from the workbook: Q1–10 (2 marks each) plus 11(a)/(b) to
16(a)/(b) either/or questions (13 marks for Q11–15, 15 marks for Q16), 100 marks in total. The either/or and sub-division
behaviour is the same as above.

IAT-1 is built first. IAT-2 and the Model Exam use the same structure, and only the questions and their CO mapping differ.

**4.2 Internal attainment.**
- Because options A and B can map to different COs, the CO maximum is **per student**: it is the sum of the max marks of the
  items that student attempted for that CO (all Part A questions, plus the option chosen in each Part B question), across all
  conducted exams.
- Student CO marks = sum of the student's marks on those items. Student CO % = marks ÷ that student's CO max × 100.
- The number of COs is per course (CS3551 has 5, CS25C07 has 4).
- Class CO internal % = (number of students with CO % ≥ 60) ÷ N × 100.
- Class level: **≥ 60% → 3, ≥ 50% → 2, ≥ 45% → 1, otherwise 0.** (45/50/60 is the standard. The student threshold of 60% is a setting.)
- Absent students: the faculty enters the retest marks. The system does no special handling. A blank cell is treated as 0 and flagged as a warning.

**4.3 Course end survey.**
- Exactly 2 questions per CO. The scale is Very High = 5, High = 4, Average = 3, Below Average = 2, Low = 1.
- Question % = Σ(count × score) ÷ (5 × total samples) × 100.
- CO survey % = average of its 2 question %. CO survey level uses the same 45/50/60 thresholds.
- One response per register number. The register number must be in the course student list.

**4.4 Direct attainment.**
- Direct (Internal) = **0.8 × Internal attainment + 0.2 × Survey** (fixed 80/20).
- Overall direct = **w_int × Direct(Internal) + w_see × SEE**, where the weights are **editable per course** (default 40/60; for example 20/80 for some subjects).

**4.5 Semester end exam (SEE).**
- Grade → attainment value (Reg 2021): O, A+, A = 3; B+ = 2; B = 1; **U, RA, SA, W = 0** (all failed).
- Reg 2025 grades: S, A+, A, B+, B, C+, C, U, SA, WC (see `spec.md` section 3.2a). U, SA and WC are failed.
- **Reg 2025 end-semester exam is CO-wise** (autonomous regulation, same 10×1, 10×3, 5×12 either/or pattern). When question-wise university marks are available, its attainment is calculated per CO with the **same criteria as the internal exams**. **Only grades are available today**, so R2025 starts with the grade method, judged with the CO-PO attainment criteria (the share of students at or above the cut grade, mapped to a level by 60/50/45), and the course can switch to the question-wise method later. R2021 keeps the grade method.
- SEE attainment = average of student values. Every CO gets the same SEE value.

**4.6 PO attainment.**
- PO-CO computation[CO, PO] = Overall direct[CO] × mapping[CO, PO] ÷ 3 (blank for "-").
- PO direct attainment = average of the column (mapped COs only).
- PO maximum = average of the mapping column (from the CO-PO matrix).
- **PO target = 60% of the PO maximum.** The 60% is a setting. The old sheet used 65%.
- The PO is **attained** if direct attainment ≥ target.

## 4a. Slow learner / fast learner analysis (from the OOP course file)

Faculty currently spend extra time producing this in a separate Excel (`OOP Course File 2025-26 SL & FL.xlsx`). The app
generates it automatically from the marks already entered. It needs only each student's **total** marks per exam.

**What the course file contains, and what the app generates:**
- Per exam (IAT-1, IAT-2, Model): a table of register no., name, arrears count, marks, **Performance** and **Category**.
- Separate **Slow Learner** and **Fast Learner** lists per exam, ready to print (the AT-1 SL, AT-1 FL, AT-2 SL, … sheets).
- Summary table and chart: class strength, slow learners, fast learners per exam (including the university result).
- Mark-range distribution (0–10, 11–20 … 91–100) per exam and for the university result.
- Overall sheet: IAT-1, IAT-2, Model, university grade, previous-semester arrears, and **retest marks**.
- Arrears count per student (carried over from previous semesters).
- University result analysis (URA): grade-wise count and pass percentage.
- Signature block: Faculty In-Charge and HOD.

**Rules (confirmed by the user; the attached workbook has errors, so its formulas are not followed):**
- Performance: > 75 = Bright, 50–75 = Average, < 50 = Weak.
- Category: **≥ 50 = Fast Learner, < 50 = Slow Learner.** There is no "Average Learner" category.
- Performance (Weak / Average / Bright) and Category (Slow / Fast) are used **only** in the slow/fast learner analysis.
- **The same rules apply to IAT-1, IAT-2 and the Model Exam.** They are calculated by the app, not typed by hand.
- IAT-1 stays supported even when it was not conducted (it is skipped for the CS25C07 batch).
- The workbook is the standard template for **all subjects**, not just OOP.
- The thresholds are settings, editable per course.
- **Retest marks:** entered by the faculty. A retest mark **replaces** the original mark for Performance, Category and the impact analysis.
  The original is always kept and shown beside it. Retest marks do not enter CO attainment.
- A student marked absent ("AB") is shown as absent in the list. Their retest mark is used once entered.

## 4b. Course file preparation (Milestone 3)

**Status (2026-12-27):** checklist, flipped class, project and content-beyond-syllabus records are built (see spec 4.11). The rest of this section is still to do.

The same app also helps the faculty prepare the **course file**, using the college checklist "Course File Contents" (21 sections).
The checklist is **common to all computing departments** (IT, CSE, AI&DS, Cyber) and is fixed; HODs cannot add items.

**How each part is handled**
- **Generated by the app** from data already entered: student list, faculty details, syllabus page with CO-PO mapping, course handout
  (department vision/mission/PEOs, POs/PSOs, COs, correlation table, evaluation components, lesson plan), question papers and result analysis
  for AT-1, AT-2 and Model, university result analysis with charts, slow/fast learner lists, overall result analysis, CO-PO mapping Excel and
  impact analysis, course exit survey (the same public link as the course end survey).
- **Generated drafts for the faculty to edit and sign:** circulars, meeting minutes, remedial schedules, the letter from faculty to HOD.
- **Uploaded evidence, tracked in a checklist:** signed calendars, timetable, handwritten notes, evaluation scheme and ideal solution key,
  sample answer scripts, attendance log copies, certificates, parent meeting proof, student feedback (handwritten), open hour reports,
  the university result sheet. Storage and file limits are decided later.
- **Shared documents:** the HOD uploads the Institute and Department academic calendars once. They appear in every course file of that department.
- **HOD review:** one final review and approval of the whole file. There is no section-by-section approval.
- **Output:** the whole file in checklist order as a ZIP or merged PDF with divider pages.
- **Lab course file:** a separate checklist, to be provided later.
- **Not needed now:** student contact data (mobile, email, parent contact).

**Impact analysis (slow learners).** Generated from the learner analysis: class strength, number and % of slow learners, number and % of
high performers for IAT-1, IAT-2, Model and University. The narrative (core findings, analysis, interventions, staff feedback and
recommendations) is drafted by Claude from the numbers and the interventions the faculty enters, and edited by the faculty. The retest
mark entered by the faculty replaces the original for Category and for these figures.

**CO recommendations.** A page per CO with Target, Attained, Observation and Suggestions (drafted by Claude, edited by the faculty).
The CO target is **80% of the CO's average mapping value** (R2025 only).

**Assignments, quiz, flipped classroom and project.**
- Two assignments (format: Q.No, question, Unit, Area, CO, BT level, Complexity, CO list, signatures). They are HOTs-based and meant for
  **fast learners only**, out of 10. The app picks the fast learners from the exam list (Assignment I from IAT-1, Assignment II from IAT-2;
  the faculty can change the source exam and the students). The app generates the sheet; the faculty uploads the marks. The CO list on the sheet comes from the
  course's real COs.
- Flipped classroom: one dedicated topic per unit (5 units). The quiz is an MCQ quiz **hosted by the app** at a public link and graded
  automatically by register number. The Claude agent drafts the MCQs, which the faculty reviews.
- Project (from the CS3452 project-based learning document): students work in **batches of 4** with an allotted **project title** and
  weekly progress notes (Week 1–4 with dates). There are **3 reviews, each out of 20**, uploaded by the faculty (each review sheet
  names its own reviewer). The **consolidated mark is the average of the 3 reviews, rounded to the nearest integer** (out of 20).
  The app generates: the batch and topic list with progress, one marks sheet per review, the consolidated sheet, and a sample abstract
  and modules page per project. All sheets have Faculty In-Charge on the left and HOD on the right.
- These marks are kept for the course file only. They are **not** part of CO attainment for now. They can be added later if the HOD provides rubrics.

**Claude helpers (optional, always reviewed by the faculty):** draft evaluation scheme and ideal solution key (the faculty copies them by
hand, since the checklist requires handwriting), draft the lesson plan, quiz MCQs, impact-analysis narrative and CO recommendations.

## 5. Regulations

- Stored as data, not code: PO/PSO list, grade table, default weights.
- **R2021:** PO1–PO12 + PSO1–PSO3, the grade table from the workbook.
- **R2025:** 11 POs. **This is the main regulation going forward**, with the strict question pattern in 4.1. The PO and PSO texts are taken
  from the CS25C07 course handout. R2025 also has a **CO target = 80% of the CO's average mapping value**. PSOs belong to a department (IT has 3).
- **R2021:** **not built** (decision: R2025 only from now on). Regulations stay data, so one can be added later. The CS3551 workbook is used only as an engine test.

## 6. Claude agent features

All outputs are drafts, and the faculty reviews and edits before saving.

1. **Syllabus → COs.** Reads an uploaded syllabus (PDF/Word) and proposes the COs with their K-levels (Bloom). It also reads the
   CO-PO/PSO mapping table and the weightage (for example "Continuous Assessment 40%, End Semester 60%") from the syllabus, and
   uses them as the starting values. Test file: the CS25C07 syllabus, which lists CO1–CO4 with sparse mappings (CO2→PO1(3),
   CO3→PO2(2), CO4→PO11(1) and PSOs).
2. **CO-PO mapping suggestion.** Proposes a 1/2/3/"-" matrix with a short reason for each cell.
3. **Survey questions.** Drafts 2 questions per CO.
4. **Analysis and improvement.** Writes a short analysis and improvement actions for COs/POs below target, from the final numbers.
5. **Question paper → pattern.** The faculty uploads the exam's question paper (Word or PDF). The agent reads every question's number,
   marks, either/or option, Unit, Area, CO, KL and Complexity, and fills the question pattern automatically. The faculty checks it
   and saves. This replaces typing the CO mapping by hand. Test files: AT-II and Model papers of CS25C07.

Model: Claude via the Anthropic API (`claude-sonnet-5-5`). The API key is kept server-side and rate-limited per user.

## 7. History

Every course run is stored by academic year and semester. Faculty can compare years (CO and PO attainment trends) for the same
course code. Nothing is overwritten. Closed years become read-only.

## 8. Reports

- **Excel**: same 7-step layout as the workbook, with the data and the calculated values.
- **PDF**: one-page consolidated summary with CO bar chart, PO chart, level table, and the Claude analysis.

## 9. Technical design

| Area | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript + Tailwind CSS |
| Database | PostgreSQL (open source), accessed through Prisma. SQLite is allowed for local dev only |
| Auth | Email + password in a signed session cookie (custom, built). Roles: admin (HOD), faculty. Accounts are created only by the department admin |
| Excel in/out | ExcelJS (templates, upload parsing, export) |
| Charts / PDF | Recharts, server-side PDF rendering |
| AI | Anthropic API |
| Packaging | As built: Neon free PostgreSQL (Singapore, `production` and `dev` branches), no Docker yet. The final hosting (Vercel + hosted Postgres or a college server) is decided at deployment |
| Word / Excel | `docx` for the Word documents (circular, minutes, retest and assignment sheets), ExcelJS for Excel; the college logo is the header of every generated file |

**Calculation engine:** a pure TypeScript module with no UI and no database. Tested against the CS3551 workbook (golden test).

**Main tables:** `User`, `Regulation`, `PO`, `GradeMap`, `Course`, `CourseOffering` (course + year + sem), `Student`, `CO`,
`COPOMap`, `Exam`, `Question`, `SubPart`, `Mark`, `SurveyQuestion`, `SurveyResponse`, `SeeResult`, `ReportSnapshot`.

## 10. Requirement checklist

Tick each item during review.

**Access**
- [ ] R1 Admin can create, disable and reset faculty logins
- [ ] R2 Faculty log in with email + password
- [ ] R3 Faculty see only their own courses; each department admin sees only their own department

**Setup**
- [ ] R4 Course details and student list via upload or typing
- [ ] R5 CO texts + K-levels
- [ ] R6 CO-PO matrix with automatic column averages
- [ ] R7 Regulation-based PO list (12 POs now, 11 POs later)

**Internal**
- [ ] R8 Fixed question pattern per regulation (R2025: 10×1, 10×3, 5×12 either/or); only the 12-mark options have editable sub-divisions
- [ ] R8a Either/or entry: marks are entered for the option the student attempted
- [ ] R9 Marks entry by typing and by Excel upload (downloadable template)
- [ ] R10 CO max marks, student CO marks, CO %
- [ ] R11 Class-level internal attainment (% of students ≥ 60%) and level

**Survey**
- [ ] R12 Public link per course; 2 questions per CO; one response per register number
- [ ] R13 Summary table (counts per rating, samples, %, CO %, level)

**University result**
- [ ] R14 Grade upload/typing; U, RA, SA, W = 0
- [ ] R15 SEE average attainment

**Final**
- [ ] R16 Direct (Internal) = 80/20, fixed
- [ ] R17 Overall direct with editable SEE weight (default 40/60)
- [ ] R18 PO-CO matrix, PO attainment, 60% target, attained / not attained

**Claude agent**
- [ ] R19 Syllabus → COs + K-levels
- [ ] R20 CO-PO mapping suggestion
- [ ] R21 Survey question drafts
- [ ] R22 Analysis and improvement note
- [ ] R31 Department, subject, section and regulation are per course; the dashboard serves all computing branches
- [ ] R32 One CO per question option is enforced, with a clear error for papers that map two COs
- [ ] R33 Slow/fast learner tables and lists per exam (editable thresholds)
- [ ] R34 SL/FL summary chart, mark-range distribution and overall sheet with retest marks and arrears
- [ ] R35 University result analysis (grade-wise count, pass %)
- [ ] R28 Upload a question paper (Word/PDF) and auto-fill the question pattern with CO, KL, Unit and Area
- [ ] R29 Per-option CO mapping for either/or questions; per-student CO max
- [ ] R30 Exams are optional (for example AT-I not conducted); a course can have any number of COs

**Output and history**
- [ ] R23 Excel export in the 7-step layout
- [ ] R24 PDF consolidated report
- [ ] R25 Past years are kept and comparable

**Usability**
- [ ] R26 Guided 7-step flow with a progress bar; usable by any faculty member without training
- [ ] R27 Clear validation messages and short help text on every page

**Course file (Milestone 3)**
- [ ] R36 Course file checklist (21 sections), common to all computing departments, with status per item
- [ ] R37 Generated pages: cover, handout, syllabus page, student list, QPs, RAs, SL/FL, CO-PO and overall analysis
- [ ] R38 Upload slots for handwritten and scanned evidence
- [ ] R39 HOD uploads shared calendars once; they appear in every course file of the department
- [ ] R40 HOD final review of the whole course file
- [ ] R41 Course file package (ZIP or merged PDF) in checklist order
- [ ] R42 Slow-learner impact analysis (table + Claude-drafted narrative, retest-aware)
- [ ] R43 CO recommendations (target 80% of average mapping, attained, observation, suggestions)
- [ ] R44 Assignment sheets (2, HOTs, fast learners, out of 10) with uploaded marks
- [ ] R45 Auto-graded unit-wise MCQ quiz on a public link, with Claude-drafted questions
- [ ] R46 Project reviews (3 × 20) uploaded and consolidated
- [ ] R47 Claude drafts of evaluation scheme / ideal solution key, lesson plan, circulars and minutes
- [ ] R48 R2025 end-semester: grade method now, switchable to question-wise (per-CO, internal criteria) when marks exist (Milestone 1)

## 11. Build phases

1. **Foundation:** project, database, auth, admin and faculty accounts, regulation data.
2. **Course setup:** student list, COs, CO-PO matrix, Excel upload.
3. **Internal marks:** question pattern editor, marks grid, Excel template and upload, internal attainment.
4. **Survey:** public link, response collection, summary.
5. **SEE and final calculations:** grade upload, overall and PO attainment, golden test against the CS3551 workbook.
6. **Claude agent:** the four features.
7. **Reports and history:** Excel, PDF, year comparison.
7a. **Learner analysis:** slow/fast learner tables, lists, charts, mark ranges and URA, exported in the course-file format.
8. **Review and polish:** go through the checklist, then write `spec.md`, then deploy.

**Build progress (Milestone 1, 2026-12-26):** phases 1 to 5 and 7a are built, plus the 7-step Excel workbook and the step guide. Steps 6 and 7 stay locked until the university grades are entered. Remaining in Milestone 1: the A19 test with two faculty, the impact analysis, the slow-learner action plan.

## 11a. Release order

1. **Milestone 1:** the slow/fast learner analysis (section 4a) **and** the CO-PO attainment calculation (sections 3–4), including the **public survey link**, built together on the shared
   foundation: accounts, courses, student list, question pattern and marks entry. **R2025 only.**
2. **Milestone 2:** the Claude agent features (R19–R22, R28), history and the PDF report. (The public survey link moved into Milestone 1.)
3. **Milestone 3:** course file preparation (section 4b): checklist, generated pages, impact analysis, CO recommendations, assignments,
   quizzes, project marks, shared calendars, HOD final review, and the course file package.
4. Deployment: after the milestones, hosting decided then.

`spec.md` currently covers Milestone 1 only. Milestones 2 and 3 get their own specs later.

Test data for Milestone 1: the CS3551 workbook (CO-PO calculation), and the OOP course file with the AT-II and Model papers of CS25C07
(learner analysis and the question pattern).

## 12. Open items (not blocking)

- **Decided during the build:** absent students stay a separate group (not slow); learner lists use the mark in the test; steps 6 and 7 wait for the university grades; the impact analysis comes after the university grades; learner documents are Word files with the college logo; mapping suggestion is rule-based in Milestone 1.
- Still open: confirm the internal /40 rule; impact analysis format; slow-learner action plan layout; optional survey class password; HOD department profile screen; delete the test course and accounts before real use.

- Reg 2021 PO/PSO texts: still to be sent by the user. The Reg 2025 PO and PSO texts come from the CS25C07 handout (done).
- The project review document (3 reviews, each out of 20) was mentioned but has not arrived.
- Hosting: decided at deployment (college server or cloud).
- The department name is a field of each course (for example "Information Technology"), not an app-wide value.
- **Decided:** option A and option B may map to different COs. CO max is per student (see 4.2).
- Confirmed from the papers: AT-II and Model follow the same R2025 structure (10×1, 10×3, 5×12 either/or).
- **Decided:** the department is per course (see section 2). No splitting of two-CO questions; the paper is corrected instead.
- **Decided:** both options answered → faculty enters marks for the one evaluated. Neither answered → option (a) with 0 and a warning.
- **Decided:** the IAT-1 Slow/Fast rule applies to every exam. The meaning of column J in "SL FL Analysis-2/3" is not needed and is ignored.
- **Decided:** the syllabus has a typo. CO3 maps to **PSO1 (3), PSO3 (1), PSO2 (3)**. The syllabus text itself is wrong, so the
  app does not copy "PSO1 (1)". The agent flags a PSO listed twice for one CO and asks the faculty to correct it.
- **Decided:** **one admin per department** (the HOD). There is no college-wide admin. The first admin for each department is
  created during setup (see open item below).
- **To decide 7:** how the very first department admin accounts are created (for example by the developer when deploying, or from a setup page).
- **Note:** the attached course-file workbook has errors, so it is used only as a layout sample, not as a source of rules.
- The old OOP file calls the course CS3391 (Reg 2021, batch 2023); the 2025 batch is CS25C07. The URA sheet is per batch.
- The Model Exam covers all 5 units and AT-II covers units I–IV. Course offerings also need a **section** field (for example IT-A).
- The old workbook had a mismatch between two copies of the CO-PO matrix. The app keeps one copy.
- Survey closing date and per-course PDF branding (college logo): to be decided in `spec.md`.
