{{-- resources/views/invoices/facture.blade.php --}}
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #1a1a1a; padding: 40px; }

    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; }
    .shop-name { font-size: 24px; font-weight: bold; color: #006ACC; }
    .shop-info { font-size: 11px; color: #555; margin-top: 4px; line-height: 1.6; }

    .invoice-meta { text-align: right; }
    .invoice-title { font-size: 20px; font-weight: bold; color: #1a1a1a; }
    .invoice-number { font-size: 13px; color: #006ACC; font-weight: bold; margin-top: 4px; }
    .invoice-date { font-size: 11px; color: #555; margin-top: 2px; }

    .divider { border: none; border-top: 2px solid #006ACC; margin: 20px 0; }

    .client-section { margin-bottom: 30px; }
    .client-label { font-size: 10px; text-transform: uppercase; color: #888; letter-spacing: 0.5px; margin-bottom: 6px; }
    .client-name { font-size: 14px; font-weight: bold; }
    .client-detail { font-size: 11px; color: #555; margin-top: 2px; }

    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    thead tr { background-color: #006ACC; color: white; }
    thead th { padding: 10px 12px; text-align: left; font-size: 11px; font-weight: bold; }
    thead th:last-child, thead th:nth-child(2), thead th:nth-child(3) { text-align: right; }
    tbody tr { border-bottom: 1px solid #eee; }
    tbody tr:nth-child(even) { background-color: #f8fbff; }
    tbody td { padding: 10px 12px; font-size: 12px; }
    tbody td:last-child, tbody td:nth-child(2), tbody td:nth-child(3) { text-align: right; }

    .totals { display: flex; justify-content: flex-end; margin-top: 10px; }
    .totals-box { width: 220px; }
    .total-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 12px; }
    .total-row.grand { border-top: 2px solid #006ACC; margin-top: 6px; padding-top: 8px; font-weight: bold; font-size: 14px; color: #006ACC; }

    .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; font-size: 10px; color: #888; line-height: 1.8; }
    .paid-stamp { display: inline-block; border: 3px solid #22c55e; color: #22c55e; font-size: 18px; font-weight: bold; padding: 6px 20px; border-radius: 4px; transform: rotate(-5deg); margin-top: 20px; letter-spacing: 2px; }
  </style>
</head>
<body>

  {{-- Header --}}
  <div class="header">
    <div>
      <div class="shop-name">{{ $shopName }}</div>
      <div class="shop-info">
        {{ $shopAddress }}<br>
        Tél: {{ $shopPhone }}<br>
        Email: {{ $shopEmail }}
      </div>
    </div>
    <div class="invoice-meta">
      <div class="invoice-title">FACTURE</div>
      <div class="invoice-number">N° {{ $invoiceNumber }}</div>
      <div class="invoice-date">Date: {{ $invoiceDate }}</div>
    </div>
  </div>

  <hr class="divider">

  {{-- Client info --}}
  @if($clientName || $clientPhone || $clientAddress)
  <div class="client-section">
    <div class="client-label">Facturer à</div>
    @if($clientName)
      <div class="client-name">{{ $clientName }}</div>
    @endif
    @if($clientPhone)
      <div class="client-detail">Tél: {{ $clientPhone }}</div>
    @endif
    @if($clientAddress)
      <div class="client-detail">{{ $clientAddress }}</div>
    @endif
  </div>
  @endif

  {{-- Items table --}}
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Qté</th>
        <th>Prix unitaire</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>{{ $transaction->reference_name }}</td>
        <td>{{ $transaction->quantity }}</td>
        <td>{{ number_format($transaction->unit_price, 2) }} DT</td>
        <td>{{ number_format($transaction->total_price, 2) }} DT</td>
      </tr>
    </tbody>
  </table>

  {{-- Totals --}}
  <div class="totals">
    <div class="totals-box">
      <div class="total-row">
        <span>Sous-total</span>
        <span>{{ number_format($transaction->total_price, 2) }} DT</span>
      </div>
      <div class="total-row">
        <span>TVA (0%)</span>
        <span>0.00 DT</span>
      </div>
      <div class="total-row grand">
        <span>TOTAL</span>
        <span>{{ number_format($transaction->total_price, 2) }} DT</span>
      </div>
    </div>
  </div>

  {{-- Paid stamp --}}
  <div style="text-align: center; margin-top: 30px;">
    <div class="paid-stamp">PAYÉ</div>
  </div>

  {{-- Footer --}}
  <div class="footer">
    Merci pour votre confiance !<br>
    {{ $shopName }} · {{ $shopAddress }} · {{ $shopPhone }}
  </div>

</body>
</html>