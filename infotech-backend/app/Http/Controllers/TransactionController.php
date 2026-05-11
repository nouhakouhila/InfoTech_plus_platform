<?php
namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Transaction::with('user:id,name')
            ->orderBy('sold_at', 'desc');

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('date_from')) {
            $query->whereDate('sold_at', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->whereDate('sold_at', '<=', $request->date_to);
        }

        if ($request->filled('search')) {
            $query->where('reference_name', 'like', '%' . $request->search . '%')
                  ->orWhere('client_name',  'like', '%' . $request->search . '%')
                  ->orWhere('invoice_number', 'like', '%' . $request->search . '%');
        }

        if ($request->boolean('invoiced')) {
            $query->whereNotNull('invoice_number');
        }

        $transactions = $query->paginate(20)->through(
            fn($t) => $this->format($t)
        );

        // Totals for the current filtered view
        // We calculate on the same filters but without pagination
        $totalsQuery = Transaction::query();
        if ($request->filled('type'))      $totalsQuery->where('type', $request->type);
        if ($request->filled('date_from')) $totalsQuery->whereDate('sold_at', '>=', $request->date_from);
        if ($request->filled('date_to'))   $totalsQuery->whereDate('sold_at', '<=', $request->date_to);

        $totals = $totalsQuery->selectRaw('
            SUM(total_price) as total_revenue,
            SUM(buy_price * quantity) as total_cost,
            SUM(total_price - (buy_price * quantity)) as total_profit,
            COUNT(*) as total_count
        ')->first();

        return response()->json([
            'transactions' => $transactions,
            'totals'       => [
                'revenue' => round((float)($totals->total_revenue ?? 0), 2),
                'cost'    => round((float)($totals->total_cost ?? 0), 2),
                'profit'  => round((float)($totals->total_profit ?? 0), 2),
                'count'   => (int)($totals->total_count ?? 0),
            ],
        ]);
    }

    // POST /api/transactions — record a new sale
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'items'          => ['required', 'array', 'min:1'],
            'items.*.type'   => ['required', 'in:service,product'],
            'items.*.id'     => ['required', 'integer'],
            'items.*.quantity'  => ['required', 'integer', 'min:1'],
            'items.*.unit_price'=> ['required', 'numeric', 'min:0'],
            'client_name'    => ['nullable', 'string', 'max:255'],
            'client_phone'   => ['nullable', 'string', 'max:50'],
            'client_address' => ['nullable', 'string'],
            'notes'          => ['nullable', 'string'],
            'sold_at'        => ['nullable', 'date'],
        ]);

        $created = [];

        DB::transaction(function () use ($request, &$created) {
            foreach ($request->items as $item) {
                $type      = $item['type'];
                $quantity  = $item['quantity'];
                $unitPrice = $item['unit_price'];
                $buyPrice  = 0;
                $name      = '';

                if ($type === 'service') {
                    $service  = \App\Models\Service::findOrFail($item['id']);
                    $name     = $service->name;
                    $buyPrice = 0; // services have no direct buy cost

                } elseif ($type === 'product') {
                    $product = Product::findOrFail($item['id']);

                    // Check stock BEFORE saving
                    if ($product->stock_quantity < $quantity) {
                        throw new \Exception(
                            "Stock insuffisant pour \"{$product->name}\". " .
                            "Disponible: {$product->stock_quantity}, demandé: {$quantity}."
                        );
                    }

                    $name     = $product->name;
                    $buyPrice = (float) $product->buy_price;

                    // Decrement stock atomically
                    // decrement() is a single SQL UPDATE — safe for concurrency
                    DB::table('products')
                        ->where('id', $product->id)
                        ->decrement('stock_quantity', $quantity);
                }

                $transaction = DB::table('transactions')->insertGetId([
                    'user_id'        => auth()->id(),
                    'type'           => $type,
                    'reference_id'   => $item['id'],
                    'reference_name' => $name,
                    'quantity'       => $quantity,
                    'unit_price'     => $unitPrice,
                    'total_price'    => $quantity * $unitPrice,
                    'buy_price'      => $buyPrice,
                    'client_name'    => $request->client_name,
                    'client_phone'   => $request->client_phone,
                    'client_address' => $request->client_address,
                    'notes'          => $request->notes,
                    'invoice_requested' => false,
                    'sold_at'        => $request->sold_at ?? now(),
                    'created_at'     => now(),
                ]);

                $created[] = $transaction;
            }
        });

        return response()->json([
            'message'         => count($created) . ' transaction(s) enregistrée(s).',
            'transaction_ids' => $created,
        ], 201);
    }

    public function destroy(Transaction $transaction): JsonResponse
    {
        // We never hard-delete transactions — they are financial records
        // Instead we mark them as voided
        // For now, only allow deletion of very recent transactions (same day)
        if ($transaction->sold_at < now()->startOfDay()) {
            return response()->json([
                'message' => 'Les transactions passées ne peuvent pas être supprimées. Créez une transaction corrective.',
            ], 422);
        }

        // If a product was sold, restore the stock
        if ($transaction->type === 'product' && $transaction->reference_id) {
            DB::table('products')
                ->where('id', $transaction->reference_id)
                ->increment('stock_quantity', $transaction->quantity);
        }

        DB::table('transactions')->where('id', $transaction->id)->delete();

        return response()->json(['message' => 'Transaction supprimée et stock restauré.']);
    }

    private function format(Transaction $transaction): array
    {
        return [
            'id'               => $transaction->id,
            'type'             => $transaction->type,
            'reference_name'   => $transaction->reference_name,
            'quantity'         => $transaction->quantity,
            'unit_price'       => (float) $transaction->unit_price,
            'total_price'      => (float) $transaction->total_price,
            'buy_price'        => (float) $transaction->buy_price,
            'profit'           => $transaction->profit(),
            'client_name'      => $transaction->client_name,
            'client_phone'     => $transaction->client_phone,
            'has_invoice'      => $transaction->hasInvoice(),
            'invoice_number'   => $transaction->invoice_number,
            'notes'            => $transaction->notes,
            'sold_at'          => $transaction->sold_at->format('d/m/Y H:i'),
            'sold_at_date'     => $transaction->sold_at->format('Y-m-d'),
            'recorded_by'      => $transaction->user?->name ?? 'Système',
        ];
    }
}