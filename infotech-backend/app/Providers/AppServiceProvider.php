<?php

namespace App\Providers;

use App\Models\User;
use App\Policies\UserPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
         // Register the policy — Laravel now knows:
        // "when someone tries to do something to a User model,
        //  check UserPolicy to see if they are allowed"
        Gate::policy(User::class, UserPolicy::class);
    }
}
