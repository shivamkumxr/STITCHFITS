import Link from "next/link";
import { Plus } from "lucide-react";
import { queryCatalogProducts } from "@/lib/catalog/repository";
import { AdminProductsTable } from "@/components/admin/AdminProductsTable";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const { products, source } = await queryCatalogProducts({
    includeUnavailable: true,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium text-[#141414] tracking-tight">
            Products Catalog
          </h1>
          <p className="text-xs text-[#736D66] mt-1">
            Manage apparel lines, pricing, stock levels, and soft-deactivation ({source}).
          </p>
        </div>

        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium rounded-md transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Silhouette
        </Link>
      </div>

      <AdminProductsTable initialProducts={products} />
    </div>
  );
}
