import assert from 'node:assert/strict';

export function assertPartial(actual: unknown, expected: unknown, path = 'value'): void {
  if (expected === null || typeof expected !== 'object') {
    assert.deepEqual(actual, expected, path);
    return;
  }
  assert.ok(actual !== null && typeof actual === 'object', path + ' must be an object');
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), path + ' must be an array');
    assert.equal(actual.length, expected.length, path + '.length');
    expected.forEach((item, index) => assertPartial(actual[index], item, path + '[' + index + ']'));
    return;
  }
  for (const [key, value] of Object.entries(expected)) {
    assert.ok(Object.prototype.hasOwnProperty.call(actual, key), path + '.' + key + ' is missing');
    assertPartial((actual as Record<string, unknown>)[key], value, path + '.' + key);
  }
}

export function assertCloseTo(actual: unknown, expected: number, digits = 2): void {
  assert.equal(typeof actual, 'number');
  assert.ok(typeof actual === 'number' && Math.abs(actual - expected) < Math.pow(10, -digits) / 2,
    String(actual) + ' is not close to ' + expected + ' at precision ' + digits);
}
