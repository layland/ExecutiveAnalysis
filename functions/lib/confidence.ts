import type { PersonProfile, VerificationGrade } from "./types";

export function verificationGrade(profile: PersonProfile): VerificationGrade {
  const officialCount = profile.evidences.filter((item) => item.sourceGrade === "official").length;
  const externalCount = profile.evidences.filter((item) => item.sourceGrade !== "official").length;
  if (officialCount > 0 && externalCount >= 2) return "A";
  if (officialCount > 0 && externalCount >= 1) return "B";
  if (officialCount > 0) return "C";
  if (externalCount > 0) return "D";
  return "E";
}

