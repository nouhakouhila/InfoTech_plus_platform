<?php
namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

abstract class Controller
{
    // This trait adds the authorize() method to every controller
    // that extends this base class — including TeamController.
    // authorize('remove', $user) → calls UserPolicy::remove() automatically
    use AuthorizesRequests;
}