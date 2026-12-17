"use client";

import { useState } from "react";
import {
  STYLIST_OCCASIONS,
  STYLIST_GENDERS,
  STYLIST_STYLE_PREFERENCES,
  STYLIST_SIZES,
  STYLIST_BUDGET_RANGES,
  type StylistQuizInput,
} from "@/lib/validations/stylist";

interface StylistQuizProps {
  onSubmit: (data: StylistQuizInput) => void;
  isLoading: boolean;
}

export function StylistQuiz({ onSubmit, isLoading }: StylistQuizProps) {
  const [occasion, setOccasion] = useState<typeof STYLIST_OCCASIONS[number]>("Office");
  const [budget, setBudget] = useState<number>(5000);
  const [gender, setGender] = useState<typeof STYLIST_GENDERS[number]>("Women");
  const [stylePreference, setStylePreference] =
    useState<typeof STYLIST_STYLE_PREFERENCES[number]>("Formal");
  const [size, setSize] = useState<typeof STYLIST_SIZES[number]>("M");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      occasion,
      budget,
      gender,
      stylePreference,
      size,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#E8E4DD] rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-xs"
    >
      <div className="border-b border-[#E8E4DD] pb-4 mb-6">
        <h2 className="text-xl sm:text-2xl font-normal text-[#141414] tracking-tight font-serif">
          Style Quiz
        </h2>
        <p className="text-xs sm:text-sm text-[#736D66] mt-1">
          Select your preferences to receive ranked, coordinated outfits.
        </p>
      </div>

      <div className="space-y-6">
        {/* 1. Occasion */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-2.5">
            1. Occasion
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLIST_OCCASIONS.map((occ) => {
              const isSelected = occasion === occ;
              return (
                <button
                  key={occ}
                  type="button"
                  onClick={() => setOccasion(occ)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#141414] text-white shadow-xs"
                      : "bg-[#FAFAF8] text-[#141414] border border-[#E8E4DD] hover:border-[#141414]"
                  }`}
                >
                  {occ}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Budget Range */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-2.5">
            2. Budget (INR)
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLIST_BUDGET_RANGES.map((b) => {
              const isSelected = budget === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  onClick={() => setBudget(b.value)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#141414] text-white shadow-xs"
                      : "bg-[#FAFAF8] text-[#141414] border border-[#E8E4DD] hover:border-[#141414]"
                  }`}
                >
                  {b.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Gender */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-2.5">
            3. Gender
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLIST_GENDERS.map((g) => {
              const isSelected = gender === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#141414] text-white shadow-xs"
                      : "bg-[#FAFAF8] text-[#141414] border border-[#E8E4DD] hover:border-[#141414]"
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Style Preference */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-2.5">
            4. Style Preference
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLIST_STYLE_PREFERENCES.map((pref) => {
              const isSelected = stylePreference === pref;
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => setStylePreference(pref)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#141414] text-white shadow-xs"
                      : "bg-[#FAFAF8] text-[#141414] border border-[#E8E4DD] hover:border-[#141414]"
                  }`}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Size */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-2.5">
            5. Size
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLIST_SIZES.map((s) => {
              const isSelected = size === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`w-12 h-10 rounded-xl text-xs font-medium transition-colors flex items-center justify-center ${
                    isSelected
                      ? "bg-[#141414] text-white shadow-xs"
                      : "bg-[#FAFAF8] text-[#141414] border border-[#E8E4DD] hover:border-[#141414]"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-8 pt-4 border-t border-[#E8E4DD]">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 px-6 bg-[#141414] hover:bg-[#2A2A2A] disabled:opacity-50 text-white text-xs sm:text-sm font-medium rounded-xl transition-colors shadow-sm text-center"
        >
          {isLoading ? "Styling your picks..." : "Get Recommendations"}
        </button>
      </div>
    </form>
  );
}
