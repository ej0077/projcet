"use client";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LOGO = "/assets/image/coc.webp";

export default function HeaderLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
    else router.push("/login");
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Professional Header with Gradient */}
      <header className="bg-gradient-to-r from-[#0d1f3d] via-[#19376D] to-[#1a4d8f] text-white shadow-2xl border-b-4 border-[#32d657]">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between h-20">
            {/* Enhanced Logo and Title */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="absolute inset-0 bg-[#32d657] rounded-full blur-md opacity-30"></div>
                <img
                  src={LOGO}
                  alt="PHINMA COC Logo"
                  className="relative w-14 h-14 rounded-full bg-white p-1.5 object-contain shadow-lg ring-2 ring-white/20"
                />
              </div>
              <div>
                <div className="font-bold text-xl tracking-wide">PHINMA CAGAYAN DE ORO COLLEGE</div>
                <div className="text-sm text-[#32d657] font-medium tracking-wider">Student Academic Monitoring System</div>
              </div>
            </div>

            {/* Enhanced Navigation and User Info */}
            <div className="flex items-center gap-6">
              <nav className="hidden md:flex items-center gap-4">
                <button
                  onClick={() => router.push("/dashboard")}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all duration-200 ${
                    pathname === "/dashboard" 
                      ? "bg-[#32d657] text-[#0d1f3d] shadow-lg shadow-[#32d657]/30 scale-105" 
                      : "hover:bg-white/10 hover:scale-105"
                  }`}
                  type="button"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <span>Dashboard</span>
                </button>
              </nav>

              {/* Enhanced User Info */}
              <div className="flex items-center gap-4 bg-white/10 rounded-lg px-4 py-2 backdrop-blur-sm">
                <div className="hidden sm:flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#32d657] flex items-center justify-center text-[#0d1f3d] font-bold">
                    {user?.email?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div className="text-sm">
                    <div className="font-medium">{user?.email?.split('@')[0] || "User"}</div>
                    <div className="text-xs text-gray-300">Faculty</div>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold transition-all duration-200 hover:scale-105 shadow-lg"
                  type="button"
                >
                  <span className="hidden sm:inline">Logout</span>
                  <svg className="w-5 h-5 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Enhanced Main Content with Professional Spacing */}
      <main className="max-w-7xl mx-auto p-6 md:p-8">
        <div className="bg-white/60 backdrop-blur-sm rounded-2xl shadow-xl p-6 md:p-8 border border-white/20">
          {children}
        </div>
      </main>

      {/* Professional Footer */}
      <footer className="bg-gradient-to-r from-[#0d1f3d] via-[#19376D] to-[#1a4d8f] text-white py-6 mt-12 border-t-4 border-[#32d657]">
        <div className="max-w-7xl mx-auto px-4 md:px-6 text-center">
          <div className="text-sm opacity-80">
            © {new Date().getFullYear()} PHINMA Cagayan de Oro College. All rights reserved.
          </div>
          <div className="text-xs opacity-60 mt-1">
            Student Academic Monitoring System v1.0
          </div>
        </div>
      </footer>
    </div>
  );
}
