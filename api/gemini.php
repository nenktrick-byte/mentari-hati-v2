<?php
/**
 * Mentari Hati - Backend Proxy untuk Google Gemini API
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// 1. Helper function to load .env
function loadEnv($path) {
    if (!file_exists($path)) {
        return false;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) continue;
        list($name, $value) = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value, " \t\n\r\0\x0B\"'");
        if (!array_key_exists($name, $_SERVER) && !array_key_exists($name, $_ENV)) {
            putenv(sprintf('%s=%s', $name, $value));
            $_ENV[$name] = $value;
            $_SERVER[$name] = $value;
        }
    }
    return true;
}

$envPath = __DIR__ . '/../.env';
if (!loadEnv($envPath)) {
    echo json_encode(['error' => ['message' => 'Konfigurasi server bermasalah (.env tidak ditemukan).']]);
    exit;
}

$geminiApiKey = getenv('GEMINI_API_KEY');
if (empty($geminiApiKey)) {
    echo json_encode(['error' => ['message' => 'Konfigurasi server bermasalah (GEMINI_API_KEY belum di-set).']]);
    exit;
}

// 2. Read Request Payload
$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (!$data) {
    echo json_encode(['error' => ['message' => 'Payload permintaan tidak valid.']]);
    exit;
}

$model = isset($data['model']) ? $data['model'] : 'gemini-3.5-flash-lite';
if (empty($model) || $model === 'gemini-1.5-flash' || $model === 'gemini-2.5-flash' || $model === 'gemini-flash-latest') {
    $model = 'gemini-3.5-flash-lite';
}
$url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . urlencode($geminiApiKey);

// Remove model field before forwarding to Gemini
unset($data['model']);

// 3. Forward to Gemini API
$ch = curl_init($url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Content-Type: application/json'
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

http_response_code($httpCode);
echo $response;
