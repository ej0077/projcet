<?php
// ✅ Allow large requests and set proper headers
ini_set('max_execution_time', 0);
ini_set('memory_limit', '1024M');

// ✅ CORS headers for Next.js/Axios
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

// ✅ Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

include 'connection.php';

try {
    // ✅ FIXED: Use correct table name and column names
    $stmt = $conn->prepare("
        SELECT 
            student_id AS studentId, 
            student_name AS studentName, 
            course, 
            year_level AS yearLevel, 
            number_of_subjects AS numberOfSubjects, 
            p1_failed AS p1Failed, 
            p1_pct AS p1Pct, 
            p1_category AS p1Category,
            created_at AS createdAt
        FROM tbl_students 
        ORDER BY student_name ASC
    ");
    $stmt->execute();
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode(["success" => true, "students" => $students]);
} catch (PDOException $e) {
    echo json_encode(["success" => false, "error" => $e->getMessage()]);
}

// Close connection (optional for PDO)
$conn = null;
?>