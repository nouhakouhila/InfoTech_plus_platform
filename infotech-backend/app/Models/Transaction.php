<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Transaction extends Model
{
    // Transactions are immutable — no updated_at
    public $timestamps = false;

    protected $fillable = [
        'user_id', 'type', 'reference_id', 'reference_name',
        'quantity', 'unit_price', 'total_price', 'buy_price',
        'client_name', 'client_phone', 'client_address', 'notes',
        'invoice_number', 'invoice_requested', 'invoiced_at', 'sold_at',
        'created_at',
    ];

    protected $casts = [
        'unit_price'        => 'decimal:2',
        'total_price'       => 'decimal:2',
        'buy_price'         => 'decimal:2',
        'invoice_requested' => 'boolean',
        'invoiced_at'       => 'datetime',
        'sold_at'           => 'datetime',
        'created_at'        => 'datetime',
    ];

    // Who recorded this transaction
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // Profit on this transaction
    // Revenue - cost = profit
    // For services: buy_price is 0, so profit = total_price
    // For products: profit = total_price - (buy_price × quantity)
    public function profit(): float
    {
        return (float) $this->total_price - ((float) $this->buy_price * $this->quantity);
    }

    // Has an invoice been generated?
    public function hasInvoice(): bool
    {
        return $this->invoice_number !== null;
    }
}