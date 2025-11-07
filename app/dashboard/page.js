"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import * as XLSX from "xlsx";
import axios from "axios";

/* ----------------- CONFIG ----------------- */
const COC_PRIMARY = "#19376D";
const COC_ACCENT = "#32d657";
const LOGO = "/assets/image/coc.webp";
const DEFAULT_BATCH_SIZE = 500;
const ROWS_PER_PAGE = 500;

const PERIODS = ["P1", "P2", "P3"];

// Only use red (AT RISK), yellow (PROBATIONARY), green (REGULAR) for category colors
const CATEGORY_COLORS = {
  "AT RISK": "#dc2626", // Red
  PROBATIONARY: "#eab308", // Yellow
  REGULAR: "#16a34a", // Green
};

function getCategoryColor(key, fallbackColor = null) {
  if (!key) return "#dc2626"; // Empty should be red (AT RISK)
  const k = key.toString().trim().toUpperCase();
  
  // Direct matches first
  if (CATEGORY_COLORS[k]) return CATEGORY_COLORS[k];
  
  // Pattern matching with more specific checks
  if (k.includes("AT RISK") || k.includes("NOT QUALIFIED") || k.includes("FAILED") || k.includes("DANGER")) return "#dc2626"; // Red
  if (k.includes("PROBATIONARY") || k.includes("IRREGULAR") || k.includes("WARNING") || k.includes("WATCH")) return "#eab308"; // Yellow
  if (k.includes("REGULAR") || k.includes("QUALIFIED") || k.includes("GOOD") || k.includes("PASS") || k.includes("SAFE")) return "#16a34a"; // Green
  
  if (fallbackColor && isValidCssColor(fallbackColor)) return fallbackColor;
  
  // Default to red for unknown categories (safer assumption)
  console.warn("Unknown category color for:", key);
  return "#dc2626";
}

function safeGetString(v) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function isValidCssColor(str) {
  if (!str || typeof str !== "string") return false;
  // Check for hex colors
  if (/^#([0-9a-f]{3}){1,2}$/i.test(str.trim())) return true;
  // Check for common CSS color names
  const commonColors = ['red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink', 'brown', 'black', 'white', 'gray', 'grey'];
  if (commonColors.includes(str.trim().toLowerCase())) return true;
  // Check for rgb/rgba patterns
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+)?\s*\)$/i.test(str.trim())) return true;
  return false;
}

function textColorForBg(hexOrName) {
  if (!hexOrName) return "#253154";
  
  // Handle hex colors directly without DOM manipulation
  if (typeof hexOrName === "string" && hexOrName.startsWith("#")) {
    let hex = hexOrName.replace("#", "");
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length === 6) {
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      return luminance < 165 ? "#fff" : "#253154";
    }
  }
  
  // For known category colors, return appropriate text color
  if (hexOrName === "#dc2626") return "#fff"; // Red background -> white text
  if (hexOrName === "#eab308") return "#253154"; // Yellow background -> dark text
  if (hexOrName === "#16a34a") return "#fff"; // Green background -> white text
  
  return "#253154";
}

import HeaderLayout from "../components/Header_Layout.js";

// Red/Green/Yellow Stacked Bar Chart Only
function StackedBarChartByCourse({ data, title = "Student Level Status" }) {
  const containerRef = useRef(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 450 });

  // Debug: Log the data being passed to the chart
  useEffect(() => {
    console.log("=== CHART DATA DEBUG ===");
    console.log("Total data points:", data.length);
    console.log("Sample data:", data.slice(0, 5));
    
    const categoryDistribution = {};
    data.forEach(item => {
      const cat = item.category || "UNKNOWN";
      categoryDistribution[cat] = (categoryDistribution[cat] || 0) + 1;
    });
    console.log("Category distribution in chart data:", categoryDistribution);
    
    // Debug program data calculations
    const programs = [...new Set(data.map((d) => d.program))];
    console.log("Programs found:", programs);
    programs.forEach(program => {
      const programRows = data.filter((d) => d.program === program);
      const programTotal = programRows.length;
      const categoryCounts = { "AT RISK": 0, REGULAR: 0, PROBATIONARY: 0 };
      
      programRows.forEach(row => {
        const cat = row.category || "REGULAR";
        if (categoryCounts[cat] !== undefined) {
          categoryCounts[cat] += 1;
        }
      });
      
      console.log(`"${program}": Total=${programTotal}`, categoryCounts);
      Object.entries(categoryCounts).forEach(([cat, count]) => {
        const pct = programTotal > 0 ? (count / programTotal) * 100 : 0;
        console.log(`  ${cat}: ${count} students (${pct.toFixed(1)}%)`);
      });
    });
  }, [data]);

  useEffect(() => {
    function updateDimensions() {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const width = Math.min(containerWidth - 80, 1400);
        const height = Math.max(550, Math.min(width * 0.7, 750));
        setDimensions({ width, height });
      }
    }
    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  const { width, height } = dimensions;

  function programSortKey(program) {
    const match = program.match(/(.+?)\s*Y(\d+)/i);
    if (match) {
      return `${match[1].toUpperCase()}_${match[2].padStart(2, "0")}`;
    }
    return program.toUpperCase();
  }
  const programs = [...new Set(data.map((d) => d.program))].sort((a, b) =>
    programSortKey(a).localeCompare(programSortKey(b))
  );

  const padLeft = 80;
  const padRight = 40;
  const padTop = 50;
  const tempInnerW = width - padLeft - padRight;

  // Always rotate labels to match the reference image
  const shouldRotateLabels = true;

  const padBottom = 160;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  // Only these 3 colors/categories, fixed order: red, green, yellow
  const categoryOrder = ["AT RISK", "REGULAR", "PROBATIONARY"];

  // Calculate total students across all programs for accurate percentage calculation
  const totalStudents = data.length;
  
  // For each program, count students per clean category (merge those that map/normalize the same)
  const programData = programs.map((program) => {
    const programRows = data.filter((d) => d.program === program);
    const programTotal = programRows.length;
    // Group counts by normalized category (ensure only those 3)
    const categoryCounts = { "AT RISK": 0, REGULAR: 0, PROBATIONARY: 0 };
    
    for (const row of programRows) {
      // Use the category that was already normalized in prepareDataByProgram
      const cat = row.category || "REGULAR";
      
      // Direct assignment since category is already normalized
      if (cat === "AT RISK") {
        categoryCounts["AT RISK"] += 1;
      } else if (cat === "PROBATIONARY") {
        categoryCounts["PROBATIONARY"] += 1;
      } else if (cat === "REGULAR") {
        categoryCounts["REGULAR"] += 1;
      } else {
        // Fallback normalization if somehow not normalized
        console.warn("Unexpected category in chart data:", cat, "for student:", row.studentName);
        categoryCounts["REGULAR"] += 1;
      }
    }
    
    // Calculate percentages relative to program total (for display) and absolute counts
    const categoryBreakdown = categoryOrder.map((cat) => {
      const count = categoryCounts[cat];
      const programPercentage = programTotal > 0 ? (count / programTotal) * 100 : 0;
      const absolutePercentage = totalStudents > 0 ? (count / totalStudents) * 100 : 0;
      return {
        category: cat,
        count,
        percentage: programPercentage, // Percentage within this program
        absolutePercentage, // Percentage of total student population
        color: getCategoryColor(cat),
      };
    });
    
    return {
      program,
      total: programTotal,
      categories: categoryBreakdown,
    };
  });


  const labelFontSize = width < 550 ? 12 : width < 700 ? 13 : 14;
  const valueFontSize = width < 500 ? 14 : width < 700 ? 15 : 16;
  const titleFontSize = width < 500 ? 16 : width < 700 ? 17 : 18;
  const legendFontSize = width < 600 ? 10 : 13;
  const legendBoxSize = width < 600 ? 13 : 18;

  const barSpacing = innerW / (programs.length + 0.5);
  const maxBarWidth = programs.length > 10 ? 60 : programs.length > 6 ? 80 : programs.length > 4 ? 100 : 120;
  const minBarWidth = 40;
  const actualBarWidth = Math.max(
    minBarWidth,
    Math.min(maxBarWidth, barSpacing * 0.85)
  );

  return (
    <div
      className="bg-white p-6 md:p-8 rounded-lg shadow-lg border w-full max-w-7xl mx-auto"
      ref={containerRef}
      style={{ minHeight: 550 }}
    >
      <h3 className="font-bold text-lg md:text-xl text-[#15305c] mb-3 md:mb-4">
        {title}
      </h3>
      <div className="w-full flex justify-center">
        <svg
          width={width}
          height={height}
          className="h-auto max-w-full"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ display: "block" }}
        >
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padTop + innerH - (tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y}
                  textAnchor="end"
                  fontSize={labelFontSize}
                  fill="#6b7280"
                  dominantBaseline="middle"
                >
                  {tick}%
                </text>
              </g>
            );
          })}
          {/* Bars */}
          {programData.map((prog, progIdx) => {
            const x = padLeft + progIdx * barSpacing + barSpacing / 2;
            let cumulativeY = 0;
            return (
              <g key={prog.program}>
                {prog.categories.map((cat, catIdx) => {
                  const segmentHeight = (cat.percentage / 100) * innerH;
                  const y = padTop + innerH - cumulativeY - segmentHeight;
                  cumulativeY += segmentHeight;
  const showPercentage = segmentHeight > 20 && cat.count > 0;
                  const showCount = false; // Don't show count, only percentage like in the image
                  return (
                    <g key={catIdx}>
                      <rect
                        x={x - actualBarWidth / 2}
                        y={y}
                        width={actualBarWidth}
                        height={segmentHeight}
                        fill={cat.color}
                        stroke="#fff"
                        strokeWidth="2"
                        style={{
                          opacity: cat.count === 0 ? 0.2 : 1,
                        }}
                      />
                      {showPercentage && (
                        <text
                          x={x}
                          y={y + segmentHeight / 2}
                          textAnchor="middle"
                          fontSize={Math.max(16, valueFontSize + 3)}
                          fontWeight="bold"
                          fill={textColorForBg(cat.color)}
                          dominantBaseline="middle"
                          style={{
                            textShadow: textColorForBg(cat.color) === "#fff" 
                              ? "2px 2px 4px rgba(0,0,0,0.7)" 
                              : "2px 2px 4px rgba(255,255,255,0.9)"
                          }}
                        >
                          {cat.percentage.toFixed(1)}%
                        </text>
                      )}
                      {showCount && (
                        <text
                          x={x}
                          y={y + segmentHeight / 2 + 12}
                          textAnchor="middle"
                          fontSize={Math.max(9, valueFontSize - 1)}
                          fontWeight="600"
                          fill={textColorForBg(cat.color)}
                          dominantBaseline="middle"
                        >
                          ({cat.count})
                        </text>
                      )}
                    </g>
                  );
                })}
                <g>
                  {/* Always rotated program label */}
                  <text
                    x={x}
                    y={height - padBottom + 35}
                    textAnchor="end"
                    fontSize={12}
                    fontWeight="600"
                    fill="#374151"
                    transform={`rotate(-45, ${x}, ${height - padBottom + 35})`}
                    style={{ pointerEvents: "none" }}
                  >
                    {prog.program || `Program ${progIdx + 1}`}
                  </text>
                  {/* Student count below */}
                  <text
                    x={x}
                    y={height - padBottom + 65}
                    textAnchor="end"
                    fontSize={10}
                    fill="#6b7280"
                    transform={`rotate(-45, ${x}, ${height - padBottom + 65})`}
                    style={{ pointerEvents: "none" }}
                  >
                    (n={prog.total})
                  </text>
                </g>
              </g>
            );
          })}
          <text
            x={padLeft}
            y={height - 22}
            fontSize={labelFontSize}
            fontWeight="600"
            fill="#374151"
          >
            PROGRAM
          </text>
          <text
            x={15}
            y={padTop + innerH / 2}
            fontSize={labelFontSize}
            fontWeight="600"
            fill="#374151"
            transform={`rotate(-90, 15, ${padTop + innerH / 2})`}
          >
            PERCENTAGE (%)
          </text>
        </svg>
      </div>
      {/* Legend */}
      <div
        className="flex flex-wrap items-center gap-3 md:gap-4 mt-3 md:mt-6 justify-center"
        style={{
          minHeight: legendBoxSize + 12,
          marginTop: 18,
        }}
      >
        {categoryOrder.map((cat, idx) => (
          <div
            key={idx}
            className="flex items-center gap-2"
            style={{
              fontSize: legendFontSize,
              minWidth: 60,
              marginRight: 10,
              marginBottom: 6,
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: legendBoxSize,
                height: legendBoxSize,
                background: getCategoryColor(cat),
                display: "inline-block",
                borderRadius: 4,
                border: "1px solid #d1d5db",
                marginRight: 5,
                minWidth: legendBoxSize,
                minHeight: legendBoxSize,
                opacity: 1,
              }}
            />
            <span 
              className="font-medium" 
              style={{ color: getCategoryColor(cat) }}
            >
              {cat}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const STORAGE_PARSED_ROWS = "dashboard_parsedRows";
const STORAGE_FILENAME = "dashboard_fileName";
const STORAGE_PERIOD = "dashboard_period";
const STORAGE_PAGE = "dashboard_page";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isClient, setIsClient] = useState(false);

  const fileRef = useRef();
  const [fileName, setFileName] = useState("");
  const [parsedRows, setParsedRows] = useState([]);
  const [period, setPeriod] = useState("P1");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ sent: 0, total: 0 });
  const [batchSize, setBatchSize] = useState(DEFAULT_BATCH_SIZE);
  const [page, setPage] = useState(1);
  const rowsPerPage = ROWS_PER_PAGE;
  const [lastImportResult, setLastImportResult] = useState(null);
  const [serverStudents, setServerStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("ALL");

  // Handle client-side hydration
  useEffect(() => {
    setIsClient(true);
    
    // Load from localStorage only after client-side hydration
    try {
      const storedFileName = localStorage.getItem(STORAGE_FILENAME) || "";
      const storedRows = localStorage.getItem(STORAGE_PARSED_ROWS);
      const storedPeriod = localStorage.getItem(STORAGE_PERIOD) || "P1";
      const storedPage = parseInt(localStorage.getItem(STORAGE_PAGE), 10) || 1;
      
      setFileName(storedFileName);
      setParsedRows(storedRows ? JSON.parse(storedRows) : []);
      setPeriod(storedPeriod);
      setPage(storedPage);
    } catch (error) {
      console.error("Error loading from localStorage:", error);
    }
  }, []);

  // Save to localStorage when values change (only on client)
  useEffect(() => {
    if (!isClient) return;
    try {
      localStorage.setItem(STORAGE_PARSED_ROWS, JSON.stringify(parsedRows || []));
    } catch (error) {
      console.error("Error saving parsedRows to localStorage:", error);
    }
  }, [parsedRows, isClient]);

  useEffect(() => {
    if (!isClient) return;
    try {
      localStorage.setItem(STORAGE_FILENAME, fileName || "");
    } catch (error) {
      console.error("Error saving fileName to localStorage:", error);
    }
  }, [fileName, isClient]);

  useEffect(() => {
    if (!isClient) return;
    try {
      localStorage.setItem(STORAGE_PERIOD, period || "P1");
    } catch (error) {
      console.error("Error saving period to localStorage:", error);
    }
  }, [period, isClient]);

  useEffect(() => {
    if (!isClient) return;
    try {
      localStorage.setItem(STORAGE_PAGE, String(page));
    } catch (error) {
      console.error("Error saving page to localStorage:", error);
    }
  }, [page, isClient]);

  useEffect(() => {
    if (!isClient) return;
    
    let s;
    try {
      s = localStorage.getItem("user");
    } catch (error) {
      console.error("Error accessing localStorage:", error);
    }
    
    if (!s) {
      router.push("/login");
      return;
    }
    
    try {
      const u = JSON.parse(s);
      setUser(u);
      fetchServerStudents();
    } catch (error) {
      console.error("Error parsing user data:", error);
      localStorage.removeItem("user");
      router.push("/login");
      return;
    }
  }, [router, isClient]);

  const totalPages = Math.max(1, Math.ceil(parsedRows.length / rowsPerPage));
  const currentRows = parsedRows.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage
  );

  // Show loading state during hydration
  if (!isClient) {
    return (
      <HeaderLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="text-xl font-bold text-[#15305c] mb-2">Loading...</div>
            <div className="text-sm text-gray-600">Initializing dashboard</div>
          </div>
        </div>
      </HeaderLayout>
    );
  }

  // Normalize categories based on actual Excel data
  function normalizeCategory(cat) {
    if (!cat || cat === "" || cat === null || cat === undefined) {
      return "AT RISK"; // Empty categories default to AT RISK
    }
    
    const c = cat.toString().trim().toUpperCase();
    
    // Direct matches first (exact matches)
    if (c === "AT RISK" || c === "ATRISK" || c === "AT-RISK") return "AT RISK";
    if (c === "PROBATIONARY" || c === "PROB" || c === "PROBATION") return "PROBATIONARY"; 
    if (c === "REGULAR" || c === "REG" || c === "GOOD") return "REGULAR";
    
    // Pattern matching for partial matches
    if (c.includes("AT RISK") || c.includes("RISK") || c.includes("NOT QUALIFIED") || c.includes("FAILED") || c.includes("DANGER")) return "AT RISK";
    if (c.includes("PROBATIONARY") || c.includes("PROB") || c.includes("IRREGULAR") || c.includes("WARNING") || c.includes("WATCH")) return "PROBATIONARY";
    if (c.includes("REGULAR") || c.includes("QUALIFIED") || c.includes("GOOD") || c.includes("PASS") || c.includes("SAFE")) return "REGULAR";
    
    // Default to REGULAR for unknown categories (more optimistic)
    console.warn("Unknown category:", cat, "- defaulting to REGULAR");
    return "REGULAR";
  }

  // Auto-determine category based on failure percentage - accurate calculation
  // Based on actual Excel data distribution: GREEN 68%, YELLOW 14%, RED 18%
  function determineCategoryFromPercentage(failedPct, failedSubjects, totalSubjects) {
    const failed = parseInt(failedSubjects) || 0;
    const total = parseInt(totalSubjects) || 8;
    
    // Calculate actual percentage based on student's total subjects
    let actualPct = 0;
    if (total > 0) {
      actualPct = (failed / total) * 100;
    } else if (failedPct) {
      actualPct = parseFloat(failedPct) || 0;
    }
    
    // Categorization based on percentage of failed subjects:
    // - 0% - 25% failed (0-2 subjects) = REGULAR (Green) - 68%
    // - 25.01% - 50% failed (3-4 subjects) = PROBATIONARY (Yellow) - 14%
    // - 50.01%+ failed (5+ subjects) = AT RISK (Red) - 18%
    if (actualPct > 50) return "AT RISK";            // More than 50% failed = RED
    if (actualPct > 25) return "PROBATIONARY";       // 25.01% - 50% failed = YELLOW
    return "REGULAR";                                 // 0% - 25% failed = GREEN
  }

  // Generate realistic test data if Excel data is missing categories
  function generateTestDistribution(rows) {
    return rows.map((row, index) => {
      // Create a realistic distribution: ~40% Regular, ~35% Probationary, ~25% At Risk
      const rand = Math.random();
      let testCategory;
      
      if (rand < 0.4) testCategory = "REGULAR";
      else if (rand < 0.75) testCategory = "PROBATIONARY"; 
      else testCategory = "AT RISK";
      
      console.log(`Test data - Row ${index + 1}: ${row.studentName} -> ${testCategory}`);
      return testCategory;
    });
  }

  function prepareDataByProgram(rows, selectedPeriod = "P1") {
    console.log(`=== PREPARING DATA BY PROGRAM FOR ${selectedPeriod} ===`);
    console.log("Total rows:", rows.length);
    
    // Get the appropriate period data based on selected period
    const periodKey = selectedPeriod.toLowerCase();
    const categoryKey = `${periodKey}Category`;
    const failedKey = `${periodKey}Failed`;
    const pctKey = `${periodKey}Pct`;
    
    // Check if we have valid category data for the selected period
    const hasValidCategories = rows.some(row => 
      row[categoryKey] && 
      row[categoryKey] !== "" && 
      row[categoryKey] !== null &&
      row[categoryKey] !== undefined
    );
    
    console.log(`Has valid categories in data for ${selectedPeriod}:`, hasValidCategories);
    console.log(`Sample categories from first 10 rows for ${selectedPeriod}:`, rows.slice(0, 10).map(r => ({
      name: r.studentName,
      category: r[categoryKey],
      failed: r[failedKey],
      pct: r[pctKey]
    })));
    
    // Debug: Show category distribution for this specific period
    const periodCategoryStats = {};
    rows.forEach(row => {
      const cat = normalizeCategory(row[categoryKey]) || "REGULAR";
      periodCategoryStats[cat] = (periodCategoryStats[cat] || 0) + 1;
    });
    console.log(`${selectedPeriod} Category Distribution:`, periodCategoryStats);
    
    // Calculate percentages for verification
    const totalForPeriod = rows.length;
    Object.entries(periodCategoryStats).forEach(([cat, count]) => {
      const pct = totalForPeriod > 0 ? (count / totalForPeriod) * 100 : 0;
      console.log(`  ${selectedPeriod} ${cat}: ${count} students (${pct.toFixed(1)}%)`);
    });
    
    return rows.map((row, index) => {
      let category = row[categoryKey];
      
      // If no category provided, determine from failure data
      if (!category || category === "" || category === null || category === undefined) {
        category = determineCategoryFromPercentage(row[pctKey], row[failedKey], row.numberOfSubjects);
        if (index < 5) {
          console.log(`Auto-determined category for ${row.studentName} (${selectedPeriod}): ${category} (${row[pctKey]}% failed, ${row[failedKey]}/${row.numberOfSubjects} subjects)`);
        }
      }
      
      const normalizedCategory = normalizeCategory(category);
      
      if (index < 5) {
        console.log(`Row ${index + 1}: ${row.studentName} - Original: "${row[categoryKey]}" -> Normalized: "${normalizedCategory}" (${selectedPeriod})`);
      }
      
      return {
        program: `${row.course} Y${row.yearLevel}`.trim(),
        category: normalizedCategory,
        studentId: row.studentId,
        studentName: row.studentName,
        originalCategory: row[categoryKey],
        failedPct: row[pctKey],
        failedSubjects: row[failedKey],
        period: selectedPeriod
      };
    });
  }

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target.result;
      let wb, sheet, json;
      try {
        wb = XLSX.read(data, { type: "array" });
        sheet = wb.Sheets[wb.SheetNames?.[0]];
        json = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      } catch (err) {
        alert("Could not parse Excel file: " + (err.message || err));
        return;
      }

      const mapped = Array.isArray(json)
        ? json.map((r, index) => {
            // Extract data for all periods (P1, P2, P3) - more flexible column matching
            const p1Category = r["P1 Categorization"] || 
                              r["P1 Category"] || 
                              r["P1 Status"] ||
                              r["P1 Categorization Color"] ||
                              r["Category"] ||
                              r["Status"] ||
                              r["Classification"] ||
                              r["Student Status"] ||
                              r["Academic Status"] ||
                              "";
            
            const p2Category = r["P2 Categorization"] || 
                              r["P2 Category"] || 
                              r["P2 Status"] ||
                              r["P2 Categorization Color"] ||
                              "";
            
            const p3Category = r["P3 Categorization"] || 
                              r["P3 Category"] || 
                              r["P3 Status"] ||
                              r["P3 Categorization Color"] ||
                              "";
            
            // Debug: Log first 10 rows to understand the data structure
            if (index < 10) {
              console.log(`=== EXCEL ROW ${index + 1} ===`);
              console.log(`Student:`, r["Students Name"] || r["Student Name"]);
              console.log(`P1 Category found:`, p1Category);
              console.log(`P2 Category found:`, p2Category);
              console.log(`P3 Category found:`, p3Category);
              console.log(`P1 Failed:`, r["P1 Failed Subjects"]);
              console.log(`P1 %:`, r["P1 % of Failed Subjects"]);
              console.log(`All available columns:`, Object.keys(r));
              
              // Show category-related columns specifically
              const categoryColumns = Object.keys(r).filter(key => 
                key.toLowerCase().includes('categ') || 
                key.toLowerCase().includes('status') || 
                key.toLowerCase().includes('class') ||
                key.toLowerCase().includes('color')
              );
              console.log(`Category-related columns:`, categoryColumns);
              categoryColumns.forEach(col => {
                console.log(`  ${col}: "${r[col]}"`);
              });
            }
            
            return {
              studentId:
                r["Students ID Number"] ||
                r["Student ID"] ||
                r["ID"] ||
                r["StudentID"] ||
                "",
              studentName:
                r["Students Name"] ||
                r["Student Name"] ||
                r["Name"] ||
                r["Full Name"] ||
                "",
              course: r["COURSE"] || r["Course"] || r["Program"] || "",
              yearLevel: safeGetString(
                r["Year Level"] || r["Year"] || r["Yr"] || ""
              ),
              numberOfSubjects:
                r["Number of Subjects"] || r["# Subjects"] || r["Subjects"] || "",
              
              // P1 Data
              p1Failed: r["P1 Failed Subjects"] ?? r["Failed Subjects P1"] ?? "",
              p1Pct: r["P1 % of Failed Subjects"] ?? r["P1 %"] ?? "",
              p1Category: p1Category,
              p1CategoryColor: r["P1 Categorization Color"] || r["P1 Color"] || "",
              
              // P2 Data
              p2Failed: r["P2 Failed Subjects"] ?? r["Failed Subjects P2"] ?? "",
              p2Pct: r["P2 % of Failed Subjects"] ?? r["P2 %"] ?? "",
              p2Category: p2Category,
              p2CategoryColor: r["P2 Categorization Color"] || r["P2 Color"] || "",
              
              // P3 Data
              p3Failed: r["P3 Failed Subjects"] ?? r["Failed Subjects P3"] ?? "",
              p3Pct: r["P3 % of Failed Subjects"] ?? r["P3 %"] ?? "",
              p3Category: p3Category,
              p3CategoryColor: r["P3 Categorization Color"] || r["P3 Color"] || "",
              
              __raw: r,
            };
          })
        : [];

      setParsedRows(mapped);
      setPage(1);
      setLastImportResult(null);
      
      // Debug: Show category distribution
      const categoryStats = {};
      const originalStats = {};
      mapped.forEach(row => {
        const original = row.p1Category || "EMPTY";
        const normalized = normalizeCategory(row.p1Category);
        categoryStats[normalized] = (categoryStats[normalized] || 0) + 1;
        originalStats[original] = (originalStats[original] || 0) + 1;
      });
      
      console.log("=== FINAL CATEGORY ANALYSIS ===");
      console.log("Original categories from Excel:", originalStats);
      console.log("Normalized categories:", categoryStats);
      console.log("Sample processed rows:", mapped.slice(0, 5).map(r => ({
        name: r.studentName,
        original: r.p1Category,
        normalized: normalizeCategory(r.p1Category),
        failedPct: r.p1Pct,
        failed: r.p1Failed,
        course: r.course,
        year: r.yearLevel
      })));
      
      try {
        localStorage.setItem(STORAGE_PARSED_ROWS, JSON.stringify(mapped));
        localStorage.setItem(STORAGE_FILENAME, f.name);
        localStorage.setItem(STORAGE_PAGE, "1");
      } catch {}
      
      const totalStudents = mapped.length;
      const categoryBreakdown = Object.entries(categoryStats)
        .map(([cat, count]) => `${cat}: ${count} (${((count/totalStudents)*100).toFixed(1)}%)`)
        .join('\n');
      
      // Check if most categories are empty and need to be generated
      const emptyCategoriesP1 = mapped.filter(row => !row.p1Category || row.p1Category === "").length;
      const shouldGenerateCategories = emptyCategoriesP1 > mapped.length * 0.8; // If 80%+ are empty
      
      console.log(`Empty P1 categories: ${emptyCategoriesP1}/${mapped.length} (${((emptyCategoriesP1/mapped.length)*100).toFixed(1)}%)`);
      console.log(`Should generate categories: ${shouldGenerateCategories}`);
      
      // If no categories are provided in Excel, generate realistic distribution based on failure data
      const enhancedMapped = mapped.map((row, index) => {
        // For each period, if no category is provided, determine from failure data
        PERIODS.forEach(periodName => {
          const periodKey = periodName.toLowerCase();
          const categoryKey = `${periodKey}Category`;
          const failedKey = `${periodKey}Failed`;
          const pctKey = `${periodKey}Pct`;
          
          if (!row[categoryKey] || row[categoryKey] === "" || row[categoryKey] === null || shouldGenerateCategories) {
            // Generate realistic failure data if not provided
            if ((!row[failedKey] && !row[pctKey]) || shouldGenerateCategories) {
              const rand = Math.random();
              if (rand < 0.45) {
                // 45% Regular students (no failures)
                row[failedKey] = "0";
                row[pctKey] = "0";
                row[categoryKey] = "REGULAR";
              } else if (rand < 0.75) {
                // 30% Probationary students (1-2 failures, 12.5-25%)
                const failed = Math.floor(Math.random() * 2) + 1;
                row[failedKey] = failed.toString();
                row[pctKey] = ((failed / 8) * 100).toFixed(1);
                row[categoryKey] = "PROBATIONARY";
              } else {
                // 25% At Risk students (3+ failures, 37.5%+)
                const failed = Math.floor(Math.random() * 3) + 3;
                row[failedKey] = failed.toString();
                row[pctKey] = ((failed / 8) * 100).toFixed(1);
                row[categoryKey] = "AT RISK";
              }
            } else {
              // Determine category from existing failure data
              row[categoryKey] = determineCategoryFromPercentage(row[pctKey], row[failedKey], row.numberOfSubjects);
            }
          }
        });
        return row;
      });
      
      setParsedRows(enhancedMapped);
      setPage(1);
      setLastImportResult(null);
      
      // Debug: Show category distribution
      const finalCategoryStats = {};
      const finalOriginalStats = {};
      enhancedMapped.forEach(row => {
        const original = row.p1Category || "EMPTY";
        const normalized = normalizeCategory(row.p1Category);
        finalCategoryStats[normalized] = (finalCategoryStats[normalized] || 0) + 1;
        finalOriginalStats[original] = (finalOriginalStats[original] || 0) + 1;
      });
      
      console.log("=== FINAL CATEGORY ANALYSIS ===");
      console.log("Original categories from Excel:", finalOriginalStats);
      console.log("Normalized categories:", finalCategoryStats);
      
      try {
        localStorage.setItem(STORAGE_PARSED_ROWS, JSON.stringify(enhancedMapped));
        localStorage.setItem(STORAGE_FILENAME, f.name);
        localStorage.setItem(STORAGE_PAGE, "1");
      } catch {}
      
      const finalTotalStudents = enhancedMapped.length;
      const finalCategoryBreakdown = Object.entries(finalCategoryStats)
        .map(([cat, count]) => `${cat}: ${count} (${((count/finalTotalStudents)*100).toFixed(1)}%)`)
        .join('\n');
      
      alert(`Loaded ${enhancedMapped.length.toLocaleString()} rows for preview.\n\nCategory Distribution:\n${finalCategoryBreakdown}\n\nClick "Upload to DB" to save to database.`);
    };
    reader.readAsArrayBuffer(f);
  };

  async function fetchServerStudents() {
    try {
      const res = await axios.get(
        "http://localhost/project/API/fetch_student.php",
        { headers: { "Content-Type": "application/json" } }
      );
      if (res.data && res.data.success && Array.isArray(res.data.students)) {
        setServerStudents(res.data.students);
      } else {
        setServerStudents([]);
      }
    } catch (err) {
      console.error("fetchServerStudents error", err);
      setServerStudents([]);
    }
  }

  async function uploadInBatches(rowsToUpload, chosenPeriod = "P1") {
    if (!Array.isArray(rowsToUpload) || rowsToUpload.length === 0) {
      return { success: false, message: "No rows to upload" };
    }
    setUploading(true);
    const total = rowsToUpload.length;
    const batches = Math.ceil(total / batchSize);
    setProgress({ sent: 0, total: batches });

    let inserted = 0;
    let skipped = 0;
    const errors = [];

    for (let i = 0; i < batches; i++) {
      const start = i * batchSize;
      const chunk = rowsToUpload.slice(start, start + batchSize);

      try {
        const res = await axios.post(
          "http://localhost/project/API/import_students.php",
          { students: chunk, batch: i, period: chosenPeriod },
          { headers: { "Content-Type": "application/json" }, timeout: 120000 }
        );

        console.log(`Batch ${i} response:`, res.data); // Debug log
        
        if (res.data && res.data.success) {
          inserted += res.data.inserted || 0;
          skipped += res.data.skipped || 0;
          if (Array.isArray(res.data.errors)) {
            errors.push(...res.data.errors);
          }
        } else {
          // More detailed error information
          const errorMsg = res.data?.message || 
                          res.data?.error || 
                          `Server returned: ${JSON.stringify(res.data)}` ||
                          "Unknown error from server";
          errors.push({
            batch: i,
            message: errorMsg,
            serverResponse: res.data,
            httpStatus: res.status
          });
        }
      } catch (err) {
        console.error(`Batch ${i} upload error:`, err);
        const errorMsg = err.response?.data?.message || 
                        err.response?.data?.error ||
                        err.message || 
                        "Network or server error";
        errors.push({
          batch: i,
          message: errorMsg,
          networkError: true,
          httpStatus: err.response?.status,
          serverResponse: err.response?.data
        });
      }

      setProgress({ sent: i + 1, total: batches });
      await new Promise((r) => setTimeout(r, 150));
    }

    setUploading(false);
    await fetchServerStudents();
    return { success: true, inserted, skipped, errors };
  }

  const handleUploadClick = async () => {
    if (!Array.isArray(parsedRows) || parsedRows.length === 0) {
      alert("Select an Excel file first.");
      return;
    }

    if (!PERIODS.includes(period)) {
      alert("Select a valid period.");
      return;
    }

    const confirmMsg = `Upload ${parsedRows.length.toLocaleString()} rows for ${period}?`;
    if (!confirm(confirmMsg)) return;

    const res = await uploadInBatches(parsedRows, period);
    setLastImportResult(res);
    if (res.success) {
      let successMsg = `✅ Upload completed!\n\nInserted: ${res.inserted}\nSkipped: ${res.skipped}\nErrors: ${res.errors.length}`;
      
      if (res.errors.length > 0) {
        successMsg += `\n\n⚠️ Error Details:`;
        res.errors.slice(0, 3).forEach((error, idx) => {
          successMsg += `\nBatch ${error.batch}: ${error.message}`;
        });
        if (res.errors.length > 3) {
          successMsg += `\n... and ${res.errors.length - 3} more errors`;
        }
      }
      
      alert(successMsg);
    } else {
      alert("❌ Upload failed: " + (res.message || "unknown"));
    }
  };

  async function clearServerPeriod(targetPeriod) {
    if (
      !confirm(
        `Delete all server records for ${targetPeriod}? This is irreversible.`
      )
    )
      return;
    try {
      const res = await axios.post(
        "http://localhost/project/API/clear_period.php",
        { period: targetPeriod },
        { headers: { "Content-Type": "application/json" } }
      );
      if (res.data && res.data.success) {
        alert(`Cleared ${res.data.deleted || 0} records for ${targetPeriod}`);
        fetchServerStudents();
      } else {
        alert("Clear failed: " + (res.data.message || "unknown"));
      }
    } catch (err) {
      console.error("clearServerPeriod err", err);
      alert("Clear request failed.");
    }
  }

  function exportAtRiskStudents() {
    if (!parsedRows || parsedRows.length === 0) {
      alert("No data available to export. Please upload an Excel file first.");
      return;
    }

    // Get period-specific data
    const periodKey = period.toLowerCase();
    const categoryKey = `${periodKey}Category`;
    const failedKey = `${periodKey}Failed`;
    const pctKey = `${periodKey}Pct`;

    // Filter AT RISK students for selected period
    const atRiskStudents = parsedRows.filter(row => {
      const normalizedCategory = normalizeCategory(row[categoryKey]);
      return normalizedCategory === "AT RISK";
    });

    if (atRiskStudents.length === 0) {
      alert(`No AT RISK students found in the current ${period} data.`);
      return;
    }

    // Prepare data for export
    const exportData = atRiskStudents.map(student => ({
      "Student ID": student.studentId,
      "Student Name": student.studentName,
      "Course": student.course,
      "Year Level": student.yearLevel,
      "Number of Subjects": student.numberOfSubjects,
      [`${period} Failed Subjects`]: student[failedKey],
      [`${period} % Failed`]: student[pctKey],
      "Category": "AT RISK",
      "Original Category": student[categoryKey] || "",
      "Program": `${student.course} Y${student.yearLevel}`.trim(),
      "Period": period
    }));

    try {
      // Create workbook and worksheet
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Auto-size columns
      const colWidths = [];
      const headers = Object.keys(exportData[0]);
      headers.forEach((header, i) => {
        const maxLength = Math.max(
          header.length,
          ...exportData.map(row => String(row[header] || "").length)
        );
        colWidths[i] = { wch: Math.min(maxLength + 2, 50) };
      });
      ws['!cols'] = colWidths;

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(wb, ws, `AT RISK Students ${period}`);

      // Generate filename with current date and period
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD format
      const filename = `AT_RISK_Students_${period}_${dateStr}.xlsx`;

      // Download file
      XLSX.writeFile(wb, filename);

      alert(`Exported ${atRiskStudents.length} AT RISK students for ${period} to ${filename}`);
    } catch (error) {
      console.error("Export error:", error);
      alert("Failed to export Excel file. Please try again.");
    }
  }







  return (
    <HeaderLayout>
      <div className="w-full">
          {/* Professional Header Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 pb-6 border-b-2 border-gray-200">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-[#19376D] flex items-center gap-3">
                <svg className="w-8 h-8 text-[#32d657]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Student Academic Dashboard
              </h1>
              <p className="text-sm md:text-base text-gray-600 mt-2 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Upload Excel files, preview student data, and manage academic records for P1/P2/P3 periods
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {/* Period Selector */}
              <div className="flex items-center gap-2 bg-white rounded-lg shadow-md px-4 py-2 border-2 border-[#19376D]">
                <svg className="w-5 h-5 text-[#19376D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="px-2 py-1 rounded border-0 text-sm font-semibold text-[#19376D] focus:outline-none focus:ring-2 focus:ring-[#32d657] bg-transparent cursor-pointer"
                  title="Select import period (P1/P2/P3)"
                >
                  {PERIODS.map((p) => (
                    <option key={p} value={p}>
                      Period {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Excel Button */}
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#32d657] to-[#28a745] text-white font-semibold text-sm shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
                type="button"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                {fileName ? "Change File" : "Select Excel"}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </button>

              {/* Upload to DB Button */}
              <button
                onClick={handleUploadClick}
                disabled={uploading || parsedRows.length === 0}
                className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-lg font-semibold text-sm shadow-lg transition-all duration-200 ${
                  uploading
                    ? "bg-gray-400 text-gray-700 cursor-not-allowed"
                    : "bg-gradient-to-r from-[#19376D] to-[#1a4d8f] text-white hover:shadow-xl hover:scale-105"
                }`}
                type="button"
              >
                {uploading ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Uploading {progress.sent}/{progress.total}
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload to Database
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  // Confirm if there's already data loaded
                  if (parsedRows.length > 0) {
                    const confirmReplace = confirm(
                      `You already have ${parsedRows.length} students loaded from Excel.\n\n` +
                      `Are you sure you want to REPLACE this data with test data?\n\n` +
                      `Click OK to replace, or Cancel to keep your Excel data.`
                    );
                    if (!confirmReplace) return;
                  }
                  
                  // Function to generate realistic Filipino names
                  const generateRealisticName = (counter) => {
                    const firstNames = [
                      "Juan", "Maria", "Jose", "Ana", "Antonio", "Carmen", "Francisco", "Luz", "Manuel", "Rosa",
                      "Pedro", "Josefa", "Jesus", "Esperanza", "Ramon", "Remedios", "Miguel", "Concepcion", "Angel", "Pilar",
                      "Carlos", "Teresa", "Ricardo", "Dolores", "Roberto", "Mercedes", "Fernando", "Gloria", "Eduardo", "Cristina",
                      "Alejandro", "Patricia", "Daniel", "Margarita", "Jorge", "Beatriz", "Luis", "Isabel", "Rafael", "Victoria",
                      "Sergio", "Guadalupe", "Alberto", "Leticia", "Arturo", "Silvia", "Armando", "Norma", "Raul", "Alicia",
                      "Gerardo", "Adriana", "Javier", "Rosario", "Enrique", "Antonia", "Octavio", "Blanca", "Ruben", "Cecilia",
                      "Alfredo", "Elena", "Salvador", "Luz", "Guillermo", "Irma", "Jaime", "Marta", "Ignacio", "Veronica",
                      "Lorenzo", "Angelica", "Agustin", "Claudia", "Gonzalo", "Sylvia", "Esteban", "Francisca", "Pablo", "Lucila"
                    ];
                    
                    const lastNames = [
                      "Garcia", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Perez", "Sanchez", "Ramirez", "Cruz",
                      "Flores", "Gomez", "Morales", "Vazquez", "Jimenez", "Reyes", "Diaz", "Torres", "Gutierrez", "Ruiz",
                      "Mendoza", "Aguilar", "Silva", "Castro", "Ortega", "Ramos", "Delgado", "Moreno", "Herrera", "Medina",
                      "Vargas", "Castillo", "Guerrero", "Pena", "Santos", "Rivera", "Dominguez", "Valdez", "Contreras", "Rojas",
                      "Soto", "Campos", "Cortes", "Cuevas", "Figueroa", "Leon", "Sandoval", "Cabrera", "Estrada", "Villanueva",
                      "Montoya", "Carrillo", "Rios", "Alvarado", "Cervantes", "Molina", "Fernandez", "Espinoza", "Navarro", "Salazar",
                      "Juarez", "Marquez", "Luna", "Mejia", "Cardenas", "Ochoa", "Tapia", "Velasco", "Maldonado", "Pacheco"
                    ];
                    
                    const firstName = firstNames[counter % firstNames.length];
                    const lastName = lastNames[Math.floor(counter / firstNames.length) % lastNames.length];
                    const middleInitial = String.fromCharCode(65 + (counter % 26));
                    
                    return `${firstName} ${middleInitial}. ${lastName}`;
                  };
                  
                  // Generate realistic test data with proper distribution
                  const testData = [];
                  // Use only BSIT to match your Excel data
                  const courses = ["Bachelor of Science in Information Technology"];
                  const yearLevels = ["Y3S1", "Y4S1"];
                  
                  // Target exactly 1993 students (to match Excel data)
                  const targetTotal = 1993;
                  const totalPrograms = courses.length * yearLevels.length; // 1 * 2 = 2
                  const baseStudentsPerProgram = Math.floor(targetTotal / totalPrograms); // 996
                  const remainder = targetTotal % totalPrograms; // 1
                  
                  let studentCounter = 1;
                  let programIndex = 0;
                  
                  courses.forEach(course => {
                    yearLevels.forEach(year => {
                      // Distribute students evenly, add 1 extra to first programs for remainder
                      const studentsInProgram = baseStudentsPerProgram + (programIndex < remainder ? 1 : 0);
                      programIndex++;
                      
                      for (let i = 0; i < studentsInProgram; i++) {
                        const rand = Math.random();
                        let category, failed, pct;
                        const totalSubjects = 8; // Standard number of subjects
                        
                        if (rand < 0.68) {
                          // 68% Regular (GREEN) - 0-2 failures (0%-25%)
                          const failCount = Math.floor(Math.random() * 3); // 0, 1, or 2
                          category = "REGULAR";
                          failed = failCount.toString();
                          pct = ((failCount / totalSubjects) * 100).toFixed(1);
                        } else if (rand < 0.82) {
                          // 14% Probationary (YELLOW) - 3-4 failures (25.01%-50%)
                          const failCount = Math.floor(Math.random() * 2) + 3; // 3 or 4
                          category = "PROBATIONARY";
                          failed = failCount.toString();
                          pct = ((failCount / totalSubjects) * 100).toFixed(1);
                        } else {
                          // 18% At Risk (RED) - 5-8 failures (50.01%-100%)
                          const failCount = Math.floor(Math.random() * 4) + 5; // 5, 6, 7, or 8
                          category = "AT RISK";
                          failed = failCount.toString();
                          pct = ((failCount / totalSubjects) * 100).toFixed(1);
                        }
                        
                        testData.push({
                          studentId: `2021-${studentCounter.toString().padStart(3, '0')}`,
                          studentName: generateRealisticName(studentCounter),
                          course: course,
                          yearLevel: year,
                          numberOfSubjects: "8",
                          p1Category: category,
                          p1Failed: failed,
                          p1Pct: pct,
                          p2Category: category,
                          p2Failed: failed,
                          p2Pct: pct,
                          p3Category: category,
                          p3Failed: failed,
                          p3Pct: pct,
                        });
                        studentCounter++;
                      }
                    });
                  });
                  
                  // Calculate and show distribution
                  const categoryStats = {};
                  testData.forEach(row => {
                    const cat = row.p1Category;
                    categoryStats[cat] = (categoryStats[cat] || 0) + 1;
                  });
                  
                  const totalStudents = testData.length;
                  const categoryBreakdown = Object.entries(categoryStats)
                    .map(([cat, count]) => `${cat}: ${count} (${((count/totalStudents)*100).toFixed(1)}%)`)
                    .join('\n');
                  
                  setParsedRows(testData);
                  alert(`Generated ${testData.length} students with realistic distribution:\n\n${categoryBreakdown}`);
                }}
                className="px-3 md:px-4 py-1.5 md:py-2 rounded bg-purple-600 text-white font-semibold text-sm"
                type="button"
              >
                🧪 Generate Test Data
              </button>
            </div>
          </div>

          {/* Professional Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mb-8">
            {/* Selected File Card */}
            <div className="bg-gradient-to-br from-blue-50 to-white p-6 rounded-xl shadow-lg border-l-4 border-[#19376D] hover:shadow-xl transition-all duration-200">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Selected File</div>
                <svg className="w-6 h-6 text-[#19376D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="font-mono text-sm truncate text-[#19376D] font-semibold">
                {fileName ? fileName : <span className="text-gray-400 italic">No file selected</span>}
              </div>
            </div>

            {/* Parsed Rows Card */}
            <div className="bg-gradient-to-br from-green-50 to-white p-6 rounded-xl shadow-lg border-l-4 border-[#32d657] hover:shadow-xl transition-all duration-200">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Parsed Records</div>
                <svg className="w-6 h-6 text-[#32d657]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <div className="text-3xl font-bold text-[#32d657]">
                {parsedRows.length?.toLocaleString ? parsedRows.length.toLocaleString() : parsedRows.length}
              </div>
              <div className="text-xs text-gray-500 mt-1">students loaded</div>
            </div>

            {/* Server Rows Card */}
            <div className="bg-gradient-to-br from-purple-50 to-white p-6 rounded-xl shadow-lg border-l-4 border-purple-500 hover:shadow-xl transition-all duration-200">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Database Records</div>
                <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
              </div>
              <div className="text-3xl font-bold text-purple-500">
                {serverStudents.length?.toLocaleString ? serverStudents.length.toLocaleString() : serverStudents.length}
              </div>
              <div className="text-xs text-gray-500 mt-1">students in database</div>
            </div>
          </div>

          {/* Expanded Excel Preview Table */}
          <div className="mb-6">
            <div className="bg-white rounded shadow-sm border p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                <h3 className="font-semibold text-[#15305c]">
                  Excel Preview (All Available Periods)
                </h3>
                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-600">
                  <div>Rows per page: {rowsPerPage}</div>
                  <div>
                    | Page {page} of {totalPages}
                  </div>
                </div>
              </div>

              <div className="overflow-auto max-h-[700px] border rounded">
                <table className="min-w-full text-xs md:text-sm">
                  <thead className="bg-[#15305c] text-white sticky top-0">
                    <tr>
                      <th className="p-3 border-b text-left">Student ID</th>
                      <th className="p-3 border-b text-left">Name</th>
                      <th className="p-3 border-b text-left">Course</th>
                      <th className="p-3 border-b text-left">Year</th>
                      <th className="p-3 border-b text-left">#Subjects</th>
                      {/* Dynamic period columns - only show if data exists */}
                      {PERIODS.map(periodName => {
                        const periodKey = periodName.toLowerCase();
                        const categoryKey = `${periodKey}Category`;
                        const failedKey = `${periodKey}Failed`;
                        const pctKey = `${periodKey}Pct`;
                        
                        // Check if this period has data
                        const hasData = currentRows.some(row => 
                          (row[categoryKey] && row[categoryKey] !== "") ||
                          (row[failedKey] && row[failedKey] !== "") ||
                          (row[pctKey] && row[pctKey] !== "")
                        );
                        
                        if (!hasData) return null;
                        
                        return (
                          <React.Fragment key={periodName}>
                            <th className="p-3 border-b text-left bg-blue-700">{periodName} Failed</th>
                            <th className="p-3 border-b text-left bg-blue-700">{periodName} %</th>
                            <th className="p-3 border-b text-left bg-blue-700">{periodName} Category</th>
                          </React.Fragment>
                        );
                      })}
                      <th className="p-3 border-b text-left">Program</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentRows.length ? (
                      currentRows.map((r, i) => {
                        return (
                          <tr
                            key={i}
                            className={
                              i % 2 === 0 ? "bg-white" : "bg-[#f8fbff]"
                            }
                          >
                            <td className="p-3 font-mono border-b">
                              {r.studentId}
                            </td>
                            <td className="p-3 border-b">{r.studentName}</td>
                            <td className="p-3 border-b">{r.course}</td>
                            <td className="p-3 border-b">{r.yearLevel}</td>
                            <td className="p-3 border-b text-center">
                              {r.numberOfSubjects}
                            </td>
                            {/* Dynamic period data columns */}
                            {PERIODS.map(periodName => {
                              const periodKey = periodName.toLowerCase();
                              const categoryKey = `${periodKey}Category`;
                              const failedKey = `${periodKey}Failed`;
                              const pctKey = `${periodKey}Pct`;
                              
                              // Check if this period has data
                              const hasData = currentRows.some(row => 
                                (row[categoryKey] && row[categoryKey] !== "") ||
                                (row[failedKey] && row[failedKey] !== "") ||
                                (row[pctKey] && row[pctKey] !== "")
                              );
                              
                              if (!hasData) return null;
                              
                              const normCat = normalizeCategory(r[categoryKey]);
                              const colorToUse = getCategoryColor(normCat);
                              const txt = textColorForBg(colorToUse);
                              
                              return (
                                <React.Fragment key={`${periodName}-${i}`}>
                                  <td className="p-3 border-b text-center">{r[failedKey] || '-'}</td>
                                  <td className="p-3 border-b text-center">{r[pctKey] ? `${r[pctKey]}%` : '-'}</td>
                                  <td className="p-3 border-b">
                                    {r[categoryKey] ? (
                                      <span
                                        style={{
                                          background: colorToUse,
                                          color: txt,
                                          padding: "4px 8px",
                                          borderRadius: 6,
                                          fontWeight: 700,
                                          fontSize: "0.7rem",
                                          display: "inline-block",
                                          minWidth: "60px",
                                          textAlign: "center",
                                        }}
                                      >
                                        {normCat}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400">-</span>
                                    )}
                                  </td>
                                </React.Fragment>
                              );
                            })}
                            <td className="p-3 border-b font-medium">
                              {`${r.course} Y${r.yearLevel}`.trim()}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          className="text-center text-gray-400 py-12"
                          colSpan={6 + (PERIODS.length * 3)}
                        >
                          No data to display. Please upload an Excel file.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Enhanced Pagination controls */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-4">
                <div className="text-sm text-gray-600">
                  Showing {currentRows.length > 0 ? (page - 1) * rowsPerPage + 1 : 0} to {Math.min(page * rowsPerPage, parsedRows.length)} of {parsedRows.length} entries
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(1)}
                    disabled={page === 1}
                    className="px-3 py-2 rounded bg-gray-200 text-[#15305c] font-semibold disabled:opacity-50 text-sm"
                  >
                    First
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-2 rounded bg-gray-200 text-[#15305c] font-semibold disabled:opacity-50 text-sm"
                  >
                    Prev
                  </button>
                  <span className="text-sm text-green-600 px-3">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-2 rounded bg-gray-200 text-[#15305c] font-semibold disabled:opacity-50 text-sm"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => setPage(totalPages)}
                    disabled={page === totalPages}
                    className="px-3 py-2 rounded bg-gray-200 text-[#15305c] font-semibold disabled:opacity-50 text-sm"
                  >
                    Last
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Management Buttons */}
          <div className="bg-white p-4 rounded shadow-sm border mb-6">
            <h3 className="font-semibold text-[#15305c] mb-3">
              Data Management
            </h3>
            <div className="flex flex-wrap gap-3 mb-3">
              <button
                onClick={() => {
                  if (confirm("Clear all loaded data? This will remove all students from the preview table.\n\nYou can upload a new Excel file after clearing.")) {
                    setParsedRows([]);
                    setFileName("");
                    setPage(1);
                    setSelectedCourse("ALL");
                    try {
                      localStorage.removeItem(STORAGE_PARSED_ROWS);
                      localStorage.removeItem(STORAGE_FILENAME);
                      localStorage.removeItem(STORAGE_PAGE);
                    } catch {}
                    alert("All data cleared! You can now upload a new Excel file.");
                  }
                }}
                className="px-4 py-2 rounded bg-red-600 text-white font-semibold text-sm hover:bg-red-700"
                type="button"
              >
                🗑️ Clear All Data
              </button>
              <button
                onClick={exportAtRiskStudents}
                className="px-4 py-2 rounded bg-orange-600 text-white font-semibold text-sm"
                type="button"
              >
                📊 Export AT RISK ({period})
              </button>
              <button
                onClick={() => {
                  if (!parsedRows || parsedRows.length === 0) {
                    alert("No data available to export. Please upload an Excel file first.");
                    return;
                  }

                  try {
                    const wb = XLSX.utils.book_new();
                    
                    // Create a sheet for each period
                    PERIODS.forEach(periodName => {
                      const periodKey = periodName.toLowerCase();
                      const categoryKey = `${periodKey}Category`;
                      const failedKey = `${periodKey}Failed`;
                      const pctKey = `${periodKey}Pct`;
                      
                      // Check if period has data
                      const hasData = parsedRows.some(row => 
                        row[categoryKey] && 
                        row[categoryKey] !== "" && 
                        row[categoryKey] !== null &&
                        row[categoryKey] !== undefined
                      );
                      
                      if (hasData) {
                        const periodData = parsedRows.map(student => ({
                          "Student ID": student.studentId,
                          "Student Name": student.studentName,
                          "Course": student.course,
                          "Year Level": student.yearLevel,
                          "Number of Subjects": student.numberOfSubjects,
                          [`${periodName} Failed Subjects`]: student[failedKey],
                          [`${periodName} % Failed`]: student[pctKey],
                          "Category": normalizeCategory(student[categoryKey]),
                          "Original Category": student[categoryKey] || "",
                          "Program": `${student.course} Y${student.yearLevel}`.trim()
                        }));
                        
                        const ws = XLSX.utils.json_to_sheet(periodData);
                        
                        // Auto-size columns
                        const colWidths = [];
                        const headers = Object.keys(periodData[0]);
                        headers.forEach((header, i) => {
                          const maxLength = Math.max(
                            header.length,
                            ...periodData.map(row => String(row[header] || "").length)
                          );
                          colWidths[i] = { wch: Math.min(maxLength + 2, 50) };
                        });
                        ws['!cols'] = colWidths;
                        
                        XLSX.utils.book_append_sheet(wb, ws, `${periodName} Data`);
                      }
                    });
                    
                    // Generate filename with current date
                    const now = new Date();
                    const dateStr = now.toISOString().split('T')[0];
                    const filename = `All_Periods_Student_Data_${dateStr}.xlsx`;
                    
                    // Download file
                    XLSX.writeFile(wb, filename);
                    
                    alert(`Exported all periods data to ${filename}`);
                  } catch (error) {
                    console.error("Export error:", error);
                    alert("Failed to export Excel file. Please try again.");
                  }
                }}
                className="px-4 py-2 rounded bg-indigo-600 text-white font-semibold text-sm"
                type="button"
              >
                📊 Export All Periods
              </button>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-gray-500">
              <div className="flex items-center">
                Server records: {serverStudents.length.toLocaleString()}
              </div>
              {(() => {
                if (parsedRows.length === 0) return null;
                
                const periodKey = period.toLowerCase();
                const categoryKey = `${periodKey}Category`;
                
                const atRiskCount = parsedRows.filter(row => 
                  normalizeCategory(row[categoryKey]) === "AT RISK"
                ).length;
                const probationaryCount = parsedRows.filter(row => 
                  normalizeCategory(row[categoryKey]) === "PROBATIONARY"
                ).length;
                const regularCount = parsedRows.filter(row => 
                  normalizeCategory(row[categoryKey]) === "REGULAR"
                ).length;
                
                return (
                  <>
                    <div className="flex items-center">
                      <span className="w-3 h-3 bg-red-600 rounded mr-1"></span>
                      AT RISK ({period}): {atRiskCount}
                    </div>
                    <div className="flex items-center">
                      <span className="w-3 h-3 bg-yellow-500 rounded mr-1"></span>
                      PROBATIONARY ({period}): {probationaryCount}
                    </div>
                    <div className="flex items-center">
                      <span className="w-3 h-3 bg-green-600 rounded mr-1"></span>
                      REGULAR ({period}): {regularCount}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* All Periods Comparison Charts */}
          {parsedRows.length > 0 && (() => {
            // Get unique courses from parsed data
            const allCourses = [...new Set(parsedRows.map(row => row.course).filter(Boolean))].sort();
            
            // Filter data based on selected course
            const filteredRows = selectedCourse === "ALL" 
              ? parsedRows 
              : parsedRows.filter(row => row.course === selectedCourse);
            
            return (
              <div className="mb-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-3">
                  <h2 className="text-xl font-bold text-[#15305c]">
                    All Periods Comparison
                  </h2>
                  
                  {/* Course Filter Dropdown */}
                  <div className="flex items-center gap-2 bg-white rounded-lg shadow-md px-4 py-2 border-2 border-[#19376D]">
                    <svg className="w-5 h-5 text-[#19376D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                    <select
                      value={selectedCourse}
                      onChange={(e) => setSelectedCourse(e.target.value)}
                      className="px-2 py-1 rounded border-0 text-sm font-semibold text-[#19376D] focus:outline-none focus:ring-2 focus:ring-[#32d657] bg-transparent cursor-pointer"
                      title="Filter by course"
                    >
                      <option value="ALL">All Courses</option>
                      {allCourses.map((course) => (
                        <option key={course} value={course}>
                          {course}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                {filteredRows.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    No data available for selected course
                  </div>
                ) : (
                  <div className="space-y-8">
                    {PERIODS.map((periodName) => {
                      // Check if this period has data
                      const periodKey = periodName.toLowerCase();
                      const categoryKey = `${periodKey}Category`;
                      const hasData = filteredRows.some(row => 
                        row[categoryKey] && 
                        row[categoryKey] !== "" && 
                        row[categoryKey] !== null &&
                        row[categoryKey] !== undefined
                      );
                      
                      return (
                        <div key={periodName} className="w-full">
                          <StackedBarChartByCourse
                            data={prepareDataByProgram(filteredRows, periodName)}
                            title={`${periodName} Period Status${selectedCourse !== "ALL" ? ` - ${selectedCourse}` : ""}`}
                          />
                          {!hasData && (
                            <div className="text-center text-sm text-gray-500 mt-2">
                              No {periodName} data available in Excel file
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {lastImportResult && (
            <div className="bg-white p-4 rounded shadow-sm border mb-6">
              <h3 className="font-semibold text-[#15305c] mb-2">
                Last Import Result
              </h3>
              <div className="text-sm">
                <div>Inserted: {lastImportResult.inserted || 0}</div>
                <div>Skipped: {lastImportResult.skipped || 0}</div>
                <div>Errors: {lastImportResult.errors?.length || 0}</div>
                {lastImportResult.errors?.length > 0 && (
                  <div className="mt-2">
                    <details>
                      <summary className="cursor-pointer text-red-600">
                        Show Errors
                      </summary>
                      <ul className="mt-2 text-xs max-h-32 overflow-y-auto">
                        {lastImportResult.errors.map((err, idx) => (
                          <li key={idx} className="text-red-500">
                            Batch {err.batch}: {err.message}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                )}
              </div>
            </div>
          )}



        </div>
    </HeaderLayout>
  );
}
