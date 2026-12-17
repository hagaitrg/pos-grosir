<?php

test('application timezone uses Asia/Jakarta', function () {
    expect(config('app.timezone'))->toBe('Asia/Jakarta')
        ->and(now()->timezoneName)->toBe('Asia/Jakarta');
});
