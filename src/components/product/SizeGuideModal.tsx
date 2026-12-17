"use client";

import { useRef, useEffect } from "react";
import { X } from "lucide-react";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SIZE_CHART = [
  { size: "XS", chest: '32"', waist: '24"', hip: '34"', length: '24"' },
  { size: "S",  chest: '34"', waist: '26"', hip: '36"', length: '25"' },
  { size: "M",  chest: '36"', waist: '28"', hip: '38"', length: '25.5"' },
  { size: "L",  chest: '38"', waist: '30"', hip: '40"', length: '26"' },
  { size: "XL", chest: '40"', waist: '32"', hip: '42"', length: '26.5"' },
  { size: "XXL",chest: '42"', waist: '34"', hip: '44"', length: '27"' },
];

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Close on backdrop click
  const handleClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onClick={handleClick}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
      className="backdrop:bg-black/50 backdrop:backdrop-blur-sm m-auto w-full max-w-lg rounded-2xl border border-[#E8E4DD] bg-white p-0 shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E4DD]">
        <h2 className="text-sm font-semibold text-[#141414] uppercase tracking-wider">
          Size Guide
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close size guide"
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#F4F2EE] transition-colors"
        >
          <X className="w-4 h-4 text-[#736D66]" />
        </button>
      </div>

      {/* Body */}
      <div className="px-6 py-5">
        <p className="text-xs text-[#736D66] mb-4 leading-relaxed">
          All measurements are in inches. For the best fit, measure over your undergarments.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E8E4DD]">
                {["Size", "Chest", "Waist", "Hip", "Length"].map((h) => (
                  <th
                    key={h}
                    className="py-2.5 px-3 text-left font-semibold text-[#141414] uppercase tracking-wider text-[10px] whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SIZE_CHART.map((row, i) => (
                <tr
                  key={row.size}
                  className={i % 2 === 0 ? "bg-[#FAFAF8]" : "bg-white"}
                >
                  <td className="py-2.5 px-3 font-semibold text-[#141414]">{row.size}</td>
                  <td className="py-2.5 px-3 text-[#736D66]">{row.chest}</td>
                  <td className="py-2.5 px-3 text-[#736D66]">{row.waist}</td>
                  <td className="py-2.5 px-3 text-[#736D66]">{row.hip}</td>
                  <td className="py-2.5 px-3 text-[#736D66]">{row.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[10px] text-[#A09B96] mt-4 leading-relaxed">
          * Measurements may vary ±1 inch by style. When between sizes, size up for a relaxed fit.
        </p>
      </div>
    </dialog>
  );
}
