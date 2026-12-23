<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\RolePermission;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRolePermissionsRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', RolePermission::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $configurable = array_map(
            fn (Permission $permission): string => $permission->value,
            Permission::configurableForAdmin(),
        );

        return [
            'role' => ['required', 'string', Rule::in([UserRole::Admin->value])],
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', Rule::in($configurable)],
        ];
    }

    /**
     * Get the custom validation messages in Bahasa Indonesia.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'role.required' => 'Role wajib dipilih.',
            'role.in' => 'Hanya hak akses role Admin yang dapat dikonfigurasi.',
            'permissions.present' => 'Daftar hak akses wajib dikirim.',
            'permissions.array' => 'Format daftar hak akses tidak valid.',
            'permissions.*.string' => 'Setiap hak akses harus berupa teks.',
            'permissions.*.in' => 'Terdapat hak akses yang tidak valid atau tidak boleh diberikan ke Admin.',
        ];
    }
}
