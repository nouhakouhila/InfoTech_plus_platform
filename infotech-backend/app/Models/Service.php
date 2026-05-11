<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Service extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name', 'category', 'description',
        'price', 'unit', 'is_active',
    ];

    protected $casts = [
        'price'     => 'decimal:2',
        'is_active' => 'boolean',
    ];

    // Category labels in French for display
    public static function categoryLabel(string $category): string
    {
        return match($category) {
            'tech_repair'  => 'Réparation',
            'tech_install' => 'Installation',
            'tech_config'  => 'Configuration',
            'printing'     => 'Impression',
            'other'        => 'Autre',
            default        => $category,
        };
    }

    // Scope — only active services
    // Usage: Service::active()->get()
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}