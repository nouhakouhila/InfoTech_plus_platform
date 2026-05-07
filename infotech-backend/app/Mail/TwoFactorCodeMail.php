<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class TwoFactorCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    // $code is the PLAIN 6-digit code — only ever sent via email
    // never stored in DB (we store the hash)
    public function __construct(public string $code) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your Infotech+ verification code');
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.two-factor-code',
            with: ['code' => $this->code]
        );
    }
}