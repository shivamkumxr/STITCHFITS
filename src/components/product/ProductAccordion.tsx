"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
}

interface ProductAccordionProps {
  description: string;
}

export function ProductAccordion({ description }: ProductAccordionProps) {
  const [openId, setOpenId] = useState<string | null>("description");

  const items: AccordionItem[] = [
    {
      id: "description",
      title: "Description & Fit",
      content: (
        <p className="text-xs text-[#736D66] leading-relaxed">{description}</p>
      ),
    },
    {
      id: "returns",
      title: "Returns & Exchange",
      content: (
        <ul className="text-xs text-[#736D66] leading-relaxed space-y-1.5 list-none">
          <li>· 7-day hassle-free return from delivery date</li>
          <li>· Item must be unworn, unwashed, with tags attached</li>
          <li>· Initiate returns from your Order History</li>
          <li>· Refund processed within 5–7 business days</li>
          <li>· Exchange available for different size (same product)</li>
        </ul>
      ),
    },
    {
      id: "care",
      title: "Care Instructions",
      content: (
        <ul className="text-xs text-[#736D66] leading-relaxed space-y-1.5 list-none">
          <li>· Machine wash cold, gentle cycle</li>
          <li>· Do not bleach or tumble dry</li>
          <li>· Iron on low heat; steam if required</li>
          <li>· Dry flat to preserve shape</li>
          <li>· Dry clean only if label indicates</li>
        </ul>
      ),
    },
  ];

  const toggle = (id: string) => setOpenId((prev) => (prev === id ? null : id));

  return (
    <div className="border-t border-[#E8E4DD] divide-y divide-[#E8E4DD]">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              onClick={() => toggle(item.id)}
              aria-expanded={isOpen}
              aria-controls={`accordion-${item.id}`}
              id={`accordion-btn-${item.id}`}
              className="w-full flex items-center justify-between py-4 text-left group"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                {item.title}
              </span>
              <ChevronDown
                className="w-4 h-4 text-[#736D66] flex-shrink-0 transition-transform duration-300"
                style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
              />
            </button>
            <div
              id={`accordion-${item.id}`}
              role="region"
              aria-labelledby={`accordion-btn-${item.id}`}
              className="overflow-hidden transition-[max-height] duration-300 ease-in-out"
              style={{ maxHeight: isOpen ? "400px" : "0px" }}
            >
              <div className="pb-4">{item.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
