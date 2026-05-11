<?php
namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::query();

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        if ($request->filled('active')) {
            $query->where('is_active', $request->boolean('active'));
        }

        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        // Filter for low stock only — for the dashboard warning
        if ($request->boolean('low_stock')) {
            $query->whereColumn('stock_quantity', '<=', 'min_stock');
        }

        $products = $query
            ->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(fn($p) => $this->format($p));

        return response()->json(['products' => $products]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'           => ['required', 'string', 'max:255'],
            'category'       => ['required', 'in:cables,ink,paper,storage,accessories,components,other'],
            'description'    => ['nullable', 'string'],
            'buy_price'      => ['required', 'numeric', 'min:0'],
            'sell_price'     => ['required', 'numeric', 'min:0'],
            'stock_quantity' => ['required', 'integer', 'min:0'],
            'min_stock'      => ['required', 'integer', 'min:0'],
            'unit'           => ['nullable', 'string', 'max:50'],
            'is_active'      => ['boolean'],
        ]);

        $product = Product::create($data);

        return response()->json([
            'message' => 'Produit créé avec succès.',
            'product' => $this->format($product),
        ], 201);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name'           => ['sometimes', 'string', 'max:255'],
            'category'       => ['sometimes', 'in:cables,ink,paper,storage,accessories,components,other'],
            'description'    => ['nullable', 'string'],
            'buy_price'      => ['sometimes', 'numeric', 'min:0'],
            'sell_price'     => ['sometimes', 'numeric', 'min:0'],
            'stock_quantity' => ['sometimes', 'integer', 'min:0'],
            'min_stock'      => ['sometimes', 'integer', 'min:0'],
            'unit'           => ['nullable', 'string', 'max:50'],
            'is_active'      => ['boolean'],
        ]);

        $product->update($data);

        return response()->json([
            'message' => 'Produit mis à jour.',
            'product' => $this->format($product->fresh()),
        ]);
    }

    // Quick stock adjustment — for when new stock arrives
    // POST /api/products/{id}/stock
    public function adjustStock(Request $request, Product $product): JsonResponse
    {
        $request->validate([
            // Positive = adding stock (received delivery)
            // Negative = removing stock (damaged, lost)
            'adjustment' => ['required', 'integer'],
            'notes'      => ['nullable', 'string'],
        ]);

        $newQuantity = $product->stock_quantity + $request->adjustment;

        if ($newQuantity < 0) {
            return response()->json([
                'message' => 'Stock insuffisant. Ajustement impossible.',
            ], 422);
        }

        DB::table('products')
            ->where('id', $product->id)
            ->update(['stock_quantity' => $newQuantity]);

        return response()->json([
            'message'       => 'Stock mis à jour.',
            'stock_quantity'=> $newQuantity,
        ]);
    }

    public function destroy(Product $product): JsonResponse
    {
        $product->delete();
        return response()->json(['message' => 'Produit supprimé.']);
    }

    private function format(Product $product): array
    {
        return [
            'id'             => $product->id,
            'name'           => $product->name,
            'category'       => $product->category,
            'categoryLabel'  => Product::categoryLabel($product->category),
            'description'    => $product->description,
            'buy_price'      => (float) $product->buy_price,
            'sell_price'     => (float) $product->sell_price,
            'profit_per_unit'=> $product->profitPerUnit(),
            'stock_quantity' => $product->stock_quantity,
            'min_stock'      => $product->min_stock,
            'unit'           => $product->unit,
            'is_active'      => $product->is_active,
            'is_low_stock'   => $product->isLowStock(),
            'is_out_of_stock'=> $product->isOutOfStock(),
            'created_at'     => $product->created_at->format('d/m/Y'),
        ];
    }
}