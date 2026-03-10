import { GoogleGenAI } from "@google/genai";
import { AnalysisResult, JobRole, ROLE_REQUIREMENTS } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function analyzeResume(resumeText: string, jobRole: JobRole): Promise<Omit<AnalysisResult, 'id' | 'userId' | 'createdAt'>> {
  const requirements = ROLE_REQUIREMENTS[jobRole];
  
  const prompt = `
    You are an expert AI Resume Analyzer. Analyze the following resume text against the requirements for a ${jobRole}.
    
    Job Requirements: ${requirements.join(", ")}
    
    Resume Text:
    ${resumeText}
    
    Provide a detailed analysis in JSON format with the following structure:
    {
      "score": number (0-100 overall match),
      "skillMatch": number (0-100 percentage of required skills found),
      "matchedSkills": string[] (skills from the requirements found in the resume),
      "missingSkills": string[] (skills from the requirements NOT found in the resume),
      "suggestions": string[] (specific, actionable advice to improve the resume for this role)
    }
    
    Focus on being accurate and helpful. If the resume is completely unrelated, give a low score.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      jobRole,
      score: result.score || 0,
      skillMatch: result.skillMatch || 0,
      matchedSkills: result.matchedSkills || [],
      missingSkills: result.missingSkills || [],
      suggestions: result.suggestions || [],
      resumeText,
    };
  } catch (error) {
    console.error("AI Analysis failed:", error);
    // Fallback to basic keyword matching if AI fails
    const matched = requirements.filter(skill => 
      resumeText.toLowerCase().includes(skill.toLowerCase())
    );
    const missing = requirements.filter(skill => 
      !resumeText.toLowerCase().includes(skill.toLowerCase())
    );
    const skillMatch = Math.round((matched.length / requirements.length) * 100);
    
    return {
      jobRole,
      score: skillMatch,
      skillMatch,
      matchedSkills: matched,
      missingSkills: missing,
      suggestions: ["Consider adding more keywords related to the job description.", "Highlight your experience with specific tools mentioned in the requirements."],
      resumeText,
    };
  }
}
