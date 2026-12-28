import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GuideView } from '../pages/GuideView';

describe('GuideView', () => {
  it('renderiza os 5 cenários em acordeão e dispara todos os atalhos diretos', async () => {
    const user = userEvent.setup();
    const handlers = {
      onStartFipe: vi.fn(),
      onStartPaste: vi.fn(),
      onStartNegotiate: vi.fn(),
      onOpenComparator: vi.fn(),
      onOpenBudgets: vi.fn(),
    };

    render(<GuideView {...handlers} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'O que você pode fazer no AutoJusto?' }),
    ).toBeInTheDocument();

    // 1º cenário já começa aberto por padrão
    await user.click(screen.getByRole('button', { name: /Começar busca na FIPE/i }));
    expect(handlers.onStartFipe).toHaveBeenCalledTimes(1);

    // 2º cenário: Colar anúncio
    await user.click(screen.getByRole('button', { name: /Analisando um anúncio da internet/i }));
    await user.click(screen.getByRole('button', { name: /Colar um anúncio/i }));
    expect(handlers.onStartPaste).toHaveBeenCalledTimes(1);

    // 3º cenário: Negociando
    await user.click(
      screen.getByRole('button', { name: /Negociando com vendedor particular ou loja/i }),
    );
    await user.click(screen.getByRole('button', { name: /Avaliar veículo para negociar/i }));
    expect(handlers.onStartNegotiate).toHaveBeenCalledTimes(1);

    // 4º cenário: Comparando finalistas
    await user.click(screen.getByRole('button', { name: /Comparando finalistas/i }));
    await user.click(screen.getByRole('button', { name: /Abrir Comparador/i }));
    expect(handlers.onOpenComparator).toHaveBeenCalledTimes(1);

    // 5º cenário: Salvando orçamentos, backups e PDF
    await user.click(screen.getByRole('button', { name: /Salvando orçamentos, backups/i }));
    await user.click(screen.getByRole('button', { name: /Ver Meus Orçamentos/i }));
    expect(handlers.onOpenBudgets).toHaveBeenCalledTimes(1);
  });
});
