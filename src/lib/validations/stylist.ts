import { z } from "zod";

export const STYLIST_OCCASIONS = [
  "Casual",
  "Office",
  "Date night",
  "Festive",
  "Party",
  "Travel",
] as const;

export const STYLIST_GENDERS = ["Women", "Men", "Unisex"] as const;

export const STYLIST_STYLE_PREFERENCES = [
  "Casual",
  "Formal",
  "Streetwear",
  "Minimal",
  "Festive",
] as const;

export const STYLIST_SIZES = ["XS", "S", "M", "L", "XL"] as const;

export const STYLIST_BUDGET_RANGES = [
  { label: "Under ₹2,000", value: 2000 },
  { label: "₹2,000 – ₹5,000", value: 5000 },
  { label: "₹5,000 – ₹10,000", value: 10000 },
  { label: "Above ₹10,000", value: 25000 },
] as const;

export const stylistQuizSchema = z.object({
  occasion: z.enum(STYLIST_OCCASIONS),
  budget: z.number().positive(), // budget in INR
  gender: z.enum(STYLIST_GENDERS),
  stylePreference: z.enum(STYLIST_STYLE_PREFERENCES),
  size: z.enum(STYLIST_SIZES),
});

export type StylistQuizInput = z.infer<typeof stylistQuizSchema>;

export const groqStylistRankingSchema = z.object({
  recommendations: z
    .array(
      z.object({
        candidateId: z.string().optional(),
        productId: z.string(),
        reason: z.string().max(120),
      })
    )
    .min(4)
    .max(6),
});

export type GroqStylistRanking = z.infer<typeof groqStylistRankingSchema>;
