<?php
namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $today         = now()->format('Y-m-d');
        $monthStart    = now()->startOfMonth()->format('Y-m-d');
        $monthEnd      = now()->endOfMonth()->format('Y-m-d');

        // ── Today's numbers ────────────────────────────────────────
        // Everything sold today — revenue, profit, how many sales
        $todayStats = DB::table('transactions')
            ->whereDate('sold_at', $today)
            ->selectRaw('
                COALESCE(SUM(total_price), 0)                        as revenue,
                COALESCE(SUM(total_price - buy_price * quantity), 0) as profit,
                COUNT(*)                                              as count
            ')
            ->first();

        // ── This month's numbers ───────────────────────────────────
        // Running total for the current month
        $monthStats = DB::table('transactions')
            ->whereBetween('sold_at', [
                $monthStart . ' 00:00:00',
                $monthEnd   . ' 23:59:59',
            ])
            ->selectRaw('
                COALESCE(SUM(total_price), 0)                        as revenue,
                COALESCE(SUM(total_price - buy_price * quantity), 0) as profit,
                COUNT(*)                                              as count
            ')
            ->first();

        // This month's expenses — to calculate net profit
        $monthExpenses = DB::table('expenses')
            ->whereNull('deleted_at')
            ->whereBetween('spent_at', [$monthStart, $monthEnd])
            ->sum('amount');

        // Net profit = gross profit - expenses
        $netProfit = (float)$monthStats->profit - (float)$monthExpenses;

        // ── Recent transactions ────────────────────────────────────
        // Last 5 sales — shown in the dashboard feed
        // We use a subquery to join with users for the "recorded by" name
        $recentTransactions = DB::table('transactions')
            ->leftJoin('users', 'transactions.user_id', '=', 'users.id')
            ->select([
                'transactions.id',
                'transactions.type',
                'transactions.reference_name',
                'transactions.quantity',
                'transactions.unit_price',
                'transactions.total_price',
                'transactions.client_name',
                'transactions.sold_at',
                'users.name as recorded_by',
            ])
            ->orderByDesc('transactions.sold_at')
            ->limit(5)
            ->get()
            ->map(fn($t) => [
                'id'             => $t->id,
                'type'           => $t->type,
                'reference_name' => $t->reference_name,
                'quantity'       => $t->quantity,
                'total_price'    => round((float)$t->total_price, 2),
                'client_name'    => $t->client_name,
                // Carbon formats the date nicely
                'sold_at'        => \Carbon\Carbon::parse($t->sold_at)
                                        ->format('d/m/Y H:i'),
                'recorded_by'    => $t->recorded_by ?? 'Système',
            ]);

        // ── Low stock products ─────────────────────────────────────
        // Products where current stock <= minimum threshold
        // These need restocking soon
        $lowStock = DB::table('products')
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->whereColumn('stock_quantity', '<=', 'min_stock')
            ->select('id', 'name', 'stock_quantity', 'min_stock', 'unit')
            ->orderBy('stock_quantity')    // most urgent first (lowest stock first)
            ->limit(5)
            ->get();

        // ── Catalog counts ─────────────────────────────────────────
        // How many active services and products you have
        $serviceCount = DB::table('services')
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->count();

        $productCount = DB::table('products')
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->count();

        // ── Quick comparison: today vs yesterday ───────────────────
        // Helps you see if today is going better or worse
        $yesterday = now()->subDay()->format('Y-m-d');

        $yesterdayRevenue = DB::table('transactions')
            ->whereDate('sold_at', $yesterday)
            ->sum('total_price');

        // Calculate percentage change
        // e.g. yesterday = 100 DT, today = 120 DT → +20%
        $revenueChange = $yesterdayRevenue > 0
            ? round(
                (((float)$todayStats->revenue - (float)$yesterdayRevenue)
                 / (float)$yesterdayRevenue) * 100,
                1
              )
            : null;   // null means no comparison available (yesterday had no sales)

        return response()->json([
            'today' => [
                'revenue'        => round((float)$todayStats->revenue, 2),
                'profit'         => round((float)$todayStats->profit,  2),
                'count'          => (int)$todayStats->count,
                'revenue_change' => $revenueChange,  // % vs yesterday
            ],
            'month' => [
                'revenue'        => round((float)$monthStats->revenue,   2),
                'profit'         => round((float)$monthStats->profit,    2),
                'expenses'       => round((float)$monthExpenses,         2),
                'net_profit'     => round($netProfit,                    2),
                'count'          => (int)$monthStats->count,
            ],
            'catalog' => [
                'services' => $serviceCount,
                'products' => $productCount,
            ],
            'recent_transactions' => $recentTransactions,
            'low_stock'           => $lowStock,
        ]);
    }
}