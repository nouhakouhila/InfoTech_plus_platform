<?php
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\Auth\LogoutController;
use App\Http\Controllers\Auth\InviteController;
use App\Http\Controllers\Auth\TeamController;
use App\Http\Controllers\ActivityLogController;
use Illuminate\Support\Facades\Route;

// ── Public routes — no authentication required ──────────────────────
// These are grouped under 'auth' prefix so all URLs start with /api/auth/
Route::prefix('auth')->group(function () {

    // Stricter limit on login — 5 attempts per minute per IP
    // After this, Laravel returns 429 Too Many Requests automatically
    Route::post('/login',          [LoginController::class,          'login'])
         ->middleware('throttle:5,1');

    // Even stricter on forgot-password — prevents email bombing
    Route::post('/forgot-password',[ForgotPasswordController::class, 'send'])
         ->middleware('throttle:3,1');

    Route::post('/reset-password', [ResetPasswordController::class,  'reset']);

    // Register uses the invite token as proof — no session needed
    // throttle:5,1 stops brute-force token guessing
    Route::post('/register',       [RegisterController::class,       'register'])
         ->middleware('throttle:5,1');
});

// ── Protected routes — must be logged in ───────────────────────────
// ONE single group with auth:sanctum middleware
// Every route inside here automatically requires authentication
// If not authenticated → Laravel returns 401 Unauthenticated


// ── Protected routes — must be logged in ──────────────────────────────
Route::middleware(['auth:sanctum'])->group(function () {

    // Auth
    Route::post('/auth/logout', [LogoutController::class, 'logout']);
    Route::get('/auth/me',      fn() => response()->json(['user' => auth()->user()]));

    // Admin — all prefixed with /api/admin/
    Route::prefix('admin')->group(function () {

        Route::get('/activity-logs', [ActivityLogController::class, 'index']);

        // Team management
        Route::get('/team', [TeamController::class, 'index']);

        // ↓ {userId} matches the controller parameter name exactly
        Route::post('/team/{userId}/remove',  [TeamController::class, 'remove']);
        Route::post('/team/{userId}/restore', [TeamController::class, 'restore']);

        // Invite — throttled because it sends an email
        Route::post('/invite', [InviteController::class, 'send'])
             ->middleware('throttle:10,1');

        // Revoke invite
        Route::delete('/team/invites/{id}/revoke', [TeamController::class, 'revokeInvite']);

    }); // ← closes prefix('admin')

}); // ← closes middleware(['auth:sanctum'])