export interface AnalysisResult {
  id?: string;
  userId: string;
  jobRole: string;
  score: number;
  skillMatch: number;
  matchedSkills: string[];
  missingSkills: string[];
  suggestions: string[];
  resumeText: string;
  createdAt: any;
}

export type JobRole = 'Web Developer' | 'Data Analyst' | 'Software Engineer' | 'Product Manager' | 'UI/UX Designer';

export const JOB_ROLES: JobRole[] = [
  'Web Developer',
  'Data Analyst',
  'Software Engineer',
  'Product Manager',
  'UI/UX Designer'
];

export const ROLE_REQUIREMENTS: Record<JobRole, string[]> = {
  'Web Developer': ['React', 'JavaScript', 'TypeScript', 'HTML', 'CSS', 'Tailwind', 'Node.js', 'Git', 'REST API'],
  'Data Analyst': ['Python', 'SQL', 'Excel', 'Tableau', 'Power BI', 'Statistics', 'Data Visualization', 'Pandas', 'NumPy'],
  'Software Engineer': ['Java', 'Python', 'C++', 'Data Structures', 'Algorithms', 'System Design', 'Git', 'Unit Testing', 'Docker'],
  'Product Manager': ['Product Roadmap', 'Agile', 'Scrum', 'Market Research', 'User Stories', 'Stakeholder Management', 'Analytics', 'UX Design'],
  'UI/UX Designer': ['Figma', 'Adobe XD', 'User Research', 'Prototyping', 'Wireframing', 'Visual Design', 'Interaction Design', 'Typography', 'Color Theory']
};
