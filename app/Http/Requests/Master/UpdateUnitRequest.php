<?php

namespace App\Http\Requests\Master;

use App\Models\Unit;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUnitRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $unit = $this->route('unit');

        return $unit instanceof Unit && ($this->user()?->can('update', $unit) ?? false);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $code = $this->input('code');

        if (is_string($code)) {
            $this->merge([
                'code' => strtoupper(trim($code)),
            ]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $unit = $this->route('unit');
        $unitId = $unit instanceof Unit ? $unit->id : null;

        return [
            'name' => ['required', 'string', 'max:60'],
            'code' => ['required', 'string', 'max:30', 'alpha_dash', Rule::unique('units', 'code')->ignore($unitId)],
            'default_conversion_factor' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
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
            'name.required' => 'Nama satuan wajib diisi.',
            'name.max' => 'Nama satuan maksimal 60 karakter.',
            'code.required' => 'Kode satuan wajib diisi.',
            'code.max' => 'Kode satuan maksimal 30 karakter.',
            'code.alpha_dash' => 'Kode satuan hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah.',
            'code.unique' => 'Kode satuan tersebut sudah digunakan.',
            'default_conversion_factor.integer' => 'Faktor konversi default harus berupa angka bulat.',
            'default_conversion_factor.min' => 'Faktor konversi default minimal 1.',
            'default_conversion_factor.max' => 'Faktor konversi default maksimal 100.000.',
            'is_active.boolean' => 'Status aktif harus berupa nilai benar atau salah.',
        ];
    }
}
