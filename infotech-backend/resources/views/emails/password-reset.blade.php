{{-- resources/views/emails/password-reset.blade.php --}}
@component('mail::message')
# Reset your password

Someone requested a password reset for your **Infotech+** account.

@component('mail::button', ['url' => $resetUrl, 'color' => 'blue'])
Reset Password
@endcomponent

This link expires in **60 minutes**. If you did not request this, ignore this email — your account is safe.

Thanks, **Infotech+ Team**
@endcomponent