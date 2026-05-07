<?php
namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use App\Models\User;

class DisableTwoFactor extends Command
{
    protected $signature   = 'admin:disable-2fa {email}';
    protected $description = 'Emergency: disable 2FA for a locked out admin';

    public function handle(): void
    {
        $email = $this->argument('email');
        $user  = User::where('email', $email)->first();

        if (!$user) {
            $this->error("No user found: {$email}");
            return;
        }

        $this->info("Found: {$user->name} ({$user->email})");
        $this->warn("This disables 2FA completely on this account.");

        if (!$this->confirm('Confirm?')) {
            $this->info('Cancelled.');
            return;
        }

        DB::table('users')->where('id', $user->id)->update([
            'two_factor_enabled'    => false,
            'two_factor_method'     => null,
            'two_factor_code'       => null,
            'two_factor_expires_at' => null,
            'two_factor_attempts'   => 0,
            'totp_secret'           => null,
            'totp_confirmed'        => false,
            'totp_backup_codes'     => null,
        ]);

        // Always log emergency actions — even CLI ones
        DB::table('activity_logs')->insert([
            'user_id'    => $user->id,
            'event'      => 'emergency_2fa_disabled',
            'properties' => json_encode(['method' => 'artisan_command']),
            'ip_address' => 'server-cli',
            'user_agent' => 'artisan',
            'created_at' => now(),
        ]);

        $this->info("✓ 2FA disabled for {$user->name}");
        $this->info("✓ They can now log in with password only");
        $this->warn("! Ask them to re-enable 2FA after logging in");
    }
}