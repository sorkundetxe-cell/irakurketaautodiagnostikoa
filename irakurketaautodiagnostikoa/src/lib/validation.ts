import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(10, "Pasahitzak gutxienez 10 karaktere izan behar ditu.")
  .max(200)
  .refine((p) => !/^(.)\1+$/.test(p) && !["1234567890", "0123456789", "pasahitza1", "password12"].includes(p.toLowerCase()), {
    message: "Pasahitz hori ahulegia da.",
  });

export const schoolCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((c) => (/^\d{5}$/.test(c) ? `0${c}` : c)) // hasierako zeroa berreskuratu
  .pipe(z.string().regex(/^[0-9A-Z]{4,12}$/, "Kodeak 4-12 karaktere izan behar ditu (zenbakiak edo letrak, tarterik gabe)."));

export function firstError(e: z.ZodError) {
  return e.errors[0]?.message ?? "Datuak ez dira zuzenak.";
}
