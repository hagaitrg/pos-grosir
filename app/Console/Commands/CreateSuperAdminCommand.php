<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class CreateSuperAdminCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pos:create-super-admin
        {--name= : Nama lengkap Super Admin}
        {--email= : Alamat email Super Admin}
        {--password= : Password Super Admin}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Membuat akun Super Admin POS Grosir';

    /**
     * Execute the console command.
     */
    public function handle(PermissionService $permissionService): int
    {
        $name = $this->option('name') ?: $this->ask('Nama lengkap Super Admin');
        $email = $this->option('email') ?: $this->ask('Alamat email Super Admin');
        $password = $this->option('password') ?: $this->secret('Password Super Admin (minimal 8 karakter)');

        $validator = Validator::make(
            [
                'name' => $name,
                'email' => $email,
                'password' => $password,
            ],
            [
                'name' => ['required', 'string', 'max:255'],
                'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
                'password' => ['required', 'string', 'min:8'],
            ],
            [
                'name.required' => 'Nama lengkap wajib diisi.',
                'name.max' => 'Nama lengkap maksimal 255 karakter.',
                'email.required' => 'Alamat email wajib diisi.',
                'email.email' => 'Format alamat email tidak valid.',
                'email.unique' => 'Alamat email tersebut sudah terdaftar.',
                'password.required' => 'Password wajib diisi.',
                'password.min' => 'Password minimal harus 8 karakter.',
            ],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        /** @var array{name: string, email: string, password: string} $validated */
        $validated = $validator->validated();

        $user = DB::transaction(function () use ($validated, $permissionService): User {
            $permissionService->seedDefaults();

            $user = new User([
                'name' => $validated['name'],
                'email' => strtolower($validated['email']),
                'password' => $validated['password'],
                'role' => UserRole::SuperAdmin,
                'is_active' => true,
            ]);
            $user->forceFill([
                'email_verified_at' => now(),
            ]);
            $user->save();

            return $user;
        });

        $this->info("Akun Super Admin [{$user->email}] berhasil dibuat dan siap digunakan.");

        return self::SUCCESS;
    }
}
