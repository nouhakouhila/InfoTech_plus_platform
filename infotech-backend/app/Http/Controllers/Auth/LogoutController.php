<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use App\Services\ActivityLogger;

class LogoutController extends Controller
{
    public function logout(Request $request): JsonResponse
    {
        // Log BEFORE destroying the session — after logout auth()->id() is null
        $userId = auth()->id();
        ActivityLogger::logout($userId);
        
        Auth::guard('web')->logout();       // kill the auth session
        $request->session()->invalidate();  // destroy session data entirely
        $request->session()->regenerateToken(); // new CSRF token

        return response()->json(['message' => 'Logged out successfully.']);
    }
}