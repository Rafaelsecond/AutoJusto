import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SavedBudgetsView } from '../pages/SavedBudgetsView';

describe('SavedBudgetsView — Backup estilo WhatsApp + InfoPopover', () => {
  it('exibe botões "Fazer backup" e "Restaurar backup" sem jargão JSON fora do popover e revela detalhes ao clicar em !', async () => {
    const user = userEvent.setup();

    render(
      <SavedBudgetsView
        budgets={[]}
        comparedIds={new Set()}
        comparatorLimitReached={false}
        onOpenBudget={vi.fn()}
        onAddToComparator={vi.fn()}
        onExportBudgetPdf={vi.fn()}
        onUpdateNickname={vi.fn()}
        onDeleteBudget={vi.fn()}
        onImportBudgets={vi.fn(() => ({
          addedCount: 0,
          skippedDuplicates: 0,
          truncatedByLimit: 0,
        }))}
        onNewEvaluation={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Fazer backup' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restaurar backup' })).toBeInTheDocument();

    // Nenhum jargão técnico JSON visível fora do popover
    expect(screen.queryByText(/json/i)).not.toBeInTheDocument();

    // Clicar no ícone de exclamação (!) abre a explicação completa
    const infoBtn = screen.getByRole('button', {
      name: /Como funciona o backup de orçamentos/i,
    });
    await user.click(infoBtn);

    expect(
      screen.getByText(/O backup salva seus orçamentos em um arquivo leve/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/\.json/i)).toBeInTheDocument();

    // Fecha ao pressionar Escape
    await user.keyboard('{Escape}');
    expect(
      screen.queryByText(/O backup salva seus orçamentos em um arquivo leve/i),
    ).not.toBeInTheDocument();
  });
});
