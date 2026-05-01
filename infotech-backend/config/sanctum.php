<?php

use Laravel\Sanctum\Sanctum;

return [

   'stateful' => explode(',', env('SANCTUM_STATEFUL_DOMAINS', 'localhost,localhost:5173,127.0.0.1,127.0.0.1:8000')),
'guard' => ['web'],
'expiration' => null,   // session-based, no token expiry
'token_prefix' => '',
'middleware' => [
    'authenticate_session' => Laravel\Sanctum\Http\Middleware\AuthenticateSession::class,
    'encrypt_cookies'      => Illuminate\Cookie\Middleware\EncryptCookies::class,
    'validate_csrf_token'  => Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
],
];
