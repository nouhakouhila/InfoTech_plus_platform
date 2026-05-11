<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Expense extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'user_id', 'category', 'description',
        'amount', 'reference', 'notes', 'spent_at',
    ];

    protected $casts = [
        'amount'   => 'decimal:2',
        'spent_at' => 'date',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function categoryLabel(string $category): string
    {
        return match($category) {
            'utilities'   => 'Charges (eau, électricité, internet)',
            'rent'        => 'Loyer',
            'supplies'    => 'Fournitures',
            'equipment'   => 'Équipement',
            'salary'      => 'Salaire',
            'transport'   => 'Transport',
            'maintenance' => 'Maintenance',
            'other'       => 'Autre',
            default       => $category,
        };
    }
}