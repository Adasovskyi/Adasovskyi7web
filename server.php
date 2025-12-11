<?php
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

$input = json_decode(file_get_contents("php://input"), true);
$file = 'server_logs.json';

if (isset($input['action']) && $input['action'] === 'clear') {
    if (file_exists($file)) {
        unlink($file);
    }
    echo json_encode(["status" => "cleared"]);
    exit;
}

if ($input) {
    $now = DateTime::createFromFormat('U.u', microtime(true));
    if (!$now) { $now = new DateTime(); } 
    $serverTime = $now->format("Y-m-d H:i:s.v");
    
    $logEntry = [
        'event_id' => $input['event_id'] ?? 0,
        'message' => $input['message'] ?? '',
        'client_time' => $input['client_time'] ?? '',
        'server_time' => $serverTime,
        'method' => $input['method'] ?? 'unknown'
    ];

    $current_data = file_exists($file) ? json_decode(file_get_contents($file), true) : [];
    if (!is_array($current_data)) $current_data = [];
    
    if (isset($input['batch_data'])) {
        foreach ($input['batch_data'] as $item) {
             $item['server_save_time'] = $serverTime;
             $current_data[] = $item;
        }
    } else {
        $current_data[] = $logEntry;
    }

    file_put_contents($file, json_encode($current_data, JSON_PRETTY_PRINT));
    echo json_encode(["status" => "success", "server_time" => $serverTime]);

} elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (file_exists($file)) {
        echo file_get_contents($file);
    } else {
        echo json_encode([]);
    }
}
?>