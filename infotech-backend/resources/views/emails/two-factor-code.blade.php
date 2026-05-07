{{-- resources/views/emails/two-factor-code.blade.php --}}
@component('mail::message')
# Your verification code

Use the code below to complete your sign in to **Infotech+**.

<div style="text-align:center;margin:24px 0">
  <span style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#006ACC">
    {{ $code }}
  </span>
</div>

This code expires in **10 minutes** and can only be used **once**.

If you did not attempt to sign in, your password may be compromised.
Change it immediately.

Thanks,
**Infotech+ Security System**
@endcomponent