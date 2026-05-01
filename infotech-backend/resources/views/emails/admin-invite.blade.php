@component('mail::message')
# You have been invited to Infotech+

An admin has invited you to join **Infotech+** as an administrator.

@component('mail::button', ['url' => $inviteUrl, 'color' => 'blue'])
Accept Invitation
@endcomponent

This link expires in **24 hours** and can only be used **once**.

If you did not expect this invitation, ignore this email.

Thanks,
**Infotech+ Team**
@endcomponent