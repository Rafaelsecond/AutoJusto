import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import type { AlertSeverity, RiskAlert } from '../types/api';

interface RiskAlertsBannerProps {
  alerts: RiskAlert[];
  heading?: string;
}

const SEVERITY_STYLES: Record<
  AlertSeverity,
  {
    container: string;
    iconColor: string;
    badgeBg: string;
    badgeLabel: string;
    Icon: typeof AlertOctagon;
  }
> = {
  critical: {
    container: 'border-error/35 bg-error-container text-error-on-container',
    iconColor: 'text-error',
    badgeBg: 'bg-error text-error-on',
    badgeLabel: 'Atenção máxima',
    Icon: AlertOctagon,
  },
  warning: {
    container: 'border-warning/35 bg-warning-container text-warning-on-container',
    iconColor: 'text-warning',
    badgeBg: 'bg-warning text-warning-on',
    badgeLabel: 'Vale conferir antes',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-primary/25 bg-primary-95/70 text-primary-on-container',
    iconColor: 'text-primary',
    badgeBg: 'bg-primary text-primary-on',
    badgeLabel: 'Dica prática',
    Icon: Info,
  },
};

export function RiskAlertsBanner({
  alerts,
  heading = 'Vale conferir antes de fechar',
}: RiskAlertsBannerProps) {
  if (alerts.length === 0) return null;

  const sortedAlerts = [...alerts].sort((a, b) => {
    const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  return (
    <section aria-label={heading} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
          {heading}
        </h2>
        <span className="font-numeric text-xs font-medium text-surface-on-variant">
          {alerts.length} {alerts.length === 1 ? 'ponto' : 'pontos'}
        </span>
      </div>

      <div className="space-y-2.5">
        {sortedAlerts.map((alert) => {
          const style = SEVERITY_STYLES[alert.severity];
          const IconComponent = style.Icon;

          return (
            <div
              key={`${alert.code}-${alert.title}`}
              role="alert"
              className={`rounded-md border p-4 ${style.container}`}
            >
              <div className="flex items-start gap-3">
                <IconComponent
                  className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.badgeBg}`}
                    >
                      {style.badgeLabel}
                    </span>
                    <h3 className="text-sm font-semibold leading-snug">{alert.title}</h3>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed opacity-90">{alert.message}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
