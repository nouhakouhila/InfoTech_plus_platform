<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeadersMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        // Let the request go through first, get the response
        $response = $next($request);

        // ── Header 1 ──────────────────────────────────────────────────────────
        // X-Frame-Options: DENY
        // Prevents your site from being loaded inside an <iframe> on another site.
        // Attack this stops: "Clickjacking" — attacker puts your app in an invisible
        // iframe on top of a fake button. User thinks they click "Win a prize!" 
        // but actually clicks "Delete all data" on your invisible app.
        $response->headers->set('X-Frame-Options', 'DENY');

        // ── Header 2 ──────────────────────────────────────────────────────────
        // X-Content-Type-Options: nosniff
        // Stops the browser from guessing the file type. If you serve a .txt file
        // but it contains JavaScript, some browsers would run it as JS anyway.
        // "nosniff" = "trust the Content-Type I send, don't try to be clever."
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        // ── Header 3 ──────────────────────────────────────────────────────────
        // Referrer-Policy: strict-origin-when-cross-origin
        // Controls what URL is sent in the "Referer" header when a user clicks a link.
        // Without this: if user clicks a link from your /dashboard?token=abc to Google,
        // Google's server receives "Referer: yourdomain.com/dashboard?token=abc".
        // The token just leaked to a third party. This header prevents that.
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');

        // ── Header 4 ──────────────────────────────────────────────────────────
        // Permissions-Policy
        // Tells the browser which hardware features your app is allowed to use.
        // Since Infotech+ is a dashboard — it needs NONE of these.
        // If an attacker injects a script, this prevents it from silently
        // turning on the camera, microphone, or tracking GPS.
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        // ── Header 5 ──────────────────────────────────────────────────────────
        // Strict-Transport-Security (HSTS)
        // Once a user visits your site over HTTPS, this header tells their browser:
        // "For the next 1 year (31536000 seconds), REFUSE to load this site over HTTP.
        // Even if the user types http://, force HTTPS automatically."
        // includeSubDomains = applies to api.yourdomain.com, admin.yourdomain.com too.
        // ⚠ Only add this when you have HTTPS working. On localhost, skip it.
        //if (app()->environment('production')) {
          //  $response->headers->set(
             //   'Strict-Transport-Security',
             //   'max-age=31536000; includeSubDomains'
           // );
        //}

        // ── Header 6 ──────────────────────────────────────────────────────────
        // Content-Security-Policy (CSP) — the most powerful one
        // This is a whitelist of exactly where your app can load resources FROM.
        // If an attacker injects a <script src="evil.com/steal.js">, the browser
        // checks your CSP: "is evil.com in the allowed list?" → NO → blocks it.
        //
        // Breaking it down:
        // default-src 'self'       → by default, only load from your own domain
        // script-src 'self'        → JavaScript only from your domain
        // style-src 'self' 'unsafe-inline' → CSS from your domain + inline styles
        //                            (Tailwind needs this for now)
        // img-src 'self' data:     → images from your domain or base64 data URIs
        // font-src 'self'          → fonts only from your domain
        // connect-src 'self'       → fetch()/XHR only to your own backend
        // frame-ancestors 'none'   → same as X-Frame-Options but for modern browsers
        $response->headers->set('Content-Security-Policy',
            "default-src 'self'; " .
            "script-src 'self'; " .
            "style-src 'self' 'unsafe-inline'; " .
            "img-src 'self' data:; " .
            "font-src 'self'; " .
            "connect-src 'self'; " .
            "frame-ancestors 'none';"
        );

        return $response;
    }
}