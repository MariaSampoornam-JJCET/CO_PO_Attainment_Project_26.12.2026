// R2025 PO and PSO texts, taken from the CS25C07 course handout (2026-27 odd).
// PSOs belong to a department; these are the Information Technology PSOs.
export type PoSeed = { code: string; kind: "PO" | "PSO"; title: string; text: string; order: number };

export const R2025_POS: PoSeed[] = [
  { code: "PO1", kind: "PO", title: "Engineering knowledge", text: "Apply the knowledge of mathematics, natural science, computing, and engineering fundamentals and an engineering specialisation to the solution of complex engineering problems.", order: 1 },
  { code: "PO2", kind: "PO", title: "Problem Analysis", text: "Identify, formulate, and analyse complex engineering problems, reaching substantiated conclusions with consideration for the holistic nature of the problem.", order: 2 },
  { code: "PO3", kind: "PO", title: "Design/Development of solutions", text: "Design creative solutions for complex engineering problems and design systems, components, or processes to meet identified needs — with consideration for public health and safety, and cultural, societal, and environmental factors. Sustainability is now intrinsic to design.", order: 3 },
  { code: "PO4", kind: "PO", title: "Conduct investigations of complex problems", text: "Conduct investigations of complex engineering problems using research-based knowledge and research methods, including design of experiments, analysis and interpretation of data, and synthesis of information to provide valid conclusions.", order: 4 },
  { code: "PO5", kind: "PO", title: "Engineering Tool Usage", text: "Create, select, and apply appropriate techniques, resources, and modern engineering and IT tools, including prediction and modelling — recognising their limitations — to solve complex engineering problems.", order: 5 },
  { code: "PO6", kind: "PO", title: "The Engineer and the World", text: "Analyse and evaluate societal and environmental aspects while solving complex engineering problems, considering their impact on sustainability with reference to economy, health, safety, legal frameworks, culture, and the environment.", order: 6 },
  { code: "PO7", kind: "PO", title: "Ethics", text: "Apply ethical principles and commit to professional ethics, human values, diversity, and inclusion; and adhere to relevant national and international laws", order: 7 },
  { code: "PO8", kind: "PO", title: "Individual and Collaborative Team Work", text: "Function effectively as an individual, and as a member or leader in diverse and multi-disciplinary teams.", order: 8 },
  { code: "PO9", kind: "PO", title: "Communication", text: "Communicate effectively and inclusively within the engineering community and with society at large — comprehending and writing effective reports and design documentation, and making effective presentations — considering cultural, language, and learning differences.", order: 9 },
  { code: "PO10", kind: "PO", title: "Project management and finance", text: "Apply knowledge and understanding of engineering management principles and economic decision-making, and apply these to one's own work, as a member and leader in a team, to manage projects in multi-disciplinary environments.", order: 10 },
  { code: "PO11", kind: "PO", title: "Life-long learning", text: "Recognise the need for, and have the preparation and ability for, independent and life-long learning, adaptability to new and emerging technologies, and critical thinking in the broadest context of technological change.", order: 11 },
  { code: "PSO1", kind: "PSO", title: "PSO1", text: "Have proficiency in programming skills to design, develop and apply appropriate techniques, to solve complex engineering problems.", order: 12 },
  { code: "PSO2", kind: "PSO", title: "PSO2", text: "Have knowledge to build, automate and manage business solutions using cutting edge technologies.", order: 13 },
  { code: "PSO3", kind: "PSO", title: "PSO3", text: "Have excitement towards research in applied computer technologies", order: 14 },
];
