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
    expect(screen.getByRole('button', { name: /Como usar o AutoJusto/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ir direto ao Comparador/i })).not.toBeInTheDocument();
  });

  it('permite escolher o 3º botão "Como usar o AutoJusto" navegando para guide com transição suave', () => {
    const onSelectDestination = vi.fn();
    const onCloseComplete = vi.fn();

    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={0}
        comparisonCount={0}
        onSelectDestination={onSelectDestination}
        onCloseComplete={onCloseComplete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Como usar o AutoJusto/i }));

    expect(onSelectDestination).toHaveBeenCalledWith('guide');
    expect(screen.getByTestId('home-menu-overlay')).toHaveAttribute('data-phase', 'exiting');
    expect(onCloseComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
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

  it('ao arrastar para cima sem avaliação na sessão, abre a tela de entrada limpa (input)', () => {
    const onSelectDestination = vi.fn();
    const onCloseComplete = vi.fn();

    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={0}
        comparisonCount={0}
        swipeDestination="input"
        onSelectDestination={onSelectDestination}
        onCloseComplete={onCloseComplete}
      />,
    );

    const overlay = screen.getByTestId('home-menu-overlay');
    expect(screen.getByRole('button', { name: /Arraste para cima para começar/i })).toBeInTheDocument();

    fireEvent.touchStart(overlay, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(overlay, { touches: [{ clientY: 380 }] });
    fireEvent.touchEnd(overlay);

    expect(onSelectDestination).toHaveBeenCalledWith('input');
    expect(overlay).toHaveAttribute('data-phase', 'exiting');

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
  });

  it('ao arrastar para cima com avaliação ativa na sessão, retorna para o laudo atual (result)', () => {
    const onSelectDestination = vi.fn();
    const onCloseComplete = vi.fn();

    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={1}
        comparisonCount={0}
        swipeDestination="result"
        onSelectDestination={onSelectDestination}
        onCloseComplete={onCloseComplete}
      />,
    );

    const overlay = screen.getByTestId('home-menu-overlay');
    expect(
      screen.getByRole('button', { name: /Arraste para cima para voltar ao laudo/i }),
    ).toBeInTheDocument();

    fireEvent.touchStart(overlay, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(overlay, { touches: [{ clientY: 390 }] });
    fireEvent.touchEnd(overlay);

    expect(onSelectDestination).toHaveBeenCalledWith('result');
    expect(overlay).toHaveAttribute('data-phase', 'exiting');

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
  });

  it('retorna à posição original sem fechar quando o arraste para cima é curto e lento', () => {
    const onSelectDestination = vi.fn();

    render(
      <HomeMenuOverlay
        isOpen
        savedBudgetsCount={0}
        comparisonCount={0}
        swipeDestination="input"
        onSelectDestination={onSelectDestination}
        onCloseComplete={vi.fn()}
      />,
    );

    const overlay = screen.getByTestId('home-menu-overlay');
    fireEvent.touchStart(overlay, { touches: [{ clientY: 500 }] });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.touchMove(overlay, { touches: [{ clientY: 470 }] });
    fireEvent.touchEnd(overlay);

    expect(onSelectDestination).not.toHaveBeenCalled();
    expect(overlay).toHaveAttribute('data-phase', 'open');
  });
});
