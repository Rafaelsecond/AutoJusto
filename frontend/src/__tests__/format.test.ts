import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatMileage,
  formatPercent,
  formatSignedCurrency,
  parseBrlInput,
} from '../utils/format';

describe('format utils', () => {
  it('formata moeda BRL corretamente sem e com centavos', () => {
    expect(formatCurrency(74900)).toBe('R$ 74.900');
    expect(formatCurrency(76450.5, true)).toBe('R$ 76.450,50');
    expect(formatCurrency(Number.NaN)).toBe('R$ 0');
  });

  it('formata valores monetários com sinal explícito', () => {
    expect(formatSignedCurrency(1200)).toBe('+R$ 1.200');
    expect(formatSignedCurrency(-2300)).toBe('-R$ 2.300');
    expect(formatSignedCurrency(0)).toBe('R$ 0');
  });

  it('formata quilometragem em padrão brasileiro', () => {
    expect(formatMileage(68000)).toBe('68.000 km');
    expect(formatMileage(0)).toBe('0 km');
    expect(formatMileage(-10)).toBe('0 km');
  });

  it('formata percentuais com vírgula decimal e sinal', () => {
    expect(formatPercent(-2.7)).toBe('-2,7%');
    expect(formatPercent(5.5)).toBe('+5,5%');
    expect(formatPercent(4.0, false)).toBe('4,0%');
    expect(formatPercent(0)).toBe('0,0%');
  });

  it('converte entradas monetárias brasileiras sem multiplicar centavos por 100', () => {
    expect(parseBrlInput('71.900,00')).toBe(71900);
    expect(parseBrlInput('71900,50')).toBe(71900.5);
    expect(parseBrlInput('71.900')).toBe(71900);
    expect(parseBrlInput('R$ 74.900,00')).toBe(74900);
    expect(parseBrlInput('125.000,75')).toBe(125000.75);
    expect(parseBrlInput('')).toBeNull();
    expect(parseBrlInput('abc')).toBeNull();
  });
});
