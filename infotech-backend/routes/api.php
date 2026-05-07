<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\Auth\LogoutController;
use App\Http\Controllers\Auth\InviteController;
use App\Http\Controllers\Auth\TeamController;
use App\Http\Controllers\Auth\TwoFactorController;
use App\Http\Controllers\ActivityLogController;
use Illuminate\Support\Facades\Route;

// ══════════════════════════════════════════════════════════════════
// PUBLIC ROUTES — no authentication required
// ══════════════════════════════════════════════════════════════════
Route::prefix('auth')->group(function () {

    Route::post('/login', [LoginController::class, 'login'])
         ->middleware('throttle:5,1');

    Route::post('/forgot-password', [ForgotPasswordController::class, 'send'])
         ->middleware('throttle:3,1');

    Route::post('/reset-password', [ResetPasswordController::class, 'reset']);

    Route::post('/register', [RegisterController::class, 'register'])
         ->middleware('throttle:5,1');

    // ── 2FA mid-login routes ───────────────────────────────────────
    // These are PUBLIC because the user is mid-login:
    //   - They passed the password check
    //   - They hold a signed temp token
    //   - They do NOT have a real session yet
    // So auth:sanctum would reject them — they must stay public
    Route::post('/two-factor/verify', [TwoFactorController::class, 'verify'])
         ->middleware('throttle:10,1');

    Route::post('/two-factor/resend', [TwoFactorController::class, 'resend'])
         ->middleware('throttle:3,1');

    // email-fallback is also mid-login — user has no session
    // They lost their phone and need a recovery code sent to email
    Route::post('/two-factor/email-fallback', [TwoFactorController::class, 'emailFallback'])
         ->middleware('throttle:3,1');

}); // ← closes public prefix('auth')


// ══════════════════════════════════════════════════════════════════
// PROTECTED ROUTES — must be logged in (real session required)
// ══════════════════════════════════════════════════════════════════
Route::middleware(['auth:sanctum'])->group(function () {

    // ── Own account actions (/api/auth/) ───────────────────────────
    // Things YOU do to YOUR OWN account
    Route::prefix('auth')->group(function () {

        Route::post('/logout', [LogoutController::class, 'logout']);

        Route::get('/me', fn() => response()->json([
            'user' => auth()->user(),
        ]));

        // ── 2FA settings — managing YOUR OWN 2FA ──────────────────
        // These require a real authenticated session
        // because you must be logged in to change your own settings
        Route::prefix('two-factor')->group(function () {

            Route::post('/enable',  [TwoFactorController::class, 'enable']);
            Route::post('/disable', [TwoFactorController::class, 'disable']);

            // TOTP setup — generates QR code + secret
            Route::get('/totp/setup',    [TwoFactorController::class, 'totpSetup']);

            // TOTP confirm — admin scans QR then enters first code to verify it worked
            Route::post('/totp/confirm', [TwoFactorController::class, 'totpConfirm']);

            // Regenerate backup codes — requires current app code as proof
            Route::post('/backup-codes/regenerate',
                [TwoFactorController::class, 'regenerateBackupCodes']
            );

        }); // ← closes prefix('two-factor')

    }); // ← closes prefix('auth')


    // ── Admin management actions (/api/admin/) ─────────────────────
    // Things you do to OTHER users or system-wide data
    Route::prefix('admin')->group(function () {

        // System-wide activity log
        Route::get('/activity-logs', [ActivityLogController::class, 'index']);

        // Team — managing OTHER admins
        Route::get('/team',                        [TeamController::class, 'index']);
        Route::post('/team/{userId}/remove',       [TeamController::class, 'remove']);
        Route::post('/team/{userId}/restore',      [TeamController::class, 'restore']);
        Route::delete('/team/invites/{id}/revoke', [TeamController::class, 'revokeInvite']);

        // Invite — sending access to a new person
        Route::post('/invite', [InviteController::class, 'send'])
             ->middleware('throttle:10,1');

    }); // ← closes prefix('admin')

}); // ← closes middleware(['auth:sanctum'])