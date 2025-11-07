<?php
// Allow long processing & big memory
ini_set('max_execution_time', 0); // No time limit
ini_set('memory_limit', '1024M'); // 1GB memory limit

// ✅ CORS headers for Next.js/Axios
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json");

// Handle preflight OPTIONS requests (important for Next.js dev mode)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

include 'connection.php';

$data = json_decode(file_get_contents("php://input"), true);

if (!isset($data["students"]) || !is_array($data["students"])) {
    echo json_encode(["success" => false, "message" => "No valid students data received"]);
    exit;
}

$students = $data["students"];
$inserted = 0;
$skipped = 0;
$errors = [];

foreach ($students as $s) {
    // Validate required fields
    if (
        !isset(
            $s["studentId"],
            $s["studentName"],
            $s["course"],
            $s["yearLevel"],
            $s["numberOfSubjects"],
            $s["p1Failed"],
            $s["p1Pct"],
            $s["p1Category"]
        )
    ) {
        $errors[] = ["id" => isset($s["studentId"]) ? $s["studentId"] : null, "error" => "Missing required fields"];
        $skipped++;
        continue;
    }

    // Sanitize data
    $studentId = isset($s["studentId"]) ? htmlspecialchars($s["studentId"], ENT_QUOTES, 'UTF-8') : '';
    $studentName = isset($s["studentName"]) ? htmlspecialchars($s["studentName"], ENT_QUOTES, 'UTF-8') : '';
    $course = isset($s["course"]) ? htmlspecialchars($s["course"], ENT_QUOTES, 'UTF-8') : '';
    $year = isset($s["yearLevel"]) ? htmlspecialchars($s["yearLevel"], ENT_QUOTES, 'UTF-8') : '';
    $numSubjects = isset($s["numberOfSubjects"]) ? htmlspecialchars($s["numberOfSubjects"], ENT_QUOTES, 'UTF-8') : '';
    $p1Failed = isset($s["p1Failed"]) ? htmlspecialchars($s["p1Failed"], ENT_QUOTES, 'UTF-8') : '';
    $p1Pct = isset($s["p1Pct"]) ? htmlspecialchars($s["p1Pct"], ENT_QUOTES, 'UTF-8') : '';
    $p1Category = isset($s["p1Category"]) ? htmlspecialchars($s["p1Category"], ENT_QUOTES, 'UTF-8') : '';

    // Avoid duplicates using PDO
    try {
        $stmt = $conn->prepare("SELECT 1 FROM tbl_students WHERE student_id = :student_id LIMIT 1");
        $stmt->execute([':student_id' => $studentId]);
        $exists = $stmt->fetch(PDO::FETCH_ASSOC);
    } catch (PDOException $e) {
        $errors[] = ["id" => $studentId, "error" => $e->getMessage()];
        $skipped++;
        continue;
    }
    if ($exists) {
        $skipped++;
        continue;
    }

    // ✅ FIXED: Use correct column names matching database schema
    try {
        $sql = "INSERT INTO tbl_students 
                (student_id, student_name, course, year_level, number_of_subjects, p1_failed, p1_pct, p1_category)
                VALUES (:student_id, :student_name, :course, :year_level, :number_of_subjects, :p1_failed, :p1_pct, :p1_category)";
        $insert_stmt = $conn->prepare($sql);
        $result = $insert_stmt->execute([
            ':student_id' => $studentId,
            ':student_name' => $studentName,
            ':course' => $course,
            ':year_level' => $year,
            ':number_of_subjects' => $numSubjects,
            ':p1_failed' => $p1Failed,
            ':p1_pct' => $p1Pct,
            ':p1_category' => $p1Category
        ]);

        if ($result) {
            $inserted++;
        } else {
            $errors[] = [
                "id" => $studentId,
                "error" => "Unknown error occurred during insert."
            ];
        }
    } catch (PDOException $e) {
        $errors[] = [
            "id" => $studentId,
            "error" => $e->getMessage()
        ];
    }
}

echo json_encode([
    "success" => ($inserted > 0),
    "inserted" => $inserted,
    "skipped" => $skipped,
    "errors" => $errors
]);

// Close connection if PDO
$conn = null;
?>