# CO-PO Attainment System: Specification, Milestone 1

> **Build status (2026-12-26):** stages 1 to 7 are built on the `dev` branch. Open: the A19 test with two faculty, the impact analysis (needs university grades), and the slow-learner action plan. Sections below describe what is built; "Changes made during the build" in section 12 lists where the build differs from the first draft.

Status: DRAFT v1 (2026-12-26). Based on `plan.md`. Covers **Milestone 1 only**.
Milestone 1 = **CO-PO attainment calculation** + **slow/fast learner analysis**, on a shared foundation
(accounts, courses, student list, question pattern, marks entry).

---

## 0. Scope

### In scope (Milestone 1)
| Area | What is delivered |
|---|---|
| Accounts | Email + password login. One admin (HOD) per department creates faculty accounts. |
| Courses | Course setup with department, subject, regulation, year/sem, section, academic year. Student list (upload or type). |
| CO-PO matrix | COs (text + K-level), mapping to POs/PSOs, automatic column averages. All typed or uploaded by the faculty. |
| Question pattern | Fixed per regulation (**R2025 only** in this release). Per exam: CO, Unit, Area, KL, Complexity per question or option. Editable sub-divisions on the long (12/13/15-mark) options. |
| Marks entry | Typing in a grid **and** Excel upload, using a template generated from the pattern. |
| Internal attainment | Per-student CO marks and %, class-level percentage, level 0–3. |
| Survey | **Public survey link** per course (no login), 2 questions per CO, one response per register number, optional closing date. Results flow into Step 4 automatically. Manual entry of counts stays as a fallback. |
| University result | Upload or type grades per student. SEE attainment. |
| Final calculation | CO attainment (internal, survey, direct, SEE, overall), PO-CO computation matrix, PO attainment vs target. |
| Learner analysis | Slow/fast learner tables and lists per exam, retest marks, summary chart, mark-range distribution, overall sheet, university result analysis (URA), assignments (fast learners), Word documents for the learner meetings. The impact analysis and the slow-learner action plan follow. |
| Export | Excel: the 7-step workbook layout, and the course-file layout (learner analysis). Word: circular and minutes (slow and fast learners), retest marks sheet, assignment marks sheets, all with the college logo. |
| Usability | Guided step flow with a progress bar, validation messages, help text on every page. |

### Out of scope (Milestone 2 and later)
Claude agent features (syllabus, mapping suggestion, survey question drafts, analysis, question-paper upload), history/year comparison
pages, the PDF report, the course file (Milestone 3), hosting and deployment.
Data already stored in M1 (academic year, offerings, survey responses) must not need to change for those features.

### Regulation scope
Only **R2025** is seeded, built and tested in this release. Regulations stay data-driven, so another one can be added later
without code changes. The R2021 tables below are kept for reference only and are not built.

---

## 1. Roles and permissions

| Action | Faculty | Admin (HOD) |
|---|---|---|
| Log in | Yes | Yes |
| Create / disable / reset faculty accounts | No | Own department only |
| Create and edit own courses and all their data | Yes | No |
| View a course | Own courses | Any course of own department (read-only) |
| Download exports | Own courses | Any course of own department |
| Manage regulations (PO texts, grade table, pattern, weights) | No | Yes, for their own department's use |
| See other departments | No | No |

Rules:
- There is no sign-up page. Accounts are created by the admin. Login is by college email + password.
- Every server request checks the role **and** the department/owner. Hiding a button is not enough.
- The first admin of each department is created by a command-line script (see section 9). There is no college-wide admin.
- A disabled user cannot log in. Their courses stay and remain visible to the admin.
- Passwords: minimum 8 characters, stored hashed (argon2 or bcrypt). The admin can reset a password to a one-time temporary one; the user must change it at the next login.
- Sessions expire after 8 hours. Five failed logins in 10 minutes lock the account for 15 minutes.

---

## 2. Data model

The database is PostgreSQL, accessed through Prisma. Field types are indicative. All tables have `id`, `createdAt`, `updatedAt`.

| Table | Key fields | Notes |
|---|---|---|
| `Department` | `name` ("Information Technology"), `shortName` ("IT"), `hodName`, `vision`, `missions` (list), `peos` (list) | Printed on reports. Vision, Missions, PEOs and HOD name are entered once by the HOD and reused by every handout and report. |
| `User` | `email` (unique), `passwordHash`, `name`, `designation` ("Assistant Professor"), `role` (ADMIN/FACULTY), `departmentId`, `active`, `mustChangePassword` | `designation` is printed in signature blocks and cover pages. |
| `Regulation` | `code` ("R2021", "R2025"), `patternKey`, `defaultSeeWeight` (0.6), `poTargetPct` (60), `coTargetPct` (80 for R2025, empty for R2021), `seeCutGrade` ("B" for R2025) | Data, not code. |
| `PO` | `regulationId`, `departmentId` (set only for PSOs), `code` ("PO1".."PO12", "PSO1".."PSO3"), `kind` (PO/PSO), `title`, `text`, `order` | R2021: 12 POs. R2025: 11 POs (texts from the CS25C07 handout). PSOs belong to a department and regulation (IT has 3). |
| `GradeMap` | `regulationId`, `grade`, `gradePoint`, `markRange`, `attainmentValue`, `isFail` | R2021 table in section 3. |
| `Course` | `departmentId`, `code` ("CS25C07"), `name`, `regulationId` | A subject. |
| `CourseOffering` | `courseId`, `ownerId` (faculty), `academicYear` ("2026-27"), `semesterType` (ODD/EVEN), `yearSem` ("II/III"), `section` ("IT-A"), `batch` ("2025"), `seeWeight`, `thresholds` (JSON), `status` (OPEN/CLOSED) | One class studying one subject taught by one faculty. Everything below hangs on this. |
| `Student` | `offeringId`, `regNo`, `name`, `arrears` (int, default 0) | `regNo` unique within the offering. |
| `CO` | `offeringId`, `code` ("CO1"), `text`, `kLevel` ("K2"/"KL2") | Any number per course. |
| `COPOMap` | `coId`, `poId`, `level` (1/2/3 or null for "-") | |
| `Exam` | `offeringId`, `type` (IAT1/IAT2/MODEL, and ESE for R2025), `conducted` (bool), `entryMode` (QUESTION_WISE/TOTAL_ONLY), `date`, `maxMarks` (100) | At most one of each type per offering. |
| `Question` | `examId`, `number` (1–25), `part` ("A1","A3","B"), `maxMarks` | Either/or questions have 2 options (below). |
| `QuestionOption` | `questionId`, `label` ("-" for fixed, "a", "b"), `coId`, `unit`, `area`, `kl`, `complexity` | One CO per option. |
| `SubPart` | `optionId`, `label` ("1","2",...), `maxMarks`, `order` | Fixed questions have exactly one sub-part. Sub-parts of an option sum to its maximum. |
| `Mark` | `examId`, `studentId`, `subPartId`, `value` (decimal, nullable), `updatedBy`, `updatedAt` | Blank = null. |
| `ExamStudent` | `examId`, `studentId`, `absent` (bool), `totalMarks` (for TOTAL_ONLY), `improvementRetest` (decimal, nullable) | Per-student exam status and total. |
| `SurveyEntry` | `offeringId`, `coId`, `slot` (1 or 2), `text`, `cVeryHigh`, `cHigh`, `cAverage`, `cBelowAverage`, `cLow` | 2 questions per CO. The counts are computed from `SurveyResponse` rows, or typed by hand when `source = MANUAL`. |
| `SurveyLink` | `offeringId` (unique), `token` (random, 128-bit), `status` (DRAFT/OPEN/CLOSED), `opensAt`, `closesAt` | One public link per offering. |
| `SurveyResponse` | `offeringId`, `studentId`, `submittedAt`, `ratings` (one value 1–5 per question) | Unique per (offering, student). Individual answers are never shown to faculty. |
| `SeeResult` | `studentId`, `grade`, `totalMarks` (optional) | Unique per student. R2025: the question-wise ESE marks live in the normal `Mark` table (exam type ESE). |
| `AssignmentMark` | `studentId`, `number` (1 or 2), `value` (0 to 10) | Unique per (student, number). Course file only; never used in CO attainment. |
| `AuditLog` | `userId`, `action`, `entity`, `entityId`, `detail` | Marks changes, uploads, account changes. |

Constraints:
- A faculty member can have many offerings, in any department of the college. The offering's `departmentId` (through `Course`) decides which admin can view it.
- `Exam.type` is unique per offering. An exam with `conducted = false` is ignored everywhere.
- `COPOMap` has one row per (CO, PO). `null` level means "no correlation" and is shown as "-".
- Deleting is never physical for marks, exams or offerings. Offerings are archived (`status = CLOSED`, read-only).

---

## 3. Regulation seed data

> Only R2025 (3.1 first table, 3.2a, 3.3) is built in this release. R2021 material is kept for reference.

### 3.1 Question pattern per regulation

**R2025 (each exam 100 marks)**

| Part | Questions | Marks each | Total | Structure |
|---|---|---|---|---|
| A (1 mark) | Q1–Q10 | 1 | 10 | Fixed. One CO each. No sub-divisions. |
| A (3 mark) | Q11–Q20 | 3 | 30 | Fixed. One CO each. No sub-divisions. |
| B (12 mark) | Q21–Q25 | 12 | 60 | Either/or, options (a) and (b). One CO per option. Sub-divisions editable. |

**R2021 (each exam 100 marks)**

| Part | Questions | Marks each | Total | Structure |
|---|---|---|---|---|
| A | Q1–Q10 | 2 | 20 | Fixed. One CO each. |
| B | Q11–Q15 | 13 | 65 | Either/or (a)/(b). Sub-divisions editable. |
| C | Q16 | 15 | 15 | Either/or (a)/(b). Sub-divisions editable. |

Part names above are the app's internal keys. The printed names follow the college paper ("Part A (10 × 1)", "Part A (10 × 3)", "Part B (5 × 12)").

### 3.2 Grade table, R2021 (SEE attainment)

| Grade | Grade point | Mark range | Attainment value | Failed? |
|---|---|---|---|---|
| O | 10 | 91–100 | 3 | No |
| A+ | 9 | 81–90 | 3 | No |
| A | 8 | 71–80 | 3 | No |
| B+ | 7 | 61–70 | 2 | No |
| B | 6 | 50–60 | 1 | No |
| U | 0 | < 50 | 0 | Yes |
| RA | 0 | < 50 | 0 | Yes |
| SA | 0 | – | 0 | Yes |
| W | 0 | – | 0 | Yes |

### 3.2a Grade table, R2025 (from the user's grade-band sheet)

| Grade | Grade point | Mark range | Meaning | Failed? |
|---|---|---|---|---|
| S | 10 | 91–100 | Outstanding | No |
| A+ | 9 | 81–90 | Excellent | No |
| A | 8 | 71–80 | Very good | No |
| B+ | 7 | 66–70 | Good | No |
| B | 6.5 | 61–65 | Above average | No |
| C+ | 6 | 56–60 | Average | No |
| C | 5 | 50–55 | Satisfactory | No |
| U | 0 | < 50 | Re-appearance (fail) | Yes |
| SA | 0 | – | Shortage of attendance | Yes |
| WC | 0 | – | Withdrawal of course | Yes |

R2025 has no "RA" and no "W" (it uses "WC").
**Grade method for R2025 (uses the CO-PO attainment criteria, open item 1):** a student counts as "scored 60% or more" when the grade is **B or above** (B starts at 61 marks). `classPct` = students with grade B or above ÷ students with a grade × 100. The level then follows the class thresholds (≥ 60% → 3, ≥ 50% → 2, ≥ 45% → 1, otherwise 0). The cut grade is a regulation setting, and the result is the same for every CO.
The R2025 end-semester paper is CO-wise (same pattern as the internal papers), but **only grades are available today**, so R2025 starts with the grade method. When the faculty later has question-wise university marks, the course setting `seeMethod` can be switched to question-wise (section 5.3a). Grades are always kept for the university result analysis and the slow/fast university chart.
Both tables are editable data, not code.

### 3.3 PO / PSO lists
- **R2025:** PO1–PO11, with the full text taken from the CS25C07 course handout: PO1 Engineering knowledge, PO2 Problem analysis,
  PO3 Design/development of solutions, PO4 Conduct investigations of complex problems, PO5 Engineering tool usage, PO6 The engineer
  and the world, PO7 Ethics, PO8 Individual and collaborative team work, PO9 Communication, PO10 Project management and finance,
  PO11 Life-long learning. The IT department's PSO1–PSO3 (programming proficiency; business solutions with cutting edge technologies;
  research in applied computer technologies) are seeded for the IT department. Other departments' HODs enter their own PSOs.
- **R2021:** PO1–PO12 and PSO1–PSO3. The texts are still to be provided. Until then the seed holds the codes only, and the admin can fill in the texts.
- The seed data lives in a JSON file under `/prisma/seed-data/`, so a text correction needs no code change.

---

## 4. Screens and behaviour

Navigation: left sidebar with **My courses**, and (for admins) **Faculty accounts** and **Department courses**. Inside a course there is a
stepper along the top with a progress indicator. Each step shows a green tick when complete, an amber dot when it has warnings, and a grey dot when empty.

### 4.1 Login and accounts
- **Login page:** email, password, error message "Email or password is incorrect" (never says which).
- **Admin → Faculty accounts:** list, add (name, email, temporary password), disable/enable, reset password. Email must be unique.
- **Change password** page, forced after a reset.
- **Admin → Department profile:** department name, short name, HOD name, Vision, Missions, PEOs, and the department's PSOs per regulation. Faculty see this read-only.
- **My profile:** name and designation (used in signature blocks).

### 4.2 My courses
- Table of offerings: course code and name, section, academic year, regulation, status, progress (steps completed).
- **New course** wizard: Course (pick existing in my department or create: code, name), regulation, academic year, semester type, year/sem, section, batch.
- Open a course → stepper.
- Archive / reopen.

### 4.3 Step 1: Course setup
- Course details (editable until archived).
- **Student list:** upload Excel/CSV (columns: Register Number, Name, optional Arrears) or type/paste into a grid. Preview, error list, then confirm.
  - Register numbers must be unique and non-empty. Duplicates are rejected with the row numbers.
  - Adding students later is allowed. Removing a student that has marks asks for confirmation and removes only that student's data.
- Settings (collapsed by default, defaults filled in): SEE weight (default from regulation, 0.6), PO target % (60), student CO threshold % (60), class level thresholds (60/50/45), learner thresholds (Bright 75, Weak 50, Fast 50), and for R2025 the **ESE method** (Grade, the default today, or Question-wise).
  - The SEE weight is entered as "Internal : SEE", for example 40 : 60 or 20 : 80. The two always add to 100.

### 4.4 Step 2: COs and CO-PO matrix
- Table: CO code, text, K-level. Add/remove COs (at least 1).
- Matrix grid: rows = COs, columns = the regulation's POs/PSOs. Each cell is one of `-`, `1`, `2`, `3`. Keyboard friendly (type the digit, Tab to move).
- Column **Average** row (mean of the mapped COs; "-" cells are ignored; a column with no mapped CO shows "-").
- Upload option for the same table (Excel template provided).
- **K-level** is chosen from a dropdown (K1 Remember … K6 Create) and its name is shown under the box.
- **Suggest mapping** fills the matrix by rules from the CO text (action verbs and keywords), with no AI key. The faculty reviews and corrects it. The Claude version of this is Milestone 2.
- Warning if a CO has no mapped PO/PSO at all (allowed; syllabus CS25C07 has CO1 with no mapping).
- The grid refuses duplicates and shows the same PO column only once.

### 4.5 Step 3: Internal assessment
One tab per exam: **IAT-1, IAT-2, Model**. Each exam has a switch "Conducted" (default on). IAT-1 can be switched off.

**a) Question pattern**
- Created automatically from the regulation when the exam is first opened.
- Table with one row per question (Q1…Q25). Editable fields per question/option: **CO** (required, dropdown of the course's COs), Unit, Area, KL, Complexity.
- Parts A (both) are fixed: marks and count cannot be changed.
- Part B (12-mark): each option (a)/(b) has its own CO and a list of sub-parts. Default is one sub-part of 12 marks. **Add sub-part** splits it, for example 2 + 3 + 7. Sub-parts must add up to the option's maximum, and the row shows the running total.
- "Copy pattern from another exam" button.
- Validation (blocking until fixed): every option has a CO; sub-part totals equal the option maximum; both options of a question have the same maximum; grand total is 100.
- One CO per option: the CO dropdown is single-select. (The agent in M2 will reject a paper that maps two COs.)

**b) Entry mode**
- **Question-wise** (default): needed for CO attainment.
- **Total only**: one total per student. Used for old courses or when only the total is known. Such an exam is used for the learner analysis but **not** for CO attainment, and the step shows a notice saying so.

**c) Marks entry (question-wise)**
- Grid: one row per student, columns grouped as Part A (1), Part A (3), then Part B questions 21–25 with the sub-parts of option (a) and (b) shown side by side. A header row shows the max marks and CO of each column. A right-hand column shows the live **Total**.
- The faculty types the marks. Tab/Enter moves to the next cell. Paste from Excel into a block of cells works.
- **Absent** checkbox per student. An absent student's cells are disabled and shown as "AB". The faculty enters the retest marks later by unticking Absent (the retest marks are simply that exam's marks).
- **Either/or rule:** the student attempted the option that has marks above 0 (faculty often type 0 in the option the student did not answer, and that is not an error). If marks above 0 exist in both options, the row shows a red error ("Q21: marks in both (a) and (b), keep only the one evaluated"). If neither has marks, option (a) is used with 0 and the row shows an amber warning.
- Cell validation: number from 0 to the sub-part maximum, in steps of 0.5. A blank cell in an attempted question counts as 0 and adds to the row's "blank" warning counter.
- Row status icons: ok, warning (blank cells / no option chosen), error (both options).
- Autosave on every change. A "Saved" indicator is shown. Saved changes are recorded in the audit log.

**d) Excel template and upload**
- **Download template:** one sheet "Marks". Rows 1–4 hold the question labels, sub-part labels, max marks and CO (read-only, protected). Row 5 onwards: Register No, Name (pre-filled from the student list), then one column per sub-part (both options for Part B), then Total (formula).
- **Upload:** the app reads the sheet by header labels, not by position. It checks that the register numbers match the student list, that the question labels match the pattern, and then runs the same cell validation as typing. Errors are listed per cell ("Row 14, 21(b).2: 5 exceeds the maximum of 4"). Nothing is saved until the faculty confirms. "AB" in the Total column marks the student absent.

**e) Per-exam result (shown under the grid)**
- Table: CO, maximum marks (over the students, shown as min–max because it can vary by option), % of students with CO % ≥ threshold.

**d) Question paper upload (built)**
- In the pattern editor the faculty can upload the question paper (.docx). The app reads the question table (Q.No, Unit, Area, CO, BT, Complexity, Marks) and fills the pattern for review before saving. A question that lists two COs is shown as an error to correct in the paper, as agreed (no splitting).

### 4.6 Step 4: Course end survey (public link)
**Faculty side**
- Table with 2 questions per CO. The question text is editable (the faculty types it; Claude drafts it in Milestone 2).
- **Survey link panel:** the public link (copy button), status (Draft / Open / Closed), opening and closing date and time. **Open**, **Close** and **Reopen** buttons. A QR code for the link is shown for projecting in class.
- **Progress:** number of students who responded out of the student list, and the **list of register numbers that have not responded yet** (so the faculty can remind them). Individual answers are never shown.
- **Results table** (updates as responses arrive): for each question the 5 counts (Very High 5, High 4, Average 3, Below Average 2, Low 1), total samples, percentage, and per CO: CO attainment % and level.
- Manual fallback: "Enter counts by hand" switches a question to manual counts (as in the workbook), for old courses or paper surveys. A question is either online or manual, never both.
- Validation: samples are the same for all questions (warning if not).

**Student side (public page, no login, works on a phone)**
- Page title shows the course code, name and section. The student types the **register number**. The page accepts it only if it is in the course's student list and has not responded yet. It does not show the student's name.
- Then the 2 questions per CO, each with 5 choices (Very High … Low), all required, then **Submit**.
- Messages: "Register number not found for this course", "You have already responded", "This survey is closed" or "not open yet", and "Thank you, your response has been recorded".
- One response per register number. A response cannot be edited after submitting. The faculty can delete a response only if the student asks (audit-logged).

### 4.7 Step 5: University result
**Grade method (R2021 always; R2025 by default today):**
- Upload Excel/CSV (Register Number, Grade) or type in a grid with a grade dropdown.
- A student with no grade yet shows as "Pending" and is not included in the average. A warning lists them.
- Shows the SEE attainment value per student and the class average.

**R2025 question-wise method (optional; switch on only when the faculty has question-wise university marks):**
- The end-semester exam (ESE) is entered exactly like IAT-2 or the Model Exam: a question pattern with a CO per option, a question-wise marks grid, the Excel template and the same validation. The ESE is a separate exam tab, never mixed into the internal exams.
- The Register Number + Grade list is also entered (upload or grid). If only total marks are available, the grade is suggested from the grade-band table and the faculty can correct it.
- Shows, per CO, the class percentage and level (same method as 5.1) and the grade distribution.

### 4.8 Step 6: CO attainment (read-only)
- **Locked until the university grades are entered** (decided 2026-12-26). The stepper shows "(after university result)" and the page says "Available after the university result is entered". No provisional numbers are shown before that.
- Table with rows: Internal attainment, Course end survey, Direct attainment (internal), Direct attainment (SEE), Overall direct attainment; columns CO1…COn and Average.
- For regulations with a CO target (R2025), two more rows appear: **CO target** and **Status** (Attained / Not attained), comparing the overall direct attainment with the target (see 5.4a).
- A **Provisional** badge appears if the survey or the university result is missing (see 5.5).
- Each number has an "i" popup showing how it was calculated, with the real numbers.

### 4.9 Step 7: PO attainment (read-only)
- Locked in the same way until the university grades are entered.
- PO-CO computation matrix, PO direct attainment, PO maximum, PO target, and **Attained / Not attained** per PO/PSO. A bar chart compares attainment with target.
- Export buttons: **Download 7-step workbook (Excel)**.

### 4.10 Learner analysis (separate menu inside the course)
Tabs: **IAT-1 | IAT-2 | Model | University | Summary | Overall | Assignments**. Only exams with marks appear.
- Each exam tab: table (Sl.no, Register number, Name, Arrears, Marks, Performance, Category), with Slow/Fast filter, and buttons **Print slow-learner list**, **Print fast-learner list**.
- **Summary:** class strength, slow and fast counts and percentages, and high performers for each exam and for the university result, with a clustered bar chart.
- **Mark distribution:** counts per range for each exam and the university result, with a column chart.
- **Overall:** IAT-1, IAT-2, Model (each with original and retest mark), University grade, Arrears, and **Internal marks (/40)** = (IAT-1 + IAT-2 + Model, each out of 100, effective or original as per the handout rule) scaled to 40 and rounded to the nearest integer. One row per student. (Open item 6: whether the retest or the original goes into the /40.)
- **URA:** grade-wise count and percentage and the overall pass percentage.
- Signature block at the bottom of printed pages and exported sheets: **"Faculty In-Charge (<name>, <designation>/<dept short>)" on the left and "HOD/<dept short>" on the right.** The designation comes from the faculty profile.
- Button **Download course file (Excel)**: Summary, per-exam Analysis, Slow and Fast lists, University, URA, Mark Distribution and Overall sheets, each with the college logo and the signature block.
- **Students with no marks and not marked Absent** are in neither list; a yellow notice on the exam tab says how many and points to step 3.
- **Lists use the mark in the test itself** (the original mark), so a student stays on the slow list, circular and retest sheet after the retest mark is entered. The table's Category and the counts use the effective mark (retest replaces the original).
- **Word documents** (below each exam table, college logo in the header, Faculty left and HOD right): **Circular and minutes** for slow learners and for fast learners (the faculty fills circular date, meeting date, time, venue and chairperson; the fast-learner wording uses the course's limit, for example "scored 50 marks and above"); **Slow learners retest marks sheet** (Marks column from the retest marks entered).
- **Assignments tab:** Assignment I lists the fast learners of IAT-1 and Assignment II those of IAT-2 (all students if that exam has no marks yet). The faculty types marks out of 10 and saves; **Download marks sheet (Word)**. Course file only.
- **Impact analysis page (to build):** slow learners in IAT-1, IAT-2, Model and University, before retest against the university result, with analysis text and staff feedback. Locked until university grades exist.
- **Action plan tab:** per slow learner the problem, guidance and action taken (suggested from marks and arrears, edited by the faculty); **mentoring record** and **parents meeting letters** as Word files.

### 4.11 Course file (built in part, ahead of Milestone 3)
- **Course file** button beside Learner analysis. Records and marks here never change CO attainment.
- **Checklist:** the college's 21 sections, common to all departments. Each item is *From the app* (ticks itself when the data exists), *Paper / handwritten* (the faculty ticks it) or *Coming later* (course handout, impact analysis).
- **Flipped class:** 5 sessions (details and MCQs, typed or pasted; **Suggest with AI** (Gemini API free tier, `GEMINI_API_KEY`) drafts activities, remarks and views into the empty fields and offers material searches; the faculty picks the links), marks out of 10 each; Word reports, MCQ sheet with answer key, evaluation records and consolidated marks. A pasted question without four options or an answer is left out and reported.
- **Project (PBL):** batches in register order, title, abstract, 4 weekly progress notes, 3 reviews out of 20 (average, rounded); Word list, abstracts, review sheets and consolidated marks.
- **Content beyond the syllabus:** topic, MCQs, marks out of 10; Word MCQ sheet and evaluation record.
- **Open hours:** the faculty records each visit (date, time, students from the class list, topic, doubt, clarification, material); landscape Word semester report with signature column, attendance and most-asked topics. Ticks checklist section 16 Reports and Attendance.
- Not built yet: public auto-graded quiz link, evidence uploads, shared calendars, HOD final review, ZIP/PDF package.

---

## 5. Calculation rules

All calculations live in one pure TypeScript package (`/packages/engine`) with no database and no UI. The server calls it; tests call it directly.
Values are kept at full precision. Display is rounded to 2 decimals. Percentages are shown to 1 decimal.

### 5.1 Internal CO attainment
Inputs: conducted question-wise exams, the question pattern (CO per option), and the marks. The **ESE (R2025) is never included here**; the same procedure is run on it separately in 5.3a.

For each student `s` and each CO `c`:
1. **Attempted items:** every Part A question, plus for each Part B question the option chosen (rule 4.5 c), across all conducted question-wise exams. Absent students and students with no marks at all in every exam are excluded from the class (see below).
2. `max(s,c)` = sum of the max marks of the sub-parts the student attempted whose option maps to `c`.
3. `obtained(s,c)` = sum of the student's marks on those sub-parts (blank = 0).
4. If `max(s,c) = 0`, the student is **not counted** for `c`. Otherwise `pct(s,c) = obtained ÷ max × 100`.

For each CO `c`:
5. `eligible(c)` = number of students counted for `c`.
6. `above(c)` = number of those with `pct(s,c) ≥ studentThreshold` (default 60).
7. `classPct(c) = above(c) ÷ eligible(c) × 100`.
8. `level(c)`: `classPct ≥ 60 → 3`, `≥ 50 → 2`, `≥ 45 → 1`, otherwise `0` (thresholds from settings).
9. If `eligible(c) = 0` (no exam covers the CO yet), the CO shows "No data" and the final step stays provisional.

Students excluded from the whole class: those marked Absent in **every** conducted exam. A student absent in one exam is counted using the exams they have marks for.

### 5.2 Course end survey
For each survey question `q` with counts `n5..n1` (Very High…Low) and `T = n5+…+n1`:
- `questionPct = (5·n5 + 4·n4 + 3·n3 + 2·n2 + 1·n1) ÷ (5·T) × 100`.
- `coSurveyPct(c) = mean(questionPct)` of the CO's 2 questions.
- `surveyLevel(c)` uses the same class thresholds (60/50/45 → 3/2/1, else 0).
- If `T = 0` for a question, that CO's survey is "No data".

### 5.3 Direct attainment
For each CO `c`:
- `directInternal(c) = 0.8 × internalLevel(c) + 0.2 × surveyLevel(c)`  (80:20, fixed).
- `see(c)` depends on the course setting `seeMethod`: **GRADE** (R2021: `mean(attainmentValue(grade))` over students with a grade; R2025 by default today: the criteria method, `level(classPct)` where `classPct` is the share of students at or above the cut grade), the same value for every CO. **QUESTION_WISE** (R2025, only when question-wise ESE marks exist): the ESE level of the CO from 5.3a.
- `overall(c) = wInt × directInternal(c) + wSee × see(c)`, where `wInt + wSee = 1`, and `wSee` is the offering setting (default 0.6, which is "40 : 60"; a 20 : 80 course uses 0.8).
- The Average column is the plain mean over COs.

### 5.3a End-semester attainment, R2025 question-wise method (used only when the marks are available)
Apply the procedure of 5.1 (steps 1–8, with the same student threshold and class thresholds) to the **ESE exam only**. The result `seeLevel(c)` (0–3) is `see(c)`. If the ESE has not been entered, `see(c)` is "No data" and the result is provisional (5.5).

### 5.4 PO attainment
For each CO `c` and PO/PSO `p` with mapping level `m(c,p)` in {1,2,3}:
- `computation(c,p) = overall(c) × m(c,p) ÷ 3`. Unmapped cells stay blank.
- `directPO(p) = mean over mapped COs of computation(c,p)`.
- `maxPO(p) = mean over mapped COs of m(c,p)`.
- `target(p) = poTargetPct ÷ 100 × maxPO(p)` (default 60%).
- `attained(p) = directPO(p) ≥ target(p)`.
- A PO with no mapped CO shows "-" and is not scored.

### 5.4a CO target (regulations that define one; R2025)
- `coAvgMapping(c)` = mean of the CO's mapped levels (the CO's row average, "-" ignored).
- `coTarget(c) = coTargetPct ÷ 100 × coAvgMapping(c)` (R2025: 80%). Example: a CO with row average 2.0 has target 1.60.
- `coAttained(c) = overall(c) ≥ coTarget(c)`.
- A CO with no mapped PO/PSO (CS25C07 CO1) has no target yet. It shows "No target. Map this CO to a PO/PSO to get one." The faculty can add a mapping, and the target then appears automatically.
- R2021 has no CO target: the rows are hidden.

### 5.5 Provisional results
- Missing survey for a CO: `directInternal = internalLevel`, with the 80:20 weights ignored, and the CO is flagged provisional.
- Missing university results (no grade for any student): `overall = directInternal`, flagged provisional.
- A provisional number is shown with a badge and is never exported without the word "Provisional" in the heading.
- When all inputs exist the badge disappears automatically.

### 5.6 Rounding
The workbook rounded the SEE value (2.5357…) to 2.54 before combining. The app does **not** round intermediate values (open item 3).

---

## 6. Learner analysis rules

Uses each student's **total** for the exam (question-wise totals are summed automatically; total-only exams use the typed total).

**Scope of the two classifications.** The *Performance* bands (Weak, Average, Bright) and the *Category* bands (Slow, Fast) exist **only inside the slow/fast learner analysis**. They have no effect on CO attainment. Category has exactly two values.

For each exam and student, with `m` = the **effective mark**: the improvement retest mark if the faculty has entered one for that exam,
otherwise the original exam total:

| Rule | Condition | Result |
|---|---|---|
| Absent | `ExamStudent.absent` and no marks | Performance "Absent", Category "Absent". Counted in class strength; not counted as slow or fast. |
| Performance | `m > 75` | Bright |
| | `50 ≤ m ≤ 75` | Average |
| | `m < 50` | Weak |
| Category | `m ≥ 50` | Fast Learner |
| | `m < 50` | Slow Learner |

University result:
- **Slow** = failed grade (R2021: U, RA, SA, W; R2025: U, SA, WC). **Fast** = passed. This follows the old chart (8 slow / 52 fast, where the 8 are the failed grades), and you confirmed it.
- Mark-range bucket for a grade comes from the regulation's grade table. R2021: O → 91–100, A+ → 81–90, A → 71–80, B+ → 61–70, B → 50–60. R2025: S → 91–100, A+ → 81–90, A → 71–80, B+ → 66–70, B → 61–65, C+ → 56–60, C → 50–55. Failed grades → "Fail (below 50)".

Mark-range buckets for exams: 0–10, 11–20, 21–30, 31–40, 41–49, 50–60, 61–70, 71–80, 81–90, 91–100. The total is rounded to the nearest whole number first; then the bucket is chosen by the lower bound (a mark of 49.6 rounds to 50 and falls in 50–60).

Other outputs:
- **Summary:** per exam: class strength (all students), slow, fast, absent, **high performers**, and the percentage of slow learners and of high performers (the table used in the impact analysis).
- **URA:** for each grade: count and % of students; pass % = students without a failed grade ÷ students with a grade.
- **Arrears:** the `Student.arrears` value (entered or uploaded in Step 1).
- **Improvement retest:** an optional extra total mark per student per exam, **entered by the faculty** after the retest. When present it **replaces** the original mark for Performance, Category, the slow/fast lists and the impact figures. The original mark is always kept and shown next to it (columns "Original" and "Retest") in the tables and the Overall sheet.
  - The retest is a total only, so it is **not** used in CO attainment, which uses the original question-wise marks (an absent student's catch-up marks are entered as the normal marks, see 4.5 c).
  - The **impact analysis compares the before-retest (original) marks with the university result.** The Summary therefore shows two sets of counts: **before retest** (used for the impact analysis) and **after retest** (used for the learner lists).
- **High performers:** exams: Performance = Bright (see open item 1 for the threshold). University: the top three grades of the regulation (R2021: O, A+, A; R2025: S, A+, A).
- The Fast/Slow, Bright/Weak thresholds are the offering settings. Changing them recalculates the tables immediately.

---

## 7. Excel exports

### 7.1 7-step workbook (`<CourseCode>_<Section>_<AcademicYear>_COPO.xlsx`)
Sheets in the order of the old workbook, each starting with "Department of <department>", course code and name:
1. **CO_PO Mapping Matrix**: course details, COs with K-levels, matrix, Average row, legend.
2. **Internal CO Attainment**: for each conducted exam the question-wise marks with CO row and max row; then per student CO marks, CO %, and the class-level table (CO, above-threshold count, class %, level).
3. **Course End Survey**: the 2×CO table (counts, samples, %, CO %, level) and the level description table.
4. **Semester End Exam Attainment**: students, grade, attainment value, average; the grade table.
5. **CO and PO Attainment**: CO attainment block and CO/PO mapping matrix.
6. PO-CO computation matrix.
7. PO attainment: maximum, target, direct attainment, Attained/Not attained.
Values are exported as numbers. Calculated cells are plain values (formulas are not required, and the tool is the source of truth).

Built in stage 7: button **Download 7-step workbook (Excel)** in the course header (owner and department HOD). Sheet 2 holds, for each conducted question-wise exam, the question-wise marks with the CO row and the maximum row, each student's CO %, and the class table. Sheet 4 lists the grade of each student and whether it counts (grade at or above the cut grade). A **Provisional** line appears under sheet 5 when the survey or the university result is incomplete. Every sheet has the college logo and the signature block (Faculty In-Charge on the left, HOD on the right).

Step guide (A19): a one-sentence "What to do here" line and a **Next step** link appear under the stepper on every step.

### 7.2 Course file (`<CourseCode>_<Section>_<AcademicYear>_SL_FL.xlsx`)
Sheets: one analysis sheet per conducted exam (table), one Slow-learner and one Fast-learner list per exam, **Summary** (table + chart image),
**Mark distribution** (table + chart image), **Overall**, **URA**. Header: department, course code and name, batch, semester.
Each list sheet and analysis sheet ends with the signature block. Charts are embedded as PNG images (rendered on the server).

### 7.3 Templates (downloads)
- Student list (Register Number, Name, Arrears).
- CO-PO matrix.
- Marks, per exam (section 4.5 d).
- University grades (Register Number, Grade).

---

## 8. Validation and messages

All messages are in plain English and say what to do.

| Where | Rule | Message (example) |
|---|---|---|
| Student list | duplicate register number | "Register number 811325205001 appears twice (rows 4 and 19)." |
| Pattern | sub-parts do not add up | "21(a) sub-parts add up to 10. They must add up to 12." |
| Pattern | missing CO | "Q14 has no CO. Choose one." |
| Marks | out of range | "Row 14, 21(b).2: 5 exceeds the maximum of 4." |
| Marks | both options | "Q21: marks in both (a) and (b). Keep only the option that was evaluated." |
| Marks | no option | "Q22: no marks in (a) or (b). Option (a) is used with 0." (warning) |
| Marks | blank cells | "3 blank cells will be counted as 0." (warning) |
| Survey | counts differ | "Question 3 has 60 samples but the others have 62." (warning) |
| Grades | unknown grade | "Grade 'AA' is not in the grade table." |
| Upload | unknown register number | "Register number 811325205999 is not in the student list." |
| Engine | CO with no data | "CO4 has no question in the conducted exams." |

Errors block saving that step's data; warnings never block.

---

## 9. Technical structure

```
/apps/web          Next.js (App Router), Tailwind, server actions / route handlers
/packages/engine   Pure calculation code (internal, survey, direct, PO, learner analysis) + unit tests
/packages/excel    ExcelJS read/write: templates, uploads, the two export layouts
/prisma            schema.prisma, migrations, seed (regulations, grade table, POs)
/scripts           create-admin.ts
/docker            (not built) Dockerfile for deployment, decided later
```

- **As built:** Next.js 16 (App Router, Turbopack), Prisma 7 with the pg adapter, a free **Neon PostgreSQL** project (Singapore) with `production` and `dev` branches, no Docker. Login is a signed session cookie (8 hours) with the role read from the database on every request; accounts are created only by the department admin (Neon's managed sign-up is not used). Word files use the `docx` library, Excel files ExcelJS, the college logo is stored in `apps/web/src/lib/logo.ts` and `apps/web/public`. The database is far from the laptop, so writes use bulk statements and every action reports a database interruption as "Nothing was lost. Please try again".
- **Admin bootstrap:** `npm run create-admin -- --department "Information Technology" --short IT --name "<HOD name>" --email <email>` creates the department and its first admin with a temporary password that must be changed at first login. (Default for open item 5.)
- **Seed:** regulations R2021 and R2025, their PO rows (codes only until the texts arrive), R2021/R2025 grade table.
- **Security:** HTTPS only in production; CSRF protection; parameterised queries (Prisma); upload size limit 5 MB, `.xlsx`/`.csv` only, parsed server-side and never executed; rate-limited login; audit log on marks, uploads and account changes.
- **Public survey page:** the link token is random and unguessable; the page and its submit endpoint are rate-limited per IP address and per register number (for example 20 requests per minute); a closed or draft link answers with the same "not available" page; no student name or other personal data is returned by the public endpoints; input is validated on the server (register number format, 5 allowed values).
- **Privacy:** student register numbers and names are personal data. They are stored only in the app database. No student data leaves the system in Milestone 1 (the Claude agent arrives in M2).
- **Performance:** a course has about 60–70 students and 25 questions per exam. The marks grid must stay responsive (virtualised only if needed). A full recalculation and export must finish in under 3 seconds.
- **Browsers:** current Chrome, Edge, Firefox. Usable on a laptop screen (1366 × 768). The faculty screens need no mobile layout. **The public survey page must work well on phones** (students use phones), at 360 px width.
- **Backups:** daily database backup (configured at deployment).

---

## 10. Tests and acceptance

### 10.1 Unit tests for the engine (automatic)
1. **Level thresholds:** classPct 60/59.9/50/49.9/45/44.9 → 3/2/2/1/1/0.
2. **Per-student CO max with either/or:** a student who chose 21(a) (CO2) and another who chose 21(b) (CO3) have different `max` per CO.
3. **Option rule:** both options filled → error; neither → option (a), 0.
4. **Absent handling:** absent in all exams is excluded; absent in one exam uses the rest.
5. **Survey formula:** counts 43/11/3/3/2 (T = 62) → question % 89.03; CO1 questions 89.03 and 88.71 → CO % 88.87 → level 3.
6. **Direct and overall:** levels and SEE as in section 10.2.
7. **PO calculations:** mapping with "-" cells; a PO column with no mapping.
8. **Learner rules:** boundaries 76/75/50/49.5 for Performance and 50/49 for Category; absent student; a retest mark replaces the original (29 → 59 changes Slow to Fast and Weak to Average) while the original stays stored.
9. **Buckets:** 10, 11, 49, 49.6, 50, 60, 100.
12. **R2025 grade criteria:** 40 of 62 graded students at B or above → 64.5% → level 3; 31 of 62 → 50% → level 2; 27 of 62 → 43.5% → level 0; boundaries at 60 / 59.9 and 45 / 44.9.
11. **ESE (R2025):** the same 5.1 procedure on the ESE exam gives `see(c)` per CO, ESE marks never enter the internal attainment, and R2021 still uses the grade average.
10. **CO target:** CO row average 2.0 at 80% → 1.60; a CO with no mapping → "No target"; R2021 → no target rows.

### 10.2 Golden test from the CS3551 workbook
Input the workbook's **stage values**, and check the engine reproduces the later stages (tolerance ±0.0005):

| Stage | Input / expected |
|---|---|
| Internal attainment (input, workbook values) | CO1–CO5 = 1.7576, 1.5758, 1.7576, 2.6364, 2.0303 |
| Survey level (input) | 3, 3, 3, 3, 3 |
| Direct internal = 0.8 × internal + 0.2 × survey | 2.0061, 1.8606, 2.0061, 2.7091, 2.2242 |
| SEE (input, the workbook's rounded value) | 2.54 |
| Overall direct (weights 40 : 60) | 2.3264, 2.2682, 2.3264, 2.6076, 2.4137 |
| PO-CO computation, CO1 row (matrix of Step 5) | PO1 0.7755, PO3 2.3264, PO10 1.5509, PSO1 2.3264 |
| PO direct attainment | PO1 1.6053, PO2 1.1064, PO3 1.7435, PO4 1.5981, PO5 1.5962, PO9 1.8896, PO10 1.4411, PO11 0.9513, PO12 1.9174, PSO1 2.3264, PSO2 1.3959, PSO3 1.7060 |
| PO maximum | PO1 2.0, PO2 1.4, PO3 2.2, PO4 2.0, PO5 2.0, PO9 2.4, PO10 1.8, PO11 1.2, PO12 2.4, PSO1 3.0, PSO2 1.8, PSO3 2.2 |
| Target at 65% (workbook) | PO1 1.3, PO2 0.91, PO3 1.43 |
| Target at 60% (app default) | PO1 1.2, PO2 0.84, PO3 1.32 |

Known workbook problems, to be recorded in the test file and **not** reproduced:
- The workbook's internal value (1.7576) is an average of student levels. The app uses the class percentage method (5.1), so this input is used only to test the downstream formulas.
- The workbook's SEE average (2.5357) does not match its own 62 student grades, which average **2.2903** (4 O, 10 A+, 18 A, 22 B+, 2 B, 6 U). The engine keeps a grade-average function for future regulations, and its unit test uses the real grades and expects 2.2903. It is not exposed in R2025.
- The workbook's PSO columns (Step 6) use CO1's overall value (2.3264) for every CO, so its PSO1 / PSO2 / PSO3 direct attainment (2.3264, 1.3959, 1.7060) are wrong. The engine gives 2.3885, 1.4204, 1.7345. The golden test checks the PO columns against the workbook and the PSO columns against the correct formula.
- The golden test calls the engine directly with the workbook's numbers, so it does not need R2021 to be seeded.
- Step 1 and Step 5 hold different CO-PO matrices. The golden test uses the Step 5 matrix (it is the one the later stages were computed from).

### 10.3 Learner analysis test
Load the OOP course file's IAT-1 sheet (60 students): expected Performance counts and Category counts are computed by the rules in section 6. The workbook's own results are not used as expected values (the workbook has errors).

Checked on 2026-12-26 against `OOP Course File 2025-26 SL & FL.xlsx` (CS25C07, II-A, 61 students):
- **IAT-2 and Model:** the app's question-wise totals are identical to the sheet's marks (58 of 58 and 57 of 57 students with marks). Performance and Category follow the rules in section 6 on every row.
- **Absent students:** the sheet counts an absent student ("A") as a Slow Learner (IAT-2: 22 = 19 + 3 absent; Model: 23 = 19 + 4 absent). The app keeps **Absent** as its own group by decision of the faculty, so its slow count is 19 in both.
- Known sheet problems, not reproduced: **IAT-I** uses an old three-way category (Slow below 60, Average 60 to 80, Fast above 80), giving 31 / 19 / 10, whereas the rule in section 6 gives 15 slow and 43 fast of the 58 who wrote it; **Model** rows of absent students keep a stale "Bright" Performance copied from IAT-II; one IAT-II row (811325205301, 19 marks) has no Performance.

### 10.4 Acceptance checklist (Milestone 1)
| # | Test | Passes when |
|---|---|---|
| A1 | HOD creates a faculty account | Faculty can log in; a disabled account cannot |
| A2 | Faculty A tries to open Faculty B's course (URL typed) | "Not found" page |
| A3 | Admin of department X opens a course of department Y | "Not found" page |
| A4 | New course (CS25C07, R2025) with a 60-student list upload | Student table shows 60 rows; duplicates rejected |
| A5 | Enter CO1–CO4 and the matrix from the CS25C07 syllabus | Averages computed; CO1 row all "-" accepted |
| A6 | Open IAT-2: pattern shows 25 questions; set COs from the AT-II paper (21a=CO2, 21b=CO3, …); a 25(a) with two COs is not possible in the UI | Pattern totals 100; validation passes |
| A7 | Add sub-parts 4 + 8 to 22(b); sub-parts that add to 11 | Error until corrected |
| A8 | Download the Marks template, fill 5 students, upload | 5 students loaded; an out-of-range cell is listed with row and column |
| A9 | Student with marks in both 21(a) and 21(b) | Red error; blocks "step complete" |
| A10 | Mark one student Absent, then untick and enter retest marks | CO % uses the retest marks |
| A11 | Switch IAT-1 to "not conducted" | IAT-1 ignored in CO attainment and shown as "Not conducted" in learner analysis |
| A12 | Enter survey counts by hand as in the workbook | CO % and level match the workbook (88.87, 3) |
| A12a | Open the survey link on a phone, answer as 3 students, submit; one student tries twice; an unknown register number | Counts update; the second attempt and the unknown number are refused with the right message |
| A12b | Close the survey, then open the link again | "This survey is closed"; results stay |
| A13 | Upload 62 R2025 grades (for example 40 at B or above) | Class % 64.5 and level 3 are shown, with the grade distribution |
| A14 | Open Step 7 | PO values and Attained flags are consistent with the engine tests |
| A15 | Remove survey data | Results marked Provisional |
| A16 | Learner Analysis: change Fast threshold from 50 to 60 | Tables and counts update immediately |
| A17 | Print the Slow-learner list | One page, with the signature block, no navigation bars |
| A18 | Export the 7-step workbook and the course file | Both open in Excel with correct numbers and embedded charts |
| A19 | A new faculty member completes a course end-to-end with only the on-screen help | No training needed (test with two faculty). Built: a "What to do here" line and a Next step link on every step. **Test with two faculty still to do.** |

---

## 11. Build order inside Milestone 1

| Stage | Content | Done when | Status |
|---|---|---|---|
| 1 | Repository, Docker, Prisma schema, seed, create-admin script, login, roles, faculty accounts | A1–A3 | **Done** |
| 2 | Courses, student list upload, CO and matrix screens | A4–A5 | **Done** |
| 3 | Engine: internal, survey, direct, PO (with tests 10.1 and 10.2) | Unit tests green | **Done** (79 tests) |
| 4 | Question pattern editor, marks grid, Excel template/upload, absent and either/or rules | A6–A11 | **Done** |
| 5 | Survey (public link and results), university grades, CO attainment and PO attainment screens | A12–A15 | **Done** (steps 6 and 7 lock until the university result) |
| 6 | Learner analysis, print lists, charts | A16–A17, test 10.3 | **Done**, plus Word documents, assignments and the Excel course file |
| 7 | Excel exports, stepper and help text, polish | A18–A19 | **Built** (7-step workbook, step guide); A19 test pending |

---

## 12. Decisions and open items

### Decided
| Topic | Decision |
|---|---|
| **Regulation scope** | **R2025 only** from now on. R2021 is not built; regulations remain data. |
| **Survey** | The **public link is part of Milestone 1** (section 4.6). |
| Survey privacy | The register number is stored with each response only to stop duplicates and to list who has not responded. Faculty never see individual answers. |
| Survey closing | The faculty sets an automatic closing date and time (the faculty can also close it by hand). |
| Assignment audience | Fast learners (50 and above) identified after AT-1. The source exam can be changed, and students ticked or unticked, by the faculty. ("81" in your earlier message was "AT-1".) |
| R2025 grade cut | Grade **B or above** counts as "scored 60% or more" (assumed; no objection raised). |
| Rounding | Full precision internally, 2 decimals on screen. |
| University slow/fast | Slow = failed grade, Fast = passed. |
| Incomplete data | Missing survey or university results show a "Provisional" badge until entered. |
| First HOD account | Created by a script at deployment. |
| Thresholds | The faculty can edit the 60/50/45 class thresholds and the learner thresholds. |
| Signature block | Faculty In-Charge on the left, HOD on the right. |
| R2025 PO and PSO texts | Taken from the CS25C07 handout (section 3.3). |
| R2025 grade bands | From the user's grade-band sheet (section 3.2a). |
| **Learner criteria** | **Category (two values only): below 50 = Slow Learner, 50 and above = Fast Learner. Performance (three values): below 50 = Weak, 50–75 = Average, above 75 = Bright.** Both apply only to the slow/fast learner analysis. |
| Retest marks | Entered by the faculty. The retest mark replaces the original for Category and the learner lists. The impact analysis uses the **before-retest** marks against the university result (section 6). |
| University high performers | The top three grades of the regulation (R2021: O, A+, A; R2025: S, A+, A). Exam high performers = Bright. |
| CO target | R2025 only: 80% of the CO's average mapping value (section 5.4a). A CO with no mapping gets a target once the faculty maps it. |
| R2025 end-semester | The R2025 university paper has the same pattern as the internal papers (10 × 1, 10 × 3, 5 × 12 either/or, 100 marks) and is CO-wise, so the same criteria as the internal exams apply when question-wise marks exist (5.3a). **Only grades are available today**, so R2025 starts with the grade method, judged with the CO-PO attainment criteria (share of students at or above the cut grade, mapped to a level by 60/50/45), and can be switched later. |
| Internal : survey weights | Fixed at 80 : 20. Only Internal : SEE is editable. |
| Internal marks (/40) | Milestone 1: exams only, as in the handout: (AT-1 + AT-2 + Model, out of 300) scaled to 40 and rounded. A per-course setting can later switch to "Syllabus weights" once the HOD sets the rule. |
| Assignments, quiz, flipped classroom, project marks | Recorded for the course file only. They never affect CO attainment (they may later, if the HOD provides rubrics). |
| Assignment audience | Fast learners (50 and above) from the exam list. |
| Absent students | Kept as their own group **Absent**, not counted as slow or fast (decided 2026-12-26, after the comparison with the old sheet, which counted them as slow). Faculty enters the retest marks later. |
| Steps 6 and 7 | Locked until the university grades are entered; no provisional numbers before that. |
| Impact analysis | Built after the university grades are available. It stays locked until then. |
| Learner documents | Generated as Word (.docx) with the college logo as header: circular and minutes (slow and fast), retest marks sheet, assignment marks sheets. Fast-learner wording follows the course setting, not the old "more than 80". |
| Mapping suggestion | Rule-based in Milestone 1 (no AI key). The Claude version is Milestone 2. |
| Either/or marks | Zeros typed in the unanswered option are not a conflict; marks above 0 in both options are. |
| Database and hosting while building | Neon free PostgreSQL (Singapore) with a `dev` branch; no Docker; final hosting decided at deployment. |
| Production hosting (decided 2026-12-27) | Vercel (Pro) for the app and Neon (Launch) for the database, both in Singapore. Separate production database; restore window up to 7 days, plus a daily export kept outside Neon. Not deployed yet. |

### Changes made during the build (differences from the first draft)
- Login is a custom signed cookie, not Auth.js; admin-created accounts only.
- Neon PostgreSQL instead of Docker for development; Docker removed from the structure for now.
- K-level dropdown with descriptions; rule-based "Suggest mapping".
- Question paper (.docx) upload fills the pattern.
- Either/or zero rule (above).
- Survey register-number errors say which class list the number must belong to.
- Learner lists use the original mark; Absent kept separate; notice for students with no marks.
- Steps 6 and 7 locked until the university grades exist.
- Word documents, assignments tab, Excel course file, 7-step workbook, college logo, step guide (sections 4.10 and 7).
- Checked against the old OOP sheet: IAT-2 and Model marks identical for every student; differences recorded in 10.3.

### Open
| # | Item | Needed for |
|---|---|---|
| 1 | Internal marks out of 40: confirm that conducted exams are averaged as a percentage and scaled to 40, with the retest mark used where it exists (asked, not yet answered). | Overall sheet |
| 2 | Impact analysis format (build after the university grades are entered; sample: `Impact Analysis & Recommentations_TOC.pdf`). | Impact analysis |
| 3 | Slow-learner action plan: wording and table layout. | Course file |
| 4 | A19 test with two faculty. | Acceptance |
| 5 | Optional extra check on the public survey link (for example a class password), asked and not answered. | Survey |
| 6 | HOD department profile screen (vision, mission, PEOs): built (**Department profile** in the HOD menu). The course handout that uses it is still to build. | Milestone 3 |
| 8 | The flipped class report shows the department name only under Department / Programme; a programme name (for example B.Tech) is not stored. | Course file |
| 7 | Delete the made-up test course ZZTEST1 and the test accounts before real use. | Cleanup |
