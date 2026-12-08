<?php
/**
 * Mentari Hati - Backend Proxy untuk Groq API
 * Digunakan oleh Quiz Generator & Game Generator
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *'); // Sesuaikan di production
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

$groqApiKey = getenv('GROQ_API_KEY');
if (empty($groqApiKey)) {
    echo json_encode(['error' => ['message' => 'Konfigurasi server bermasalah (API Key belum di-set).']]);
    exit;
}

// Check if using OpenRouter or Groq based on key prefix
$baseUrl = strpos($groqApiKey, 'sk-or-') === 0 
    ? 'https://openrouter.ai/api/v1' 
    : 'https://api.groq.com/openai/v1';

// 2. Read Request Payload
$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (!$data || !isset($data['model']) || !isset($data['messages'])) {
    echo json_encode(['error' => ['message' => 'Payload permintaan tidak valid.']]);
    exit;
}

// 3. Forward to Groq/OpenRouter
$ch = curl_init($baseUrl . '/chat/completions');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Content-Type: application/json',
    'Authorization: Bearer ' . $groqApiKey,
    'HTTP-Referer: ' . (isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : 'http://localhost'),
    'X-Title: Mentari Hati'
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

http_response_code($httpCode);
echo $response;
