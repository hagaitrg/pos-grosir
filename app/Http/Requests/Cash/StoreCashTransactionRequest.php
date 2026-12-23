<?php

namespace App\Http\Requests\Cash;

use App\Enums\CashFlowType;
use App\Enums\PaymentMethod;
use App\Models\CashTransaction;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCashTransactionRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', CashTransaction::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $flowTypes = array_map(
            fn (CashFlowType $type): string => $type->value,
            CashFlowType::cases(),
        );

        $paymentMethods = array_map(
            fn (PaymentMethod $method): string => $method->value,
            PaymentMethod::cases(),
        );

        return [
            'type' => ['required', 'string', Rule::in($flowTypes)],
            'cash_category_id' => ['required', 'integer', Rule::exists('cash_categories', 'id')],
            'payment_method' => ['required', 'string', Rule::in($paymentMethods)],
            'amount' => ['required', 'integer', 'min:1'],
            'description' => ['required', 'string', 'min:3', 'max:500'],
            'transacted_at' => ['nullable', 'date'],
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
            'type.required' => 'Jenis arus kas wajib dipilih.',
            'type.in' => 'Jenis arus kas tidak valid.',
            'cash_category_id.required' => 'Kategori kas wajib dipilih.',
            'cash_category_id.integer' => 'Kategori kas tidak valid.',
            'cash_category_id.exists' => 'Kategori kas tidak ditemukan.',
            'payment_method.required' => 'Metode pembayaran wajib dipilih.',
            'payment_method.in' => 'Metode pembayaran hanya mendukung Tunai atau Transfer Bank.',
            'amount.required' => 'Nominal transaksi kas wajib diisi.',
            'amount.integer' => 'Nominal transaksi kas harus berupa angka bulat Rupiah.',
            'amount.min' => 'Nominal transaksi kas minimal Rp 1.',
            'description.required' => 'Keterangan transaksi kas wajib diisi.',
            'description.string' => 'Keterangan harus berupa teks.',
            'description.min' => 'Keterangan minimal 3 karakter.',
            'description.max' => 'Keterangan maksimal 500 karakter.',
            'transacted_at.date' => 'Format tanggal transaksi tidak valid.',
        ];
    }
}
