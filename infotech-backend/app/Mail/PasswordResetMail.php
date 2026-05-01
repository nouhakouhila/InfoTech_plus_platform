<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PasswordResetMail extends Mailable
{
    use Queueable, SerializesModels;

    // $resetUrl is the full URL we pass in from the controller
    // e.g. http://localhost:5173/reset-password?token=abc&email=x
    public function __construct(public string $resetUrl) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Reset your Infotech+ password');
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.password-reset',
            // Pass resetUrl to the blade view automatically
            with: ['resetUrl' => $this->resetUrl]
        );
    }
}