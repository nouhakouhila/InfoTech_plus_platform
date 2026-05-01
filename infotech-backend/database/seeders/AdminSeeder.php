<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name'     => 'Admin',
            'email'    => 'admin@infotech.local',
            'password' => Hash::make('Ch@ngeMe!2024#'),  // change immediately
            'role'     => 'admin',
            'email_verified_at' => now(),
        ]);
    }
}
