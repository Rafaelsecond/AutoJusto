import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeMenuOverlay } from '../components/HomeMenuOverlay';

describe('HomeMenuOverlay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('exibe os dois botões principais (Nova avaliação e Orçamentos salvos com contador)', () => {
    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={3}
        comparisonCount={0}
        onSelectDestination={vi.fn()}
        onCloseComplete={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Nova avaliação/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Orçamentos salvos/i })).toHaveTextContent('(3)');
    expect(screen.queryByRole('button', { name: /Ir direto ao Comparador/i })).not.toBeInTheDocument();
  });

  it('inicia transição de saída para cima e notifica destino e fechamento ao escolher uma opção', () => {
    const onSelectDestination = vi.fn();
    const onCloseComplete = vi.fn();

    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={2}
        comparisonCount={1}
        onSelectDestination={onSelectDestination}
        onCloseComplete={onCloseComplete}
      />,
    );

    expect(screen.getByRole('button', { name: /Ir direto ao Comparador \(1\/4\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Orçamentos salvos/i }));

    expect(onSelectDestination).toHaveBeenCalledWith('budgets');
    expect(screen.getByTestId('home-menu-overlay')).toHaveAttribute('data-phase', 'exiting');
    expect(onCloseComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
  });
});
