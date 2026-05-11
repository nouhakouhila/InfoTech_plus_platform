<?php
namespace App\Http\Controllers;

use App\Models\Expense;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ExpenseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Expense::with('user:id,name')
            ->orderBy('spent_at', 'desc');

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        if ($request->filled('date_from')) {
            $query->where('spent_at', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->where('spent_at', '<=', $request->date_to);
        }

        if ($request->filled('search')) {
            $query->where('description', 'like', '%' . $request->search . '%');
        }

        $expenses = $query->paginate(20)->through(fn($e) => $this->format($e));

        // Total for current filters
        $totalQuery = clone $query->getQuery();
        $total = \DB::table('expenses')
            ->when($request->filled('category'), fn($q) => $q->where('category', $request->category))
            ->when($request->filled('date_from'), fn($q) => $q->where('spent_at', '>=', $request->date_from))
            ->when($request->filled('date_to'),   fn($q) => $q->where('spent_at', '<=', $request->date_to))
            ->whereNull('deleted_at')
            ->sum('amount');

        return response()->json([
            'expenses' => $expenses,
            'total'    => round((float) $total, 2),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category'    => ['required', 'in:utilities,rent,supplies,equipment,salary,transport,maintenance,other'],
            'description' => ['required', 'string', 'max:255'],
            'amount'      => ['required', 'numeric', 'min:0.01'],
            'reference'   => ['nullable', 'string', 'max:100'],
            'notes'       => ['nullable', 'string'],
            'spent_at'    => ['required', 'date'],
        ]);

        $data['user_id'] = auth()->id();

        $expense = Expense::create($data);

        return response()->json([
            'message' => 'Dépense enregistrée.',
            'expense' => $this->format($expense),
        ], 201);
    }

    public function update(Request $request, Expense $expense): JsonResponse
    {
        $data = $request->validate([
            'category'    => ['sometimes', 'in:utilities,rent,supplies,equipment,salary,transport,maintenance,other'],
            'description' => ['sometimes', 'string', 'max:255'],
            'amount'      => ['sometimes', 'numeric', 'min:0.01'],
            'reference'   => ['nullable', 'string'],
            'notes'       => ['nullable', 'string'],
            'spent_at'    => ['sometimes', 'date'],
        ]);

        $expense->update($data);

        return response()->json([
            'message' => 'Dépense mise à jour.',
            'expense' => $this->format($expense->fresh()),
        ]);
    }

    public function destroy(Expense $expense): JsonResponse
    {
        $expense->delete();
        return response()->json(['message' => 'Dépense supprimée.']);
    }

    private function format(Expense $expense): array
    {
        return [
            'id'            => $expense->id,
            'category'      => $expense->category,
            'categoryLabel' => Expense::categoryLabel($expense->category),
            'description'   => $expense->description,
            'amount'        => (float) $expense->amount,
            'reference'     => $expense->reference,
            'notes'         => $expense->notes,
            'spent_at'      => $expense->spent_at->format('d/m/Y'),
            'spent_at_raw'  => $expense->spent_at->format('Y-m-d'),
            'recorded_by'   => $expense->user?->name ?? 'Système',
        ];
    }
}