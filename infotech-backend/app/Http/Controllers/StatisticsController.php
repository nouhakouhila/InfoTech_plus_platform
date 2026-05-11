<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class StatisticsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $from = $request->input('date_from', now()->startOfMonth()->format('Y-m-d'));
        $to   = $request->input('date_to',   now()->endOfMonth()->format('Y-m-d'));

        // ── Summary ────────────────────────────────────────────────
        $txSummary = DB::table('transactions')
            ->whereBetween('sold_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->selectRaw('
                SUM(total_price)                       as total_revenue,
                SUM(buy_price * quantity)              as total_cost,
                SUM(total_price - buy_price*quantity)  as total_profit,
                COUNT(*)                               as transaction_count
            ')
            ->first();

        $expSummary = DB::table('expenses')
            ->whereNull('deleted_at')
            ->whereBetween('spent_at', [$from, $to])
            ->selectRaw('SUM(amount) as total, COUNT(*) as count')
            ->first();

        $totalRevenue  = (float)($txSummary->total_revenue  ?? 0);
        $totalCost     = (float)($txSummary->total_cost     ?? 0);
        $totalProfit   = (float)($txSummary->total_profit   ?? 0);
        $totalExpenses = (float)($expSummary->total         ?? 0);
        $netProfit     = round($totalProfit - $totalExpenses, 2);

        // ── Monthly breakdown ──────────────────────────────────────
        $monthly = DB::table('transactions')
            ->whereBetween('sold_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->selectRaw("
                DATE_FORMAT(sold_at, '%Y-%m') as month_key,
                DATE_FORMAT(sold_at, '%b %Y') as month,
                SUM(total_price)                       as revenue,
                SUM(buy_price * quantity)              as cost,
                SUM(total_price - buy_price * quantity)as profit,
                COUNT(*) as transaction_count
            ")
            ->groupBy('month_key', 'month')
            ->orderBy('month_key')
            ->get();

        // Add expenses per month
        $monthlyExpenses = DB::table('expenses')
            ->whereNull('deleted_at')
            ->whereBetween('spent_at', [$from, $to])
            ->selectRaw("DATE_FORMAT(spent_at, '%Y-%m') as month_key, SUM(amount) as expenses")
            ->groupBy('month_key')
            ->pluck('expenses', 'month_key');

        $monthlyData = $monthly->map(fn($m) => [
            'month'             => $m->month,
            'revenue'           => round((float)$m->revenue, 2),
            'cost'              => round((float)$m->cost, 2),
            'profit'            => round((float)$m->profit, 2),
            'expenses'          => round((float)($monthlyExpenses[$m->month_key] ?? 0), 2),
            'transaction_count' => (int)$m->transaction_count,
        ]);

        // ── Top services ───────────────────────────────────────────
        $topServices = DB::table('transactions')
            ->where('type', 'service')
            ->whereBetween('sold_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->selectRaw('
                reference_name,
                type,
                SUM(quantity)                          as total_quantity,
                SUM(total_price)                       as total_revenue,
                SUM(total_price - buy_price * quantity)as total_profit,
                COUNT(*) as count
            ')
            ->groupBy('reference_name', 'type')
            ->orderByDesc('total_revenue')
            ->limit(5)
            ->get()
            ->map(fn($i) => [
                'reference_name' => $i->reference_name,
                'type'           => $i->type,
                'total_quantity' => (int)$i->total_quantity,
                'total_revenue'  => round((float)$i->total_revenue, 2),
                'total_profit'   => round((float)$i->total_profit, 2),
                'count'          => (int)$i->count,
            ]);

        // ── Top products ───────────────────────────────────────────
        $topProducts = DB::table('transactions')
            ->where('type', 'product')
            ->whereBetween('sold_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->selectRaw('
                reference_name,
                type,
                SUM(quantity)                          as total_quantity,
                SUM(total_price)                       as total_revenue,
                SUM(total_price - buy_price * quantity)as total_profit,
                COUNT(*) as count
            ')
            ->groupBy('reference_name', 'type')
            ->orderByDesc('total_quantity')
            ->limit(5)
            ->get()
            ->map(fn($i) => [
                'reference_name' => $i->reference_name,
                'type'           => $i->type,
                'total_quantity' => (int)$i->total_quantity,
                'total_revenue'  => round((float)$i->total_revenue, 2),
                'total_profit'   => round((float)$i->total_profit, 2),
                'count'          => (int)$i->count,
            ]);

        // ── Low stock products ─────────────────────────────────────
        $lowStock = DB::table('products')
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->whereColumn('stock_quantity', '<=', 'min_stock')
            ->select('id', 'name', 'stock_quantity', 'min_stock', 'unit')
            ->orderBy('stock_quantity')
            ->get();

        return response()->json([
            'period'       => ['from' => $from, 'to' => $to],
            'summary'      => [
                'total_revenue'     => round($totalRevenue, 2),
                'total_cost'        => round($totalCost, 2),
                'total_profit'      => round($totalProfit, 2),
                'total_expenses'    => round($totalExpenses, 2),
                'net_profit'        => $netProfit,
                'transaction_count' => (int)($txSummary->transaction_count ?? 0),
                'expense_count'     => (int)($expSummary->count ?? 0),
            ],
            'monthly'      => $monthlyData,
            'top_services' => $topServices,
            'top_products' => $topProducts,
            'low_stock'    => $lowStock,
        ]);
    }
}