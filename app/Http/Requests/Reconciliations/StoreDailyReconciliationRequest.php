<?php

namespace App\Http\Requests\Reconciliations;

use App\Models\DailyReconciliation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreDailyReconciliationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to close a business day.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', DailyReconciliation::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'business_date' => ['required', 'date_format:Y-m-d'],
            'opening_cash' => ['required', 'integer', 'min:0'],
            'actual_closing_cash' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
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
            'business_date.required' => 'Tanggal bisnis wajib dipilih.',
            'business_date.date_format' => 'Format tanggal bisnis harus YYYY-MM-DD.',
            'opening_cash.required' => 'Kas awal laci tunai wajib diisi.',
            'opening_cash.integer' => 'Kas awal harus berupa angka bulat Rupiah.',
            'opening_cash.min' => 'Kas awal tidak boleh bernilai negatif.',
            'actual_closing_cash.required' => 'Kas fisik akhir wajib diisi.',
            'actual_closing_cash.integer' => 'Kas fisik akhir harus berupa angka bulat Rupiah.',
            'actual_closing_cash.min' => 'Kas fisik akhir tidak boleh bernilai negatif.',
            'notes.max' => 'Catatan maksimal 500 karakter.',
        ];
    }
}
