import { describe, expect, it, vi } from 'vitest';
import { buildPageNavConfig } from '../utils/pageNavConfig';

describe('buildPageNavConfig', () => {
  it('desabilita Avançar na entrada quando não há laudo nem comparador, e libera conforme contexto', () => {
    const onOpenMenu = vi.fn();
    const onNavigate = vi.fn();

    const emptyInput = buildPageNavConfig({
      currentView: 'input',
      hasCurrentEvaluation: false,
      comparisonsCount: 0,
      onOpenMenu,
      onNavigate,
    });
    expect(emptyInput.next?.disabled).toBe(true);
    expect(emptyInput.back?.compactLabel).toBe('Menu');

    const withComparison = buildPageNavConfig({
      currentView: 'input',
      hasCurrentEvaluation: false,
      comparisonsCount: 2,
      onOpenMenu,
      onNavigate,
    });
    withComparison.next?.onClick?.();
    expect(onNavigate).toHaveBeenCalledWith('comparator');

    const withEvaluation = buildPageNavConfig({
      currentView: 'input',
      hasCurrentEvaluation: true,
      comparisonsCount: 2,
      onOpenMenu,
      onNavigate,
    });
    withEvaluation.next?.onClick?.();
    expect(onNavigate).toHaveBeenCalledWith('result');
  });

  it('destaca Nova avaliação no Comparador e no Guia Prático', () => {
    const onOpenMenu = vi.fn();
    const onNavigate = vi.fn();

    const comparator = buildPageNavConfig({
      currentView: 'comparator',
      hasCurrentEvaluation: true,
      comparisonsCount: 1,
      onOpenMenu,
      onNavigate,
    });
    expect(comparator.next?.label).toBe('Nova avaliação');
    expect(comparator.next?.emphasis).toBe(true);
    comparator.back?.onClick?.();
    expect(onNavigate).toHaveBeenCalledWith('checklist');

    const guide = buildPageNavConfig({
      currentView: 'guide',
      hasCurrentEvaluation: false,
      comparisonsCount: 0,
      onOpenMenu,
      onNavigate,
    });
    expect(guide.next?.emphasis).toBe(true);
    guide.back?.onClick?.();
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });
});
