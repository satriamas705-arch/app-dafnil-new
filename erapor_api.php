<?php
header('Content-Type: application/json; charset=utf-8');
http_response_code(404);
echo json_encode([
    'success' => false,
    'message' => 'Modul integrasi e-Rapor telah dihapus.'
]);
exit;
