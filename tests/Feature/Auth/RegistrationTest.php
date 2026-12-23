<?php

use Laravel\Fortify\Features;

test('public registration feature is disabled', function () {
    expect(Features::enabled(Features::registration()))->toBeFalse();
});

test('registration screen is not accessible', function () {
    $this->get('/register')->assertNotFound();
});

test('public users cannot register', function () {
    $response = $this->post('/register', [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertNotFound();
    $this->assertGuest();
    $this->assertDatabaseCount('users', 0);
});
