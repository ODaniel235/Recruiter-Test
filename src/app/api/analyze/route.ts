// app/api/analyze-application/route.ts
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

// -------- Config & Client --------
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Feature flags
const ENABLE_VIDEO_ANALYSIS = true; // set to false to fully disable video path
const ENABLE_FER_PLACEHOLDERS = false; // keep false for zero-lag; true if you want to return stub emotion objects

// Models & limits
const CHAT_MODEL = "gpt-4o-mini";
const WHISPER_MODEL = "whisper-1";
const MAX_CHARS = 24000;

// -------- Utils --------
function cleanAndTruncate(text: string, maxChars = MAX_CHARS) {
  if (!text) return "";
  const normalized = text.replace(/\s{2,}/g, " ").replace(/\n{2,}/g, "\n");
  return normalized.slice(0, maxChars);
}

async function llmJson(prompt: string, temperature = 0.2) {
  const r = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages: [{ role: "user", content: prompt }],
    temperature,
  });
  const content = r.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(content);
  } catch {
    return {};
  }
}

// -------- PERFORMANCE: cache job criteria --------
const criteriaCache = new Map<
  string,
  { traits: string[]; skills: string[]; experience_requirements: string[] }
>();
function criteriaKey(jobDescription: string) {
  return "jd:" + Buffer.from(jobDescription).toString("base64").slice(0, 64);
}

// -------- Extract criteria from job post (with cache) --------
async function extractJobPostCriteria(jobDescription: string) {
  const key = criteriaKey(jobDescription);
  const cached = criteriaCache.get(key);
  if (cached) return cached;

  const jd = cleanAndTruncate(jobDescription);
  const prompt = `
Extract only what's explicitly requested in this job post and return strict JSON with keys: traits, skills, experience_requirements.
- traits: personality and culture-fit traits (e.g., communication, leadership, team player, adaptability)
- skills: concrete tools/technologies/methods
- experience_requirements: concise phrases (years, domains, role scope)
Text:
${jd}
JSON only.
`;
  const data = await llmJson(prompt, 0.2);
  const result = {
    traits: Array.isArray(data?.traits) ? data.traits : [],
    skills: Array.isArray(data?.skills) ? data.skills : [],
    experience_requirements: Array.isArray(data?.experience_requirements)
      ? data.experience_requirements
      : [],
  };
  criteriaCache.set(key, result);
  return result;
}

// -------- PERFORMANCE: batch score labels in one LLM call --------
async function scoreManyWithExplanations(text: string, labels: string[]) {
  const t = cleanAndTruncate(text);
  if (!labels?.length) return [];

  const prompt = `
Act as a professional recruiter. For each label, return an objective, evidence-based score and brief explanation strictly from the text.
Rules:
- Use only explicit evidence from the text (roles, achievements, metrics, responsibilities, phrasing).
- Do not infer from protected attributes or proxies.
- Be precise and consistent; assign mid-range if evidence is partial/ambiguous.
- High scores require multiple clear, relevant indicators.

Return strict JSON: {"items":[{"label":"...","score":number,"explanation":"..."}]}

Text:
${t}

Labels:
${JSON.stringify(labels)}
`;
  const data = await llmJson(prompt, 0.2);
  const items = Array.isArray(data?.items) ? data.items : [];

  // Normalize to requested order & defaults
  return labels.map((label) => {
    const found = items.find(
      (i: any) => (i?.label || "").toLowerCase() === label.toLowerCase()
    );
    const score = Number.isFinite(Number(found?.score))
      ? Number(found.score)
      : 50;
    const explanation =
      typeof found?.explanation === "string" ? found.explanation : "";
    return { label, score, explanation };
  });
}

// -------- Job-fit scoring --------
async function scoreJobFit(resumeText: string, jobDescription: string) {
  const r = cleanAndTruncate(resumeText);
  const j = cleanAndTruncate(jobDescription);
  const prompt = `
Provide an objective job-fit score (0-100) based only on explicit overlap between resume and job description (skills, responsibilities, scope, impact).
Rules: evidence-only; avoid protected attributes; be precise and consistent; mid-range if unclear.
Return JSON: {"score": number}
Resume:
${r}
Job Description:
${j}
`;
  const data = await llmJson(prompt, 0.2);
  return Number.isFinite(Number(data?.score)) ? Number(data.score) : 50;
}

// -------- Resume analysis (fast path) --------
async function analyzeApplicantResumeFast(
  resumeText: string,
  jobDescription: string
) {
  const criteria = await extractJobPostCriteria(jobDescription);
  const traits: string[] = criteria.traits || [];
  const skills: string[] = criteria.skills || [];
  const experienceReqs: string[] = criteria.experience_requirements || [];

  // Personality & Culture Fit — batch
  const traitBatch = await scoreManyWithExplanations(resumeText, traits);
  const traitItems = traitBatch.map((i) => ({
    name: i.label,
    score: i.score,
    explanation: i.explanation,
  }));

  // Skills — batch
  const skillBatch = await scoreManyWithExplanations(resumeText, skills);
  const perSkill: Record<string, number> = {};
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const expls: string[] = [];
  for (const i of skillBatch) {
    perSkill[i.label] = i.score;
    if (i.score >= 70) strengths.push(i.label);
    if (i.score <= 40) weaknesses.push(i.label);
    if (i.explanation) expls.push(`${i.label}: ${i.explanation}`);
  }

  // Experience — single overall, using one batched-style label for consistency
  let experience = {
    overall: 50,
    matches: [] as string[],
    gaps: [] as string[],
    explanation: "",
  };
  if (experienceReqs.length) {
    const label = `Experience match for: ${experienceReqs.join(", ")}`;
    const [exp] = await scoreManyWithExplanations(resumeText, [label]);
    experience = {
      overall: exp?.score ?? 50,
      matches: [],
      gaps: [],
      explanation: exp?.explanation ?? "",
    };
  }

  const jobFit = await scoreJobFit(resumeText, jobDescription);

  return {
    criteria,
    personality_culture_fit: { traits: traitItems },
    skills: {
      per_skill: perSkill,
      summary: {
        strengths,
        weaknesses,
        explanation: expls.join("\n").slice(0, 1200),
      },
    },
    experience,
    job_fit_score: jobFit,
  };
}

// -------- Video: transcript-only fast path --------
async function transcribeVideo(file: File) {
  // Whisper accepts video files directly.
  const transcription = await openai.audio.transcriptions.create({
    file,
    model: WHISPER_MODEL,
  });
  // @ts-ignore – SDK returns { text: string }
  return transcription.text as string;
}

async function analyzeApplicantVideoFast(videoFile: File, traits: string[]) {
  const transcript = await transcribeVideo(videoFile);

  // Reuse the same trait labels on transcript — batch
  const traitBatch = await scoreManyWithExplanations(transcript, traits);
  const items = traitBatch.map((i) => ({
    name: i.label,
    score: i.score,
    explanation: i.explanation,
  }));

  // FER placeholders (keep empty for speed & simplicity unless you wire a CV service)
  const facial_emotions = ENABLE_FER_PLACEHOLDERS ? { neutral: 0 } : {};
  const deepface_emotions = ENABLE_FER_PLACEHOLDERS ? { neutral: 0 } : {};

  return {
    transcript,
    personality_culture_fit: { traits: items },
    facial_emotions,
    deepface_emotions,
  };
}

// -------- UI payload shaping (same structure your UI expects) --------
function buildUiPayload(resumeResult: any, videoResult: any | null) {
  const traitsSections = (
    resumeResult?.personality_culture_fit?.traits ?? []
  ).map((t: any) => ({
    title: t?.name ?? "",
    score: t?.score ?? 0,
    explanation: t?.explanation ?? "",
  }));

  const skillsData = resumeResult?.skills ?? {};
  const perSkill = skillsData?.per_skill ?? {};
  const skillsSections = {
    title: "Skills",
    per_skill: Object.entries(perSkill).map(([name, score]) => ({
      name,
      score,
    })),
    strengths: skillsData?.summary?.strengths ?? [],
    weaknesses: skillsData?.summary?.weaknesses ?? [],
    explanation: skillsData?.summary?.explanation ?? "",
  };

  const expData = resumeResult?.experience ?? {};
  const experienceSection = {
    title: "Experience",
    score: expData?.overall ?? 0,
    strengths: expData?.matches ?? [],
    weaknesses: expData?.gaps ?? [],
    explanation: expData?.explanation ?? "",
  };

  const jobFitSection = {
    title: "Job Fit",
    score: resumeResult?.job_fit_score ?? 0,
  };

  let videoSection: any | null = null;
  if (videoResult) {
    const vTraits = (videoResult?.personality_culture_fit?.traits ?? []).map(
      (t: any) => ({
        title: t?.name ?? "",
        score: t?.score ?? 0,
        explanation: t?.explanation ?? "",
      })
    );
    videoSection = {
      title: "Video Analysis",
      transcript: videoResult?.transcript ?? "",
      traits: vTraits,
      facial_emotions: videoResult?.facial_emotions ?? {},
      deepface_emotions: videoResult?.deepface_emotions ?? {},
    };
  }

  const ui = {
    criteria: resumeResult?.criteria ?? {},
    sections: [
      { title: "Personality & Culture Fit", traits: traitsSections },
      skillsSections,
      experienceSection,
      jobFitSection,
    ] as any[],
  };

  if (videoSection) ui.sections.push(videoSection);
  return ui;
}

// -------- Controller (API Route) --------
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    // Multipart (resume + optional video)
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const resumeText = String(form.get("resumeText") || "");
      const jobDescription = String(form.get("jobDescription") || "");
      const video = (
        ENABLE_VIDEO_ANALYSIS ? form.get("video") : null
      ) as File | null;

      if (!resumeText || !jobDescription) {
        return NextResponse.json(
          { error: "resumeText and jobDescription are required" },
          { status: 400 }
        );
      }

      const resumeResult = await analyzeApplicantResumeFast(
        resumeText,
        jobDescription
      );

      let videoResult: any | null = null;
      if (video && typeof (video as any).arrayBuffer === "function") {
        videoResult = await analyzeApplicantVideoFast(
          video,
          resumeResult?.criteria?.traits ?? []
        );
      }

      const ui = buildUiPayload(resumeResult, videoResult);
      return NextResponse.json(ui, { status: 200 });
    }

    // JSON (resume only)
    const body = await req.json();
    const resumeText = String(body?.resumeText || "");
    const jobDescription = String(body?.jobDescription || "");

    if (!resumeText || !jobDescription) {
      return NextResponse.json(
        { error: "resumeText and jobDescription are required" },
        { status: 400 }
      );
    }

    const resumeResult = await analyzeApplicantResumeFast(
      resumeText,
      jobDescription
    );
    const ui = buildUiPayload(resumeResult, null);
    return NextResponse.json(ui, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Internal error" },
      { status: 500 }
    );
  }
}
