<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name', 'category', 'description',
        'buy_price', 'sell_price',
        'stock_quantity', 'min_stock',
        'unit', 'is_active',
    ];

    protected $casts = [
        'buy_price'      => 'decimal:2',
        'sell_price'     => 'decimal:2',
        'stock_quantity' => 'integer',
        'min_stock'      => 'integer',
        'is_active'      => 'boolean',
    ];

    // Is this product running low on stock?
    public function isLowStock(): bool
    {
        return $this->stock_quantity <= $this->min_stock;
    }

    // Is this product completely out of stock?
    public function isOutOfStock(): bool
    {
        return $this->stock_quantity <= 0;
    }

    // Profit margin per unit
    public function profitPerUnit(): float
    {
        return (float) $this->sell_price - (float) $this->buy_price;
    }

    public static function categoryLabel(string $category): string
    {
        return match($category) {
            'cables'      => 'Câbles',
            'ink'         => 'Encre / Toner',
            'paper'       => 'Papier',
            'storage'     => 'Stockage',
            'accessories' => 'Accessoires',
            'components'  => 'Composants',
            'other'       => 'Autre',
            default       => $category,
        };
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeLowStock($query)
    {
        return $query->whereColumn('stock_quantity', '<=', 'min_stock');
    }
}