"use client";

import { useState, useEffect } from "react";

interface AdminUserRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "user" | "admin";
  tier: "free" | "pro";
  created_at: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/users")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.users)) {
          setUsers(data.users);
        } else if (data.error) {
          setError(data.error);
        }
      })
      .catch(() => setError("Unable to load users"))
      .finally(() => setLoading(false));
  }, []);

  const updateUser = async (
    userId: string,
    patch: { role?: "user" | "admin"; tier?: "free" | "pro" }
  ) => {
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, ...data.user } : u))
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium text-[#141414] tracking-tight">
          User Management
        </h1>
        <p className="text-xs text-[#736D66] mt-1">
          Manage registered member roles and Virtual Try-On subscription tiers.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E8E4DD] rounded-xl overflow-hidden shadow-xs">
        {loading ? (
          <p className="p-6 text-xs text-[#736D66]">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="p-6 text-xs text-[#736D66]">
            No profiles found in Supabase yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAF8] border-b border-[#E8E4DD] text-[#736D66]">
                <tr>
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Plan Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E4DD]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium text-[#141414]">
                      {u.full_name || "Member"}
                    </td>
                    <td className="py-3 px-4 text-[#736D66]">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          updateUser(u.id, { role: e.target.value as "user" | "admin" })
                        }
                        className="px-2 py-1 border border-[#E8E4DD] rounded bg-white text-xs"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.tier}
                        onChange={(e) =>
                          updateUser(u.id, { tier: e.target.value as "free" | "pro" })
                        }
                        className="px-2 py-1 border border-[#E8E4DD] rounded bg-white text-xs"
                      >
                        <option value="free">free</option>
                        <option value="pro">pro</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
