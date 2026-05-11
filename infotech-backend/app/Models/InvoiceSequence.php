<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class InvoiceSequence extends Model
{
    protected $fillable = ['year', 'last_number'];

    // Generate the next invoice number — thread-safe
    // Uses a database lock to prevent two invoices
    // getting the same number if generated simultaneously
    public static function nextNumber(): string
    {
        $year = now()->year;

        // lockForUpdate() locks this row until the transaction commits
        // If another request is generating an invoice at the same time,
        // it waits for this lock to release before proceeding
        // This guarantees sequential numbers with no gaps and no duplicates
        $sequence = DB::transaction(function () use ($year) {
            $seq = self::lockForUpdate()
                       ->firstOrCreate(
                           ['year' => $year],
                           ['last_number' => 0]
                       );

            $seq->increment('last_number');
            return $seq->fresh();
        });

        // Format: INF-2026-0001
        // str_pad ensures always 4 digits: 1 → "0001", 42 → "0042"
        return 'INF-' . $year . '-' . str_pad($sequence->last_number, 4, '0', STR_PAD_LEFT);
    }
}