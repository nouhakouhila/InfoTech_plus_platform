<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\HandleCors;          // ← import this

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {

        // HandleCors MUST be first — before anything else runs.
        // It needs to intercept the preflight OPTIONS request and
        // return the Access-Control-Allow-Origin header immediately.
        // If it runs after other middleware, it's already too late.
        $middleware->prepend(HandleCors::class);

        // CaptureRequestContext must run early — before any controller
        // tries to log an activity. prepend puts it near the front.
         $middleware->prepend(\App\Http\Middleware\CaptureRequestContext::class);

        // Registers Sanctum's cookie + session + CSRF middleware for API routes
        $middleware->statefulApi();

        // Our custom security headers on every response
        $middleware->append(\App\Http\Middleware\SecurityHeadersMiddleware::class);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();