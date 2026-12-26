import type { SavedComparisonItem } from '../types/api';

/**
 * Seleciona automaticamente a melhor oportunidade entre 2 a 4 carros comparados.
 * Nunca premia veículos classificados como "suspeito_muito_abaixo" (retorna null se todos forem suspeitos).
 */
export function findBestOpportunityId(items: SavedComparisonItem[]): string | null {
  if (items.length < 2) return null;

  const eligible = items.filter(
    (item) => item.evaluation.opportunity?.verdict !== 'suspeito_muito_abaixo',
  );

  if (eligible.length === 0) return null;

  const scored = eligible.map((item) => {
    const opp = item.evaluation.opportunity;
    const hasCriticalAlert = item.evaluation.risk_alerts.some(
      (alert) => alert.severity === 'critical',
    );

    // Score menor = melhor negócio
    let score = opp ? opp.delta_vs_ideal_percent : 0;
    if (hasCriticalAlert) score += 40;
    if (!opp) score += 15;

    return { id: item.id, score };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0]?.id ?? null;
}

export function findLowestInitialCostsId(items: SavedComparisonItem[]): string | null {
  if (items.length < 2) return null;
  const sorted = [...items].sort(
    (a, b) =>
      a.evaluation.initial_costs.total_estimated_brl -
      b.evaluation.initial_costs.total_estimated_brl,
  );
  return sorted[0]?.id ?? null;
}
