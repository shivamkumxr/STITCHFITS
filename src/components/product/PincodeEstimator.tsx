"use client";

import { useState, useSyncExternalStore } from "react";
import { MapPin, Loader2 } from "lucide-react";

// Simulated delivery logic using Indian pincode ranges
function estimateDelivery(pincode: string): {
  available: boolean;
  days: string;
  message: string;
} {
  const pin = parseInt(pincode, 10);
  // Metro cities (Delhi, Mumbai, Bangalore, Hyderabad, Chennai)
  const metro =
    (pin >= 110001 && pin <= 110097) || // Delhi
    (pin >= 400001 && pin <= 400104) || // Mumbai
    (pin >= 560001 && pin <= 560100) || // Bangalore
    (pin >= 500001 && pin <= 500096) || // Hyderabad
    (pin >= 600001 && pin <= 600119);   // Chennai
  // Tier-2 cities
  const tier2 =
    (pin >= 411001 && pin <= 411062) || // Pune
    (pin >= 380001 && pin <= 380060) || // Ahmedabad
    (pin >= 302001 && pin <= 302040) || // Jaipur
    (pin >= 226001 && pin <= 226030);   // Lucknow

  if (metro) return { available: true, days: "1–2 business days", message: "Express delivery available" };
  if (tier2) return { available: true, days: "2–3 business days", message: "Standard delivery" };
  // General India
  if (pin >= 100000 && pin <= 999999) return { available: true, days: "3–5 business days", message: "Standard delivery" };
  return { available: false, days: "", message: "Delivery not available to this pincode" };
}

const LAST_PIN_KEY = "sf_last_pincode";

function subscribeSavedPincode(onStoreChange: () => void) {
  const handler = (e: StorageEvent) => {
    if (e.key === LAST_PIN_KEY) onStoreChange();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

function getSavedPincodeSnapshot(): string {
  try {
    const saved = localStorage.getItem(LAST_PIN_KEY);
    return saved && /^\d{6}$/.test(saved) ? saved : "";
  } catch {
    return "";
  }
}

function getSavedPincodeServerSnapshot(): string {
  return "";
}

export function PincodeEstimator() {
  const savedPincode = useSyncExternalStore(
    subscribeSavedPincode,
    getSavedPincodeSnapshot,
    getSavedPincodeServerSnapshot
  );
  const [draftPincode, setDraftPincode] = useState<string | null>(null);
  const [manualResult, setManualResult] = useState<
    ReturnType<typeof estimateDelivery> | null | undefined
  >(undefined);
  const [isLoading, setIsLoading] = useState(false);

  const pincode = draftPincode ?? savedPincode;
  const result =
    manualResult !== undefined
      ? manualResult
      : savedPincode
        ? estimateDelivery(savedPincode)
        : null;

  const handleCheck = () => {
    if (!/^\d{6}$/.test(pincode)) {
      setManualResult({ available: false, days: "", message: "Please enter a valid 6-digit pincode." });
      return;
    }
    setIsLoading(true);
    // Simulate async network request
    setTimeout(() => {
      const res = estimateDelivery(pincode);
      setManualResult(res);
      try { localStorage.setItem(LAST_PIN_KEY, pincode); } catch { /* ok */ }
      setIsLoading(false);
    }, 600);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleCheck();
  };

  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.15em] text-[#736D66] font-medium mb-2">
        Delivery Estimator
      </p>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A09B96] pointer-events-none" />
          <input
            id="pdp-pincode"
            type="text"
            inputMode="numeric"
            maxLength={6}
            pattern="\d{6}"
            value={pincode}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, "").slice(0, 6);
              setDraftPincode(val);
              setManualResult(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Enter pincode"
            aria-label="Enter delivery pincode"
            className="w-full pl-8 pr-3 py-2.5 text-xs border border-[#E8E4DD] rounded-xl bg-white text-[#141414] placeholder:text-[#C0BAB3] focus:border-[#141414] focus:ring-1 focus:ring-[#141414] outline-none transition-colors"
          />
        </div>
        <button
          type="button"
          onClick={handleCheck}
          disabled={pincode.length !== 6 || isLoading}
          className="flex-shrink-0 px-4 py-2.5 bg-[#141414] text-white text-xs font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          Check
        </button>
      </div>

      {result && (
        <p
          className={`mt-2 text-[11px] leading-snug ${
            result.available ? "text-[#444C3D]" : "text-red-600"
          }`}
        >
          {result.available ? (
            <>
              <span className="font-semibold">{result.days}</span>
              {" · "}
              {result.message}
            </>
          ) : (
            result.message
          )}
        </p>
      )}
    </div>
  );
}
