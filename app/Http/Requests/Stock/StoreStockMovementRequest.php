<?php

namespace App\Http\Requests\Stock;

use App\Enums\StockMovementType;
use App\Models\StockMovement;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreStockMovementRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', StockMovement::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $manualTypes = array_map(
            fn (StockMovementType $type): string => $type->value,
            StockMovementType::manualTypes(),
        );

        return [
            'product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'product_unit_id' => [
                'nullable',
                'integer',
                Rule::exists('product_units', 'id')->where('product_id', $this->integer('product_id')),
            ],
            'type' => ['required', 'string', Rule::in($manualTypes)],
            'quantity' => ['required', 'integer', 'not_in:0'],
            'base_unit_cost' => ['nullable', 'integer', 'min:0'],
            'supplier_id' => ['nullable', 'integer', Rule::exists('suppliers', 'id')],
            'notes' => ['nullable', 'string', 'max:500'],
            'occurred_at' => ['nullable', 'date'],
        ];
    }

    /**
     * Configure cross-field validation rules for quantity direction.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['type', 'quantity'])) {
                    return;
                }

                $type = $this->input('type');
                $quantity = $this->integer('quantity');

                if (in_array($type, [StockMovementType::In->value, StockMovementType::Out->value], true) && $quantity < 1) {
                    $validator->errors()->add('quantity', 'Jumlah barang masuk/keluar harus minimal 1.');
                }
            },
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
            'product_id.required' => 'Barang wajib dipilih.',
            'product_id.exists' => 'Barang tidak ditemukan.',
            'product_unit_id.exists' => 'Satuan tidak terdaftar untuk barang yang dipilih.',
            'type.required' => 'Jenis mutasi stok wajib dipilih.',
            'type.in' => 'Jenis mutasi stok tidak valid untuk input manual.',
            'quantity.required' => 'Jumlah barang wajib diisi.',
            'quantity.integer' => 'Jumlah barang harus berupa angka bulat.',
            'quantity.not_in' => 'Jumlah barang tidak boleh 0.',
            'base_unit_cost.integer' => 'HPP satuan dasar harus berupa angka bulat Rupiah.',
            'base_unit_cost.min' => 'HPP satuan dasar tidak boleh negatif.',
            'supplier_id.exists' => 'Supplier tidak ditemukan.',
            'notes.max' => 'Catatan maksimal 500 karakter.',
            'occurred_at.date' => 'Format tanggal mutasi tidak valid.',
        ];
    }
}
