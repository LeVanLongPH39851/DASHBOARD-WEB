import test from 'node:test'
import assert from 'node:assert/strict'
import { formatNumber, formatKMB } from '../src/utils/formatNumber.js'

test('formatNumber trả về dấu gạch ngang khi giá trị rỗng hoặc NaN', () => {
  assert.equal(formatNumber(null), '-')
  assert.equal(formatNumber(undefined), '-')
  assert.equal(formatNumber(Number.NaN), '-')
})

test('formatNumber định dạng số nguyên và phần trăm đúng chuẩn Spec', () => {
  assert.equal(formatNumber(1234567), '1,234,567')
  assert.equal(formatNumber(12.345, { isPercent: true }), '12.35%')
})

test('formatKMB rút gọn hàng nghìn, triệu, tỷ chính xác', () => {
  assert.equal(formatKMB(950), '950')
  assert.equal(formatKMB(1500), '1.5k')
  assert.equal(formatKMB(2000000), '2M')
  assert.equal(formatKMB(3400000000), '3.4B')
})
