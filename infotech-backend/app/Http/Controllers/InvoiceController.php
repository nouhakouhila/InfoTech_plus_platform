<?php
namespace App\Http\Controllers;

use App\Models\Transaction;
use App\Models\InvoiceSequence;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InvoiceController extends Controller
{
    public function generate(Request $request, Transaction $transaction)
    {
        $request->validate([
            'client_name'    => ['nullable', 'string', 'max:255'],
            'client_phone'   => ['nullable', 'string', 'max:50'],
            'client_address' => ['nullable', 'string'],
        ]);

        // Generate invoice number if not already done
        // If re-printing, keep the existing number
        if (!$transaction->invoice_number) {
            $invoiceNumber = InvoiceSequence::nextNumber();

            DB::table('transactions')
                ->where('id', $transaction->id)
                ->update([
                    'invoice_number'   => $invoiceNumber,
                    'invoice_requested'=> true,
                    'invoiced_at'      => now(),
                    'client_name'      => $request->client_name    ?? $transaction->client_name,
                    'client_phone'     => $request->client_phone   ?? $transaction->client_phone,
                    'client_address'   => $request->client_address ?? $transaction->client_address,
                ]);

            $transaction = $transaction->fresh();
        }

        // Render the French invoice PDF
        $pdf = Pdf::loadView('invoices.facture', [
            'transaction'   => $transaction,
            'invoiceNumber' => $transaction->invoice_number,
            'invoiceDate'   => $transaction->invoiced_at
                                    ? $transaction->invoiced_at->format('d/m/Y')
                                    : now()->format('d/m/Y'),
            'clientName'    => $request->client_name    ?? $transaction->client_name,
            'clientPhone'   => $request->client_phone   ?? $transaction->client_phone,
            'clientAddress' => $request->client_address ?? $transaction->client_address,
            // Your shop info — move to .env or config in production
            'shopName'      => env('SHOP_NAME',    'Infotech+'),
            'shopAddress'   => env('SHOP_ADDRESS', 'Votre adresse'),
            'shopPhone'     => env('SHOP_PHONE',   'Votre téléphone'),
            'shopEmail'     => env('SHOP_EMAIL',   'contact@infotech.local'),
        ])->setPaper('a4', 'portrait');

        // Return as downloadable PDF
        return $pdf->download("facture-{$transaction->invoice_number}.pdf");
    }
}