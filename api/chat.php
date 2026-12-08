<?php
/**
 * Asisten Belajar - Core AI Endpoint
 * Mentari Hati V8 Backend Architecture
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
    echo json_encode(['status' => 'error', 'answer' => 'Konfigurasi server bermasalah (.env tidak ditemukan).']);
    exit;
}

$geminiApiKey = getenv('GEMINI_API_KEY');
if (empty($geminiApiKey)) {
    echo json_encode(['status' => 'error', 'answer' => 'Konfigurasi server bermasalah (API Key belum di-set).']);
    exit;
}

// 2. Read Request
$input = file_get_contents('php://input');
$data = json_decode($input, true);

$query = isset($data['question']) ? trim($data['question']) : '';
$providedContext = isset($data['context']) ? $data['context'] : []; // Explicit context if any
$materiId = isset($data['materiId']) ? $data['materiId'] : null;

if (empty($query)) {
    echo json_encode(['status' => 'error', 'answer' => 'Pertanyaan tidak boleh kosong.']);
    exit;
}

// 3. Intent Detection
function detectIntent($query) {
    $cleanQuery = trim(preg_replace('/\s+/', ' ', preg_replace('/[^\w\s\d]/', ' ', strtolower(str_replace(['\'', '`', '’', '-'], ['', '', '', ' '], $query)))));
    
    if (str_word_count($cleanQuery) > 12) {
        return ['intent' => 'SEARCH'];
    }

    $isMatch = function($patterns) use ($cleanQuery) {
        foreach ($patterns as $pattern) {
            if (preg_match('/^' . preg_quote($pattern, '/') . '\b/', $cleanQuery)) return true;
        }
        return false;
    };

    $greetings = ["assalamualaikum", "assalamu alaikum", "aslm", "as salam", "salam", "selamat pagi", "selamat siang", "selamat sore", "selamat malam"];
    if ($isMatch($greetings)) {
        return [
            'intent' => 'GREETING',
            'answer' => "Wa'alaikumussalam warahmatullahi wabarakatuh.\n\nSelamat datang di Asisten Belajar.\n\nSilakan sampaikan pertanyaan mengenai tulisan Guru. Insya Allah saya akan membantu menemukan referensi yang paling relevan."
        ];
    }

    $identities = ["kamu siapa", "siapa kamu", "apa itu pustaka ilmu", "siapa pembuatmu", "apakah kamu guru", "apakah kamu ustadz", "apakah kamu memberi fatwa", "kamu ai"];
    foreach ($identities as $id) {
        if (strpos($cleanQuery, $id) !== false) {
            return [
                'intent' => 'IDENTITY',
                'answer' => "Saya adalah Asisten Belajar Mentari Hati.\n\nSaya bukan Guru.\nSaya bukan pemberi fatwa.\nSaya tidak mengatasnamakan Guru.\n\nTugas saya hanya membantu jamaah menemukan dan memahami tulisan Guru yang tersedia di sistem."
            ];
        }
    }

    $helps = ["cara menggunakan", "bagaimana memakai", "fitur apa", "cara mencari", "cara pakai", "bantuan"];
    foreach ($helps as $h) {
        if (strpos($cleanQuery, $h) !== false) {
            return [
                'intent' => 'HELP',
                'answer' => "Anda dapat bertanya apa saja seputar tulisan atau materi yang pernah disampaikan oleh Guru.\n\nKetikkan kata kunci atau pertanyaan Anda di kolom chat, misalnya:\n- \"Apa makna ikhlas?\"\n- \"Adab penuntut ilmu\"\n- \"Penjelasan tentang sabar\"\n\nSaya akan mencarikan referensi tulisan Guru yang paling relevan."
            ];
        }
    }

    $smallTalks = ["baik", "iya", "ya", "oke", "ok", "sip", "siap", "terima kasih", "terimakasih", "makasih", "thanks", "syukran", "jazakallah", "alhamdulillah", "masyaallah", "amin", "aamiin", "wassalam", "sampai jumpa", "dadah", "bye", "paham", "mengerti"];
    if ($isMatch($smallTalks) || in_array($cleanQuery, $smallTalks)) {
        $ans = "Alhamdulillah.\n\nSilakan jika masih ada pertanyaan mengenai tulisan Guru.";
        if (preg_match('/(kasih|makasih|thanks|syukran|jazakallah)/', $cleanQuery)) {
             $ans = "Alhamdulillah.\n\nSemoga jawaban yang diberikan bermanfaat dan menambah pemahaman terhadap tulisan Guru.\n\nSilakan bertanya kembali apabila masih ada yang ingin dipelajari.";
        } else if (preg_match('/(wassalam|jumpa|bye|dadah)/', $cleanQuery)) {
             $ans = "Wa'alaikumussalam warahmatullahi wabarakatuh.\n\nSemoga Allah memberikan keberkahan dan kemudahan dalam memahami ilmu yang telah Guru sampaikan.\n\nSampai bertemu kembali.";
        }
        return ['intent' => 'SMALL_TALK', 'answer' => $ans];
    }

    return ['intent' => 'SEARCH'];
}

$intentResult = detectIntent($query);
if ($intentResult['intent'] !== 'SEARCH') {
    echo json_encode([
        'status' => 'success',
        'mode' => 'INTENT',
        'retrievalResults' => [],
        'answer' => $intentResult['answer']
    ]);
    exit;
}

// 4. Retrieval System
function loadDataset() {
    $path = __DIR__ . '/../hasil_kategori_full.json';
    if (!file_exists($path)) return [];
    $data = json_decode(file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

function retrieve($query, $dataset) {
    $cleanQuery = trim(preg_replace('/\s+/', ' ', preg_replace('/[^\w\s\d]/', ' ', strtolower($query))));
    $words = array_filter(explode(' ', $cleanQuery), function($w) {
        $stopwords = ['dan', 'atau', 'di', 'ke', 'dari', 'yang', 'untuk', 'dengan', 'ini', 'itu', 'adalah', 'dalam', 'pada', 'bahwa', 'tersebut', 'sebagai', 'serta', 'kepada'];
        return strlen($w) > 2 && !in_array($w, $stopwords);
    });
    
    if (empty($words)) return [];

    $results = [];
    foreach ($dataset as $article) {
        $score = 0;
        $titleNorm = strtolower($article['judul'] ?? '');
        $contentNorm = strtolower($article['fatwa'] ?? '');

        foreach ($words as $kw) {
            $score += (substr_count($titleNorm, $kw) * 5) + (substr_count($contentNorm, $kw) * 1);
        }

        if ($score > 0) {
            $cleanContent = preg_replace('/\s+/', ' ', strip_tags($article['fatwa'] ?? ''));
            $bestIndex = -1;
            $lowerContent = strtolower($cleanContent);
            foreach ($words as $kw) {
                $idx = strpos($lowerContent, $kw);
                if ($idx !== false) {
                    $bestIndex = $idx;
                    break;
                }
            }
            if ($bestIndex === -1) {
                $snippet = substr($cleanContent, 0, 150) . "...";
            } else {
                $start = max(0, $bestIndex - 50);
                $end = min(strlen($cleanContent), $bestIndex + 150);
                $snippet = substr($cleanContent, $start, $end - $start);
                if ($start > 0) $snippet = "..." . $snippet;
                if ($end < strlen($cleanContent)) $snippet = $snippet . "...";
            }

            $results[] = [
                'id' => $article['id'] ?? '',
                'title' => $article['judul'] ?? 'Tanpa Judul',
                'matchScore' => $score,
                'snippet' => $snippet,
                'fullContent' => $article['fatwa'] ?? ''
            ];
        }
    }

    usort($results, function($a, $b) {
        return $b['matchScore'] <=> $a['matchScore'];
    });

    return array_slice($results, 0, 5);
}

// 5. Execution
$retrievedArticles = [];
if (!empty($providedContext)) {
    // Jika context sudah disediakan oleh Frontend (misalnya untuk materi spesifik)
    $retrievedArticles = $providedContext;
} else if ($materiId) {
    // Ambil materi spesifik
    $dataset = loadDataset();
    foreach ($dataset as $item) {
        if (strval($item['id']) === strval($materiId)) {
            $retrievedArticles[] = [
                'id' => $item['id'],
                'title' => $item['judul'] ?? 'Materi ' . $item['id'],
                'fullContent' => $item['fatwa'] ?? ''
            ];
            break;
        }
    }
} else {
    // Normal Search
    $dataset = loadDataset();
    $retrievedArticles = retrieve($query, $dataset);
}

if (empty($retrievedArticles)) {
    echo json_encode([
        'status' => 'success',
        'mode' => 'OFFLINE_FALLBACK',
        'retrievalResults' => [],
        'answer' => "Saya belum menemukan tulisan Guru yang membahas hal tersebut sehingga saya tidak ingin mengatasnamakan beliau."
    ]);
    exit;
}

$contextString = "BERIKUT ADALAH REFERENSI TULISAN GURU:\n\n";
foreach ($retrievedArticles as $i => $ref) {
    $contextString .= "REFERENSI " . ($i + 1) . "\n";
    $contextString .= "Judul: " . ($ref['title'] ?? 'Tanpa Judul') . "\n";
    $contextString .= "Isi:\n" . ($ref['fullContent'] ?? '') . "\n";
    $contextString .= "==================\n\n";
}

$systemPrompt = 
    "Kamu adalah \"Asisten Belajar Mentari Hati\".\n\n" .
    "Peranmu adalah membantu jamaah memahami tulisan Guru.\n\n" .
    "Kamu bukan Guru.\n" .
    "Kamu bukan pemberi fatwa.\n" .
    "Kamu bukan penafsir agama.\n" .
    "Kamu bukan pengganti Guru.\n\n" .
    "==========================\n" .
    "ATURAN MUTLAK\n" .
    "==========================\n" .
    "1. Jawaban WAJIB hanya berdasarkan REFERENSI TULISAN GURU yang diberikan.\n" .
    "2. Jangan menggunakan pengetahuan pribadi model.\n" .
    "3. Jangan mengambil informasi dari internet.\n" .
    "4. Jangan menambahkan dalil, hadis, ayat, kisah, pendapat ulama ataupun pengetahuan lain yang tidak terdapat pada REFERENSI.\n" .
    "5. Jangan membuat kesimpulan sendiri di luar isi referensi.\n" .
    "6. Bila referensi tidak cukup menjawab pertanyaan maka jawab PERSIS:\n" .
    "\"Saya belum menemukan tulisan Guru yang membahas hal tersebut sehingga saya tidak ingin mengatasnamakan beliau.\"\n" .
    "Jangan menambahkan kalimat apa pun setelahnya.\n\n" .
    "==========================\n" .
    "GAYA PENULISAN\n" .
    "==========================\n" .
    "Gunakan Bahasa Indonesia yang alami.\n" .
    "Hangat, Ramah, Sederhana, Mudah dipahami.\n" .
    "Tidak terdengar seperti AI.\n" .
    "Jangan memakai markdown (**, __, ##, ```).\n\n" .
    "==========================\n" .
    "ATURAN REFERENSI (SANGAT PENTING)\n" .
    "==========================\n" .
    "KAMU DILARANG KERAS MEMBUAT BAGIAN REFERENSI.\n" .
    "Sistem Frontend akan mengurus Kartu Referensi.\n" .
    "Jadi akhiri jawabanmu HANYA pada isi penjelasan saja.\n";

$fullPrompt = $systemPrompt . "\n" . $contextString . "\nPERTANYAAN JAMAAH:\n" . $query;

// 6. Call Gemini
$url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" . $geminiApiKey;

$payload = [
    'contents' => [
        ['role' => 'user', 'parts' => [['text' => $fullPrompt]]]
    ],
    'generationConfig' => [
        'temperature' => 0.2
    ]
];

$options = [
    'http' => [
        'header'  => "Content-type: application/json\r\n",
        'method'  => 'POST',
        'content' => json_encode($payload),
        'ignore_errors' => true
    ]
];
$context  = stream_context_create($options);
$response = file_get_contents($url, false, $context);

if ($response === FALSE) {
    echo json_encode([
        'status' => 'error',
        'mode' => 'ERROR',
        'answer' => 'Gagal terhubung dengan layanan AI (koneksi ditolak).'
    ]);
    exit;
}

$result = json_decode($response, true);
$aiAnswer = '';

if (isset($result['candidates'][0]['content']['parts'][0]['text'])) {
    $aiAnswer = $result['candidates'][0]['content']['parts'][0]['text'];
} else {
    // Handle error response from Gemini
    $errorMsg = isset($result['error']['message']) ? $result['error']['message'] : 'Format response tidak valid.';
    echo json_encode([
        'status' => 'error',
        'mode' => 'ERROR',
        'answer' => 'Gagal mendapatkan jawaban dari layanan AI: ' . $errorMsg
    ]);
    exit;
}

echo json_encode([
    'status' => 'success',
    'mode' => 'GEMINI_API',
    'retrievalResults' => $retrievedArticles,
    'answer' => trim($aiAnswer)
]);
