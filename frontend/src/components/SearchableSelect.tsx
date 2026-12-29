import { useMemo, useState, type ReactNode } from 'react';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import type { FipeItem } from '../types/api';

interface SearchableSelectProps {
  id: string;
  label: string;
  labelAction?: ReactNode;
  placeholder: string;
  searchPlaceholder?: string;
  items: FipeItem[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showFilterThreshold?: number;
}

/**
 * Combina um filtro rápido opcional com um <select> nativo acessível,
 * garantindo experiência confortável no celular (touch >= 44px) e em listas longas da FIPE.
 */
export function SearchableSelect({
  id,
  label,
  labelAction,
  placeholder,
  searchPlaceholder = 'Filtrar opções...',
  items,
  value,
  onChange,
  disabled = false,
  loading = false,
  error = null,
  onRetry,
  showFilterThreshold = 8,
}: SearchableSelectProps) {
  const [filterText, setFilterText] = useState('');

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    if (!query) return items;

    const matches = items.filter((item) => item.name.toLowerCase().includes(query));
    // Mantém sempre o item já selecionado visível para não perder o valor escolhido
    if (value && !matches.some((item) => item.code === value)) {
      const selected = items.find((item) => item.code === value);
      if (selected) return [selected, ...matches];
    }
    return matches;
  }, [items, filterText, value]);

  const showFilterInput = !disabled && !loading && items.length > showFilterThreshold;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-[28px] items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-on-background">
          {label}
        </label>
        <div className="flex shrink-0 items-center gap-1.5">
          {loading && (
            <span className="inline-flex items-center gap-1 text-xs text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Carregando...
            </span>
          )}
          {labelAction}
        </div>
      </div>

      {showFilterInput && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filterText}
            onChange={(event) => setFilterText(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`Filtrar ${label.toLowerCase()}`}
            className="min-h-[40px] w-full rounded border border-outline-variant bg-surface-low py-2 pl-9 pr-3 text-sm text-on-background placeholder:text-outline focus:border-primary focus:bg-surface-bright focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      )}

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || loading}
        className="min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest px-3 py-2.5 text-sm text-on-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-low disabled:text-outline"
      >
        <option value="">
          {loading ? 'Buscando na Tabela FIPE...' : placeholder}
        </option>
        {filteredItems.map((item) => (
          <option key={item.code} value={item.code}>
            {item.name}
          </option>
        ))}
      </select>

      {showFilterInput && filterText.trim() && filteredItems.length === 0 && (
        <p className="text-xs text-surface-on-variant">
          Nenhuma opção encontrada para &ldquo;{filterText.trim()}&rdquo;.
        </p>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-error/30 bg-error-container px-3 py-2 text-xs text-error-on-container">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[32px] items-center gap-1 rounded bg-surface-bright px-2.5 py-1 font-semibold text-error hover:bg-surface-low"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Tentar de novo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
