<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CaptureRequestContext
{
    public function handle(Request $request, Closure $next): Response
    {
        // Store IP and user agent in Laravel's config at runtime.
        // config() is a global store we can read from anywhere in the app.
        // We use 'request.ip' and 'request.user_agent' as our keys.
        //
        // Why not use $request->ip() directly in each controller?
        // Because the $request object is not always available
        // in places like Observers. Storing in config() makes it
        // accessible from anywhere without dependency injection.

        // ip() reads X-Forwarded-For header if set (for apps behind a proxy/CDN)
        // then falls back to the direct connection IP
        config(['request.ip'         => $request->ip()]);
        config(['request.user_agent' => $request->userAgent()]);

        return $next($request);
    }
}