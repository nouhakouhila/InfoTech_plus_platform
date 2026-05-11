<?php
namespace App\Http\Controllers;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ServiceController extends Controller
{
    // GET /api/services
    // Returns all services with optional filters
    public function index(Request $request): JsonResponse
    {
        $query = Service::query();

        // Filter by category — for the frontend tabs
        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        // Filter active/inactive
        if ($request->filled('active')) {
            $query->where('is_active', $request->boolean('active'));
        }

        // Search by name
        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        $services = $query
            ->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(fn($s) => $this->format($s));

        return response()->json(['services' => $services]);
    }

    // POST /api/services
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'        => ['required', 'string', 'max:255'],
            'category'    => ['required', 'in:tech_repair,tech_install,tech_config,printing,other'],
            'description' => ['nullable', 'string'],
            'price'       => ['required', 'numeric', 'min:0'],
            'unit'        => ['nullable', 'string', 'max:50'],
            'is_active'   => ['boolean'],
        ]);

        $service = Service::create($data);

        return response()->json([
            'message' => 'Service créé avec succès.',
            'service' => $this->format($service),
        ], 201);
    }

    // PUT /api/services/{id}
    public function update(Request $request, Service $service): JsonResponse
    {
        $data = $request->validate([
            'name'        => ['sometimes', 'string', 'max:255'],
            'category'    => ['sometimes', 'in:tech_repair,tech_install,tech_config,printing,other'],
            'description' => ['nullable', 'string'],
            'price'       => ['sometimes', 'numeric', 'min:0'],
            'unit'        => ['nullable', 'string', 'max:50'],
            'is_active'   => ['boolean'],
        ]);

        $service->update($data);

        return response()->json([
            'message' => 'Service mis à jour.',
            'service' => $this->format($service->fresh()),
        ]);
    }

    // DELETE /api/services/{id}
    public function destroy(Service $service): JsonResponse
    {
        $service->delete();

        return response()->json(['message' => 'Service supprimé.']);
    }

    // Shape service data for the frontend
    private function format(Service $service): array
    {
        return [
            'id'            => $service->id,
            'name'          => $service->name,
            'category'      => $service->category,
            'categoryLabel' => Service::categoryLabel($service->category),
            'description'   => $service->description,
            'price'         => (float) $service->price,
            'unit'          => $service->unit,
            'is_active'     => $service->is_active,
            'created_at'    => $service->created_at->format('d/m/Y'),
        ];
    }
}