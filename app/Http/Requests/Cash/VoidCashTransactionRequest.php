<?php

namespace App\Http\Requests\Cash;

use App\Models\CashTransaction;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class VoidCashTransactionRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $cashTransaction = $this->route('cashTransaction');

        return $cashTransaction instanceof CashTransaction
            && ($this->user()?->can('void', $cashTransaction) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'void_reason' => ['required', 'string', 'min:3', 'max:500'],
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
            'void_reason.required' => 'Alasan pembatalan (void) wajib diisi.',
            'void_reason.string' => 'Alasan pembatalan harus berupa teks.',
            'void_reason.min' => 'Alasan pembatalan minimal 3 karakter.',
            'void_reason.max' => 'Alasan pembatalan maksimal 500 karakter.',
        ];
    }
}
