import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VehicleInputView } from '../pages/VehicleInputView';
import { api } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      getFipeBrands: vi.fn(),
      getFipeModels: vi.fn(),
      getFipeYears: vi.fn(),
    },
  };
});

describe('VehicleInputView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getFipeBrands).mockResolvedValue({
      source: 'parallelum',
      cached: true,
      stale: false,
      items: [
        { code: '59', name: 'VW - VolksWagen' },
        { code: '21', name: 'Fiat' },
      ],
    });
    vi.mocked(api.getFipeModels).mockResolvedValue({
      source: 'parallelum',
      cached: true,
      stale: false,
      items: [{ code: '8123', name: 'Polo 1.0 200 TSI Comfortline' }],
    });
    vi.mocked(api.getFipeYears).mockResolvedValue({
      source: 'parallelum',
      cached: true,
      stale: false,
      items: [{ code: '2020-5', name: '2020 Flex' }],
    });
  });

  it('exibe o título exato aprovado e permite alternar para a aba Colar Anúncio', async () => {
    const user = userEvent.setup();

    render(
      <VehicleInputView
        isSubmitting={false}
        submitError={null}
        onSubmitEvaluation={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Descubra se o preço do veículo é justo em 30 segundos',
      }),
    ).toBeInTheDocument();

    const pasteTab = screen.getByRole('tab', { name: /Colar Anúncio/i });
    await user.click(pasteTab);

    expect(screen.getByText('Processado localmente no seu navegador')).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Cole o texto do anúncio/i);
    await user.type(
      textarea,
      'VW Polo 2020 68.000 km R$ 71.900 São Paulo - SP. Passagem por leilão e repasse.',
    );

    await user.click(screen.getByRole('button', { name: /Extrair dados do anúncio/i }));

    expect(screen.getByText(/Menção a leilão no anúncio/i)).toBeInTheDocument();
    expect(screen.getByText(/Venda de repasse ou sem garantia/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText(/Preço pedido/i)).toHaveValue('71900');
      expect(screen.getByLabelText(/Quilometragem/i)).toHaveValue('68000');
    });
  });
});
