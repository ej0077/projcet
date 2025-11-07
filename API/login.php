<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json");

// ✅ Stop execution if preflight request (OPTIONS)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

include "connection.php"; // must use PDO

session_start();

$data = json_decode(file_get_contents("php://input"), true);
$operation = $data["operation"] ?? "";

if ($operation === "LoginUser") {
    $email = $data["email"] ?? "";
    $password = $data["password"] ?? "";

    if (empty($email) || empty($password)) {
        echo json_encode(["success" => false, "message" => "Missing email or password"]);
        exit;
    }

    try {
        $stmt = $conn->prepare("SELECT * FROM tbl_users WHERE email = :email");
        $stmt->bindParam(":email", $email);
        $stmt->execute();
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            echo json_encode([
                "success" => false,
                "message" => "Invalid email or not found",
                "debug" => [
                    "email_input" => $email,
                    "query" => "SELECT * FROM tbl_users WHERE email = '$email'"
                ]
            ]);
            exit;
        }

        // ✅ Compare password (SHA1)
        if ($user["password"] === sha1($password)) {
            $_SESSION["user_id"] = $user["user_id"];
            $_SESSION["email"] = $user["email"];
            $_SESSION["role"] = $user["role"];

            echo json_encode([
                "success" => true,
                "message" => "Login successful",
                "user" => [
                    "id" => $user["user_id"],
                    "email" => $user["email"],
                    "role" => $user["role"]
                ]
            ]);
        } else {
            echo json_encode(["success" => false, "message" => "Invalid password"]);
        }
    } catch (PDOException $e) {
        echo json_encode(["success" => false, "message" => "Database error: " . $e->getMessage()]);
    }
}
?>
