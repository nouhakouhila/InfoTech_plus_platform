<?php
namespace App\Exceptions;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

class Handler extends ExceptionHandler
{
    // $dontReport: these exception types will NOT be written to your logs.
    // ValidationException is normal user behavior (bad form input), not an error.
    protected $dontReport = [
        ValidationException::class,
    ];

    public function render($request, Throwable $e)
    {
        // If the request expects a JSON response (all our API calls do):
        if ($request->expectsJson()) {

            // Validation errors (wrong email format, missing fields, etc.)
            // → Return them exactly: the frontend needs to know WHICH field failed
            if ($e instanceof ValidationException) {
                return response()->json([
                    'message' => 'Validation failed.',  // generic title
                    'errors'  => $e->errors(),          // specific field errors
                ], 422);
                // 422 = "Unprocessable Entity" = your data format is wrong
            }

            // Authentication errors (not logged in, token expired)
            // → 401 means "you need to log in first"
            if ($e instanceof AuthenticationException) {
                return response()->json([
                    'message' => 'Unauthenticated.',
                ], 401);
            }

            // Route not found (e.g. /api/somethingwrong)
            // → 404 but generic — don't reveal route structure
            if ($e instanceof NotFoundHttpException) {
                return response()->json([
                    'message' => 'Not found.',
                ], 404);
            }

            // ANY other error (database crash, code bug, etc.)
            // In development: show the real error so you can debug
            // In production: show NOTHING — "Server error" only
            // This prevents stack traces, file paths, and DB info from leaking
            return response()->json([
                'message' => app()->environment('production')
                    ? 'Server error. Please try again later.'
                    : $e->getMessage(),   // only shown in local/dev environment
            ], 500);
        }

        // For non-API requests, use Laravel's default handler
        return parent::render($request, $e);
    }
}