<?php

namespace App\Http\Requests\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class UpdateAdminUserRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $target = $this->route('user');

        return $target instanceof User && ($this->user()?->can('update', $target) ?? false);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $email = $this->input('email');

        if (is_string($email)) {
            $this->merge([
                'email' => strtolower(trim($email)),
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
        $target = $this->route('user');
        $targetId = $target instanceof User ? $target->id : null;

        $allowedRoles = $this->user()?->isSuperAdmin()
            ? [UserRole::Admin->value, UserRole::SuperAdmin->value]
            : [UserRole::Admin->value];

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')->ignore($targetId)],
            'password' => ['nullable', 'string', 'min:8', Password::defaults(), 'confirmed'],
            'role' => ['sometimes', 'string', Rule::in($allowedRoles)],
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
                if ($validator->errors()->has('role')) {
                    return;
                }

                $target = $this->route('user');
                $actor = $this->user();
                $newRole = $this->input('role');

                if (! $target instanceof User || ! is_string($newRole)) {
                    return;
                }

                if ($target->isSuperAdmin() && $newRole !== UserRole::SuperAdmin->value) {
                    if ($actor !== null && $actor->id === $target->id) {
                        $validator->errors()->add('role', 'Anda tidak dapat menurunkan role akun Anda sendiri.');

                        return;
                    }

                    $activeSuperAdmins = User::query()
                        ->where('role', UserRole::SuperAdmin->value)
                        ->where('is_active', true)
                        ->count();

                    if ($target->is_active && $activeSuperAdmins <= 1) {
                        $validator->errors()->add('role', 'Tidak dapat menurunkan role Super Admin aktif terakhir.');
                    }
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
            'name.required' => 'Nama lengkap wajib diisi.',
            'name.max' => 'Nama lengkap maksimal 255 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.max' => 'Alamat email maksimal 255 karakter.',
            'email.unique' => 'Alamat email tersebut sudah terdaftar.',
            'password.min' => 'Password minimal harus 8 karakter.',
            'password.confirmed' => 'Konfirmasi password tidak cocok.',
            'role.in' => 'Role yang dipilih tidak valid atau tidak diizinkan.',
        ];
    }
}
