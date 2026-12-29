import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsModal } from '../components/SettingsModal';
import {
  countModifiedSettings,
  DEFAULT_APP_SETTINGS,
  type AppSettingKey,
  type AppSettings,
} from '../utils/settings';

function SettingsModalHarness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });

  return (
    <SettingsModal
      isOpen
      settings={settings}
      modifiedCount={countModifiedSettings(settings)}
      onUpdateSetting={<K extends AppSettingKey>(key: K, value: AppSettings[K]) =>
        setSettings((prev) => ({ ...prev, [key]: value }))
      }
      onResetSetting={<K extends AppSettingKey>(key: K) =>
        setSettings((prev) => ({ ...prev, [key]: DEFAULT_APP_SETTINGS[key] }))
      }
      onResetAll={() => setSettings({ ...DEFAULT_APP_SETTINGS })}
      onClose={onClose}
    />
  );
}

describe('SettingsModal', () => {
  it('permite alterar opções, exibe ↺ apenas em múltipla escolha e restaura individual ou globalmente', () => {
    render(<SettingsModalHarness />);

    const resetAllBtn = screen.getByRole('button', { name: /Restaurar padrões/i });
    expect(resetAllBtn).toBeDisabled();
    // Estado padrão começa neutro ("") sem favorecer nenhuma UF
    expect(screen.getByLabelText('Estado padrão (UF)')).toHaveValue('');
    // Opções liga/desliga não exibem botão ↺ redundante
    expect(
      screen.queryByRole('button', { name: /Restaurar modo daltonismo/i }),
    ).not.toBeInTheDocument();

    // Altera Aparência para Escuro, ativa Modo daltonismo e escolhe RJ como UF padrão
    fireEvent.click(screen.getByRole('radio', { name: 'Escuro' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Ativar modo daltonismo' }));
    fireEvent.change(screen.getByLabelText('Estado padrão (UF)'), { target: { value: 'RJ' } });

    expect(resetAllBtn).toBeEnabled();
    expect(resetAllBtn).toHaveTextContent('Restaurar padrões (3)');

    // Restaura apenas o Estado padrão pelo botão discreto ↺
    const resetUfBtn = screen.getByRole('button', { name: 'Limpar estado padrão' });
    expect(resetUfBtn).toBeEnabled();
    fireEvent.click(resetUfBtn);

    expect(screen.getByLabelText('Estado padrão (UF)')).toHaveValue('');
    expect(resetUfBtn).toBeDisabled();
    // Demais ajustes continuam preservados
    expect(screen.getByRole('radio', { name: 'Escuro' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'Ativar modo daltonismo' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(resetAllBtn).toHaveTextContent('Restaurar padrões (2)');

    // Restaura todas as opções de uma vez
    fireEvent.click(resetAllBtn);
    expect(screen.getByRole('radio', { name: 'Claro' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'Ativar modo daltonismo' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByLabelText('Estado padrão (UF)')).toHaveValue('');
    expect(resetAllBtn).toBeDisabled();
  });

  it('fecha ao pressionar Escape', () => {
    const onClose = vi.fn();
    render(<SettingsModalHarness onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
