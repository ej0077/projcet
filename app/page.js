"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

// inagni handleLogin
const handleLogin = async (email, password) => {
  try {
    const res = await axios.post(
      "http://localhost/project/API/login.php",
      {
        operation: "LoginUser",
        email,
        password,
      },
      {
        headers: { "Content-Type": "application/json" },
      }
    );
    if (res.data.success) {
      console.log("Login successful!");
    } else {
      alert(res.data.message);
    }
  } catch (error) {
    console.error("Login error:", error);
    alert("Failed to connect to server.");
  }
};

export default function StudentLevelDashboard() {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [students, setStudents] = useState([]);
  const [user, setUser] = useState(null);

  // 🔐 check login
  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (!userData) {
      router.push("/login");
      return;
    }
    setUser(JSON.parse(userData));

    const fetchStudents = async () => {
      try {
        const params = new URLSearchParams();
        params.append("operation", "GetStudents");

        const res = await axios.post(
          "http://localhost/project/API/studentlevel.php",
          params,
          { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        let data = res.data;
        if (typeof data === "string") {
          try {
            data = JSON.parse(data);
          } catch {
            data = [];
          }
        }

        if (Array.isArray(data)) setStudents(data);
        else if (data?.data && Array.isArray(data.data)) setStudents(data.data);
        else setStudents([]);
      } catch (err) {
        console.error("Fetch error:", err);
        setStudents([]);
      }
    };

    fetchStudents();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="flex items-center justify-between bg-blue-700 text-white p-4">
        <h1 className="text-xl font-semibold">Student Level Dashboard</h1>
        <div className="flex items-center gap-3">
          {user && <span className="text-sm">{user.email}</span>}
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 px-3 py-1 text-sm rounded"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="p-6">
        <h2 className="text-lg font-semibold mb-3 text-gray-700">
          Student Records
        </h2>

        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="min-w-full border border-gray-200 text-sm">
            <thead className="bg-gray-100 text-gray-600">
              <tr>
                <th className="border p-2">ID</th>
                <th className="border p-2">Name</th>
                <th className="border p-2">Grade</th>
                <th className="border p-2">Section</th>
              </tr>
            </thead>
            <tbody>
              {students.length > 0 ? (
                students.map((s, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="border p-2">{s.id}</td>
                    <td className="border p-2">{s.name}</td>
                    <td className="border p-2">{s.grade}</td>
                    <td className="border p-2">{s.section}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center text-gray-500 p-4">
                    No data found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
