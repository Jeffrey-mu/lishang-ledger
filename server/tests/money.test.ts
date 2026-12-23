import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiError } from '../errors.js';
import { centsToAmountInput, formatCentsPlain, parseAmountToCents } from '../money.js';

describe('金额解析', () => {
  it('把元和分准确转换为整数分', () => {
    assert.equal(parseAmountToCents('888'), 88800);
    assert.equal(parseAmountToCents('888.5'), 88850);
    assert.equal(parseAmountToCents('888.05'), 88805);
    assert.equal(parseAmountToCents(' 0.01 '), 1);
    assert.equal(parseAmountToCents('9999999.99'), 999999999);
    assert.equal(parseAmountToCents(1200.25), 120025);
  });

  it('拒绝非法、零值和超限金额', () => {
    for (const value of ['', '0', '0.00', '-5', '12.345', '1,000', 'abc', '10000000', null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(
        () => parseAmountToCents(value),
        (error: unknown) => error instanceof ApiError && error.fields?.amount !== undefined,
        `should reject ${String(value)}`,
      );
    }
  });

  it('格式化分时不丢失精度', () => {
    assert.equal(formatCentsPlain(88805), '888.05');
    assert.equal(formatCentsPlain(-500), '-5.00');
    assert.equal(centsToAmountInput(88800), '888');
    assert.equal(centsToAmountInput(88850), '888.50');
    assert.equal(centsToAmountInput(1), '0.01');
  });
});
