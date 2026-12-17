import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutDashboard, Package, ArrowLeft, Layers, Shield, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-[#E8E4DD] p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 pb-6 border-b border-[#E8E4DD]">
            <Shield className="w-5 h-5 text-[#141414]" />
            <div>
              <span className="text-xs font-bold tracking-wider text-[#141414] uppercase">
                StitchFits
              </span>
              <span className="block text-[10px] text-[#736D66]">
                Admin Console
              </span>
            </div>
          </div>

          <nav className="mt-6 space-y-1.5 text-xs font-medium">
            <Link
              href="/admin"
              className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[#F4F2EE] text-[#141414]"
            >
              <LayoutDashboard className="w-4 h-4" />
              Overview
            </Link>
            <Link
              href="/admin/products"
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#736D66] hover:bg-[#FAFAF8] hover:text-[#141414] transition-colors"
            >
              <Package className="w-4 h-4" />
              Products
            </Link>
            <Link
              href="/admin/products/new"
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#736D66] hover:bg-[#FAFAF8] hover:text-[#141414] transition-colors"
            >
              <Layers className="w-4 h-4" />
              Add Product
            </Link>
            <Link
              href="/admin/users"
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#736D66] hover:bg-[#FAFAF8] hover:text-[#141414] transition-colors"
            >
              <Users className="w-4 h-4" />
              Users
            </Link>
          </nav>
        </div>

        <div className="pt-6 border-t border-[#E8E4DD] mt-6 md:mt-0">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-[#736D66] hover:text-[#141414]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Storefront
          </Link>
        </div>
      </aside>

      {/* Content Area */}
      <main className="flex-1 p-6 sm:p-10">{children}</main>
    </div>
  );
}
