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
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\ExpenseController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\StatisticsController;
use App\Http\Controllers\DashboardController;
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

            // Services catalog
        Route::get('/services',              [ServiceController::class, 'index']);
        Route::post('/services',             [ServiceController::class, 'store']);
        Route::put('/services/{service}',    [ServiceController::class, 'update']);
        Route::delete('/services/{service}', [ServiceController::class, 'destroy']);

           Route::get('/dashboard', [DashboardController::class, 'index']);

        // Product inventory
        Route::get('/products',                       [ProductController::class, 'index']);
        Route::post('/products',                      [ProductController::class, 'store']);
        Route::put('/products/{product}',             [ProductController::class, 'update']);
        Route::delete('/products/{product}',          [ProductController::class, 'destroy']);
        Route::post('/products/{product}/stock',      [ProductController::class, 'adjustStock']);

        // Transactions
        Route::get('/transactions',                   [TransactionController::class, 'index']);
        Route::post('/transactions',                  [TransactionController::class, 'store']);
        Route::delete('/transactions/{transaction}',  [TransactionController::class, 'destroy']);

        // Expenses
        Route::get('/expenses',              [ExpenseController::class, 'index']);
        Route::post('/expenses',             [ExpenseController::class, 'store']);
        Route::put('/expenses/{expense}',    [ExpenseController::class, 'update']);
        Route::delete('/expenses/{expense}', [ExpenseController::class, 'destroy']);

        // Invoice generation
        Route::post('/transactions/{transaction}/invoice', [InvoiceController::class, 'generate']);

        // Statistics
        Route::get('/statistics', [StatisticsController::class, 'index']);

}); // ← closes middleware(['auth:sanctum'])