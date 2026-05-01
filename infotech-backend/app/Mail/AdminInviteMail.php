<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AdminInviteMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public string $inviteUrl) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'You have been invited to Infotech+');
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.admin-invite',
            with: ['inviteUrl' => $this->inviteUrl]
        );
    }
}