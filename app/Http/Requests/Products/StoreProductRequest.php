<?php

namespace App\Http\Requests\Products;

use App\Models\Product;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreProductRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', Product::class) ?? false;
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $sku = $this->input('sku');

        if (is_string($sku)) {
            $this->merge([
                'sku' => strtoupper(trim($sku)),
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
        return [
            'sku' => ['required', 'string', 'max:60', 'alpha_dash', Rule::unique('products', 'sku')],
            'name' => ['required', 'string', 'max:180'],
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')],
            'base_unit_id' => ['required', 'integer', Rule::exists('units', 'id')],
            'base_cost_price' => ['required', 'integer', 'min:0'],
            'min_stock' => ['sometimes', 'integer', 'min:0'],
            'initial_stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
            'price_change_reason' => ['nullable', 'string', 'max:255'],
            'units' => ['required', 'array', 'min:1'],
            'units.*.unit_id' => ['required', 'integer', 'distinct', Rule::exists('units', 'id')],
            'units.*.conversion_factor' => ['required', 'integer', 'min:1', 'max:100000'],
            'units.*.selling_price' => ['required', 'integer', 'min:0'],
            'units.*.is_default_sale' => ['sometimes', 'boolean'],
            'units.*.is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Configure cross-field validation rules for multi-unit configuration.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['base_unit_id', 'units'])) {
                    return;
                }

                $baseUnitId = $this->integer('base_unit_id');
                $units = $this->input('units');

                if (! is_array($units)) {
                    return;
                }

                $foundBase = false;

                foreach ($units as $unit) {
                    if (! is_array($unit)) {
                        continue;
                    }

                    $unitId = isset($unit['unit_id']) ? (int) $unit['unit_id'] : 0;
                    $factor = isset($unit['conversion_factor']) ? (int) $unit['conversion_factor'] : 0;

                    if ($unitId === $baseUnitId) {
                        $foundBase = true;

                        if ($factor !== 1) {
                            $validator->errors()->add('units', 'Faktor konversi untuk satuan dasar wajib bernilai 1.');
                        }
                    }
                }

                if (! $foundBase) {
                    $validator->errors()->add('units', 'Daftar satuan jual wajib menyertakan satuan dasar barang.');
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
            'sku.required' => 'SKU barang wajib diisi.',
            'sku.alpha_dash' => 'SKU hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah.',
            'sku.unique' => 'SKU barang tersebut sudah digunakan.',
            'name.required' => 'Nama barang wajib diisi.',
            'category_id.required' => 'Kategori barang wajib dipilih.',
            'category_id.exists' => 'Kategori barang tidak ditemukan.',
            'base_unit_id.required' => 'Satuan dasar wajib dipilih.',
            'base_unit_id.exists' => 'Satuan dasar tidak ditemukan.',
            'base_cost_price.required' => 'Harga beli/HPP satuan dasar wajib diisi.',
            'base_cost_price.integer' => 'Harga beli/HPP harus berupa angka bulat Rupiah.',
            'base_cost_price.min' => 'Harga beli/HPP tidak boleh negatif.',
            'min_stock.integer' => 'Batas stok minimum harus berupa angka bulat.',
            'min_stock.min' => 'Batas stok minimum tidak boleh negatif.',
            'initial_stock.integer' => 'Stok awal harus berupa angka bulat.',
            'initial_stock.min' => 'Stok awal tidak boleh negatif.',
            'units.required' => 'Minimal satu satuan jual wajib diatur.',
            'units.min' => 'Minimal satu satuan jual wajib diatur.',
            'units.*.unit_id.required' => 'Satuan wajib dipilih.',
            'units.*.unit_id.distinct' => 'Satuan yang sama tidak boleh ditambahkan lebih dari satu kali.',
            'units.*.unit_id.exists' => 'Satuan tidak ditemukan.',
            'units.*.conversion_factor.required' => 'Faktor konversi satuan wajib diisi.',
            'units.*.conversion_factor.integer' => 'Faktor konversi harus berupa angka bulat.',
            'units.*.conversion_factor.min' => 'Faktor konversi minimal 1.',
            'units.*.selling_price.required' => 'Harga jual satuan wajib diisi.',
            'units.*.selling_price.integer' => 'Harga jual harus berupa angka bulat Rupiah.',
            'units.*.selling_price.min' => 'Harga jual tidak boleh negatif.',
        ];
    }
}
