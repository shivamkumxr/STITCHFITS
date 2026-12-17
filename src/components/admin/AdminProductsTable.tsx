"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Power } from "lucide-react";
import { formatPrice, UUID_REGEX } from "@/lib/utils";
import type { Product } from "@/types";

interface AdminProductsTableProps {
  initialProducts: Product[];
}

export function AdminProductsTable({ initialProducts }: AdminProductsTableProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const toggleAvailability = async (product: Product) => {
    if (!UUID_REGEX.test(product.id)) {
      setStatusMsg(
        "Demo fallback rows cannot be edited until Supabase migrations and seed.sql are applied."
      );
      return;
    }

    setBusyId(product.id);
    setStatusMsg(null);

    try {
      const nextAvailable = !product.is_available;
      const res = nextAvailable
        ? await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ is_available: true, is_active: true }),
          })
        : await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
            method: "DELETE",
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update product status");
      }

      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? { ...p, is_available: nextAvailable, is_active: nextAvailable }
            : p
        )
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      {statusMsg && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {statusMsg}
        </div>
      )}

      <div className="bg-white border border-[#E8E4DD] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAF8] border-b border-[#E8E4DD] text-[#736D66]">
              <tr>
                <th className="py-3 px-4 font-medium">Image</th>
                <th className="py-3 px-4 font-medium">Title &amp; Brand</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Price</th>
                <th className="py-3 px-4 font-medium">Stock</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E4DD]">
              {products.map((product) => {
                const img = product.thumbnail_url || product.image_urls[0] || "";
                return (
                  <tr key={product.id} className="hover:bg-[#FAFAF8] transition-colors">
                    <td className="py-3 px-4">
                      <div className="relative w-10 h-12 rounded overflow-hidden bg-[#F4F2EE]">
                        {img && <Image src={img} alt="" fill className="object-cover" />}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#141414] block">
                        {product.title}
                      </span>
                      <span className="text-[11px] text-[#736D66]">
                        {product.brand}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#736D66]">{product.category}</td>
                    <td className="py-3 px-4 font-medium font-mono text-[#141414]">
                      {formatPrice(product.price)}
                    </td>
                    <td className="py-3 px-4 text-[#141414]">{product.stock} units</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                          product.is_available
                            ? "bg-[#F4F2EE] text-[#444C3D]"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {product.is_available ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/product/${product.slug || product.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-[#736D66] hover:text-[#141414]"
                        >
                          View
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === product.id}
                          onClick={() => toggleAvailability(product)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#736D66] hover:text-[#141414] disabled:opacity-40"
                        >
                          <Power className="w-3 h-3" />
                          {product.is_available ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
