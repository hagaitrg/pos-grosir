<?php

namespace App\Http\Requests\Sales;

use App\Enums\PaymentMethod;
use App\Models\Sale;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSaleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', Sale::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $paymentMethods = array_map(
            fn (PaymentMethod $method): string => $method->value,
            PaymentMethod::cases(),
        );

        return [
            'customer_name' => ['nullable', 'string', 'max:150'],
            'payment_method' => ['required', 'string', Rule::in($paymentMethods)],
            'discount' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
            'sold_at' => ['nullable', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'items.*.product_unit_id' => ['required', 'integer', Rule::exists('product_units', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
        ];
    }

    /**
     * Get custom validation messages in Bahasa Indonesia.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'customer_name.max' => 'Nama pelanggan maksimal 150 karakter.',
            'payment_method.required' => 'Metode pembayaran wajib dipilih.',
            'payment_method.in' => 'Metode pembayaran hanya mendukung Tunai atau Transfer Bank.',
            'discount.integer' => 'Diskon harus berupa angka bulat Rupiah.',
            'discount.min' => 'Diskon tidak boleh bernilai negatif.',
            'notes.max' => 'Catatan maksimal 500 karakter.',
            'sold_at.date' => 'Format tanggal transaksi tidak valid.',
            'items.required' => 'Daftar barang penjualan wajib diisi.',
            'items.array' => 'Format daftar barang tidak valid.',
            'items.min' => 'Minimal pilih 1 barang untuk mencatat penjualan.',
            'items.*.product_id.required' => 'Barang pada setiap baris wajib dipilih.',
            'items.*.product_id.integer' => 'Barang tidak valid.',
            'items.*.product_id.exists' => 'Barang yang dipilih tidak ditemukan.',
            'items.*.product_unit_id.required' => 'Satuan pada setiap baris wajib dipilih.',
            'items.*.product_unit_id.integer' => 'Satuan tidak valid.',
            'items.*.product_unit_id.exists' => 'Satuan yang dipilih tidak ditemukan.',
            'items.*.quantity.required' => 'Jumlah barang wajib diisi.',
            'items.*.quantity.integer' => 'Jumlah barang harus berupa angka bulat.',
            'items.*.quantity.min' => 'Jumlah barang minimal 1.',
        ];
    }
}
