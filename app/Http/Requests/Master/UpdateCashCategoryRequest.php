<?php

namespace App\Http\Requests\Master;

use App\Enums\CashFlowType;
use App\Models\CashCategory;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateCashCategoryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $cashCategory = $this->route('cash_category');

        return $cashCategory instanceof CashCategory && ($this->user()?->can('update', $cashCategory) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $cashCategory = $this->route('cash_category');
        $cashCategoryId = $cashCategory instanceof CashCategory ? $cashCategory->id : null;

        return [
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('cash_categories', 'name')
                    ->where('type', $this->input('type'))
                    ->ignore($cashCategoryId),
            ],
            'type' => ['required', Rule::enum(CashFlowType::class)],
            'affects_profit' => ['required', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Configure the validator instance.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('type')) {
                    return;
                }

                $cashCategory = $this->route('cash_category');
                $newType = $this->input('type');

                if (! $cashCategory instanceof CashCategory || ! is_string($newType)) {
                    return;
                }

                if ($cashCategory->is_system && $cashCategory->type->value !== $newType) {
                    $validator->errors()->add('type', 'Jenis kategori kas sistem tidak dapat diubah.');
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
            'name.required' => 'Nama kategori kas wajib diisi.',
            'name.max' => 'Nama kategori kas maksimal 120 karakter.',
            'name.unique' => 'Kategori kas dengan nama dan jenis tersebut sudah ada.',
            'type.required' => 'Jenis arus kas wajib dipilih.',
            'type.enum' => 'Jenis arus kas tidak valid.',
            'affects_profit.required' => 'Pengaruh terhadap laba wajib ditentukan.',
            'affects_profit.boolean' => 'Pengaruh terhadap laba harus berupa nilai benar atau salah.',
            'is_active.boolean' => 'Status aktif harus berupa nilai benar atau salah.',
        ];
    }
}
