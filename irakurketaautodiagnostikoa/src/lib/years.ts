import "server-only";
import { listSchoolYears } from "./schoolYear";

/** ?ikasturtea=2025 parametroa ebazten du; bestela, uneko ikasturtea. */
export async function resolveYear(schoolId: string, param?: string | string[]) {
  const years = await listSchoolYears(schoolId);
  const wanted = Number(Array.isArray(param) ? param[0] : param);
  const selected = years.find((y) => y.startYear === wanted) ?? years.find((y) => y.isCurrent)!;
  return { years, selected };
}
