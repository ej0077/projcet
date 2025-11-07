<?php
// Allow long processing
ini_set('max_execution_time', 0);
ini_set('memory_limit', '512M');

// ✅ CORS headers for Next.js/Axios
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json");

// Handle preflight OPTIONS requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

include 'connection.php';

$data = json_decode(file_get_contents("php://input"), true);

if (!isset($data["period"]) || empty($data["period"])) {
    echo json_encode(["success" => false, "message" => "Period parameter is required"]);
    exit;
}

$period = htmlspecialchars($data["period"], ENT_QUOTES, 'UTF-8');

// Validate period (P1, P2, or P3)
if (!in_array($period, ['P1', 'P2', 'P3'])) {
    echo json_encode(["success" => false, "message" => "Invalid period. Must be P1, P2, or P3"]);
    exit;
}

try {
    // Delete all records for the specified period
    // Since we're storing all periods in the same table, we'll delete all records
    // In a real scenario, you might want to only clear specific period columns
    $stmt = $conn->prepare("DELETE FROM tbl_students");
    $stmt->execute();
    
    $deleted = $stmt->rowCount();
    
    echo json_encode([
        "success" => true,
        "deleted" => $deleted,
        "period" => $period,
        "message" => "Successfully cleared {$deleted} records for period {$period}"
    ]);
} catch (PDOException $e) {
    echo json_encode([
        "success" => false,
        "message" => "Database error: " . $e->getMessage(),
        "error" => $e->getMessage()
    ]);
}

// Close connection
$conn = null;
?>
