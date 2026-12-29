import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VehicleInputView } from '../pages/VehicleInputView';
import { api } from '../services/api';
import { FORM_DRAFT_STORAGE_KEY } from '../utils/storage';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      fetchFipeBrands: vi.fn(),
      fetchFipeModels: vi.fn(),
      fetchFipeYears: vi.fn(),
    },
  };
});

describe('VehicleInputView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    vi.mocked(api.fetchFipeBrands).mockImplementation(async (vehicleType = 'cars') => ({
      source: 'parallelum',
      cached: true,
      stale: false,
      items:
        vehicleType === 'motorcycles'
          ? [
              { code: '80', name: 'Honda' },
              { code: '101', name: 'Yamaha' },
            ]
          : [
              { code: '59', name: 'VW - VolksWagen' },
              { code: '21', name: 'Fiat' },
            ],
    }));
    vi.mocked(api.fetchFipeModels).mockResolvedValue({
      source: 'parallelum',
      cached: true,
      stale: false,
      items: [{ code: '8123', name: 'Polo 1.0 200 TSI Comfortline' }],
    });
    vi.mocked(api.fetchFipeYears).mockResolvedValue({
      source: 'parallelum',
      cached: true,
      stale: false,
      items: [
        { code: '2020-5', name: '2020 Flex' },
        { code: '32000-5', name: '32000 Flex' },
      ],
    });
  });

  it('exibe tela limpa sem Hero longo, abre InfoPopover sob demanda e alterna para Colar Anúncio', async () => {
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
        name: 'Descubra o preço em 30 segundos',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/sem cadastro/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Cruzamos a Tabela FIPE oficial/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Preço pedido/i)).toHaveAttribute('placeholder', '0,00');
    expect(screen.getByLabelText(/Quilometragem/i)).toHaveAttribute('placeholder', '0');

    const infoButton = screen.getByRole('button', { name: /Sobre a avaliação do AutoJusto/i });
    await user.click(infoButton);
    expect(screen.getByText(/Cruzamos a Tabela FIPE oficial/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByText(/Cruzamos a Tabela FIPE oficial/i)).not.toBeInTheDocument();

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

  it('preserva o rascunho ao desmontar/remontar e limpa tudo ao clicar em "Limpar pesquisa"', async () => {
    const user = userEvent.setup();

    const firstRender = render(
      <VehicleInputView
        isSubmitting={false}
        submitError={null}
        onSubmitEvaluation={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Marca')).not.toBeDisabled();
    });

    await user.selectOptions(screen.getByLabelText('Marca'), '59');
    await waitFor(() => {
      expect(screen.getByLabelText('Modelo e versão')).not.toBeDisabled();
    });
    await user.selectOptions(screen.getByLabelText('Modelo e versão'), '8123');
    await waitFor(() => {
      expect(screen.getByLabelText('Ano / combustível')).not.toBeDisabled();
    });
    expect(screen.getByRole('option', { name: '0 km (Novo) · Flex' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '32000 Flex' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Ano / combustível'), '2020-5');

    await user.type(screen.getByLabelText(/Preço pedido/i), '72.500,00');
    await user.type(screen.getByLabelText(/Quilometragem/i), '55000');
    await user.selectOptions(screen.getByLabelText(/Estado \(UF\)/i), 'MG');

    // Simula sair da tela de Entrada e voltar depois
    firstRender.unmount();

    render(
      <VehicleInputView
        isSubmitting={false}
        submitError={null}
        onSubmitEvaluation={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Marca')).toHaveValue('59');
      expect(screen.getByLabelText('Modelo e versão')).toHaveValue('8123');
      expect(screen.getByLabelText('Ano / combustível')).toHaveValue('2020-5');
    });

    expect(screen.getByLabelText(/Preço pedido/i)).toHaveValue('72.500,00');
    expect(screen.getByLabelText(/Quilometragem/i)).toHaveValue('55000');
    expect(screen.getByLabelText(/Estado \(UF\)/i)).toHaveValue('MG');

    // Agora limpa toda a pesquisa
    const clearButton = screen.getByRole('button', { name: /Limpar pesquisa/i });
    expect(clearButton).toBeEnabled();
    await user.click(clearButton);

    expect(screen.getByLabelText('Marca')).toHaveValue('');
    expect(screen.getByLabelText('Modelo e versão')).toHaveValue('');
    expect(screen.getByLabelText('Ano / combustível')).toHaveValue('');
    expect(screen.getByLabelText(/Preço pedido/i)).toHaveValue('');
    expect(screen.getByLabelText(/Quilometragem/i)).toHaveValue('');
    expect(screen.getByLabelText(/Estado \(UF\)/i)).toHaveValue('SP');
    expect(window.sessionStorage.getItem(FORM_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('alterna entre Carros e Motos recarregando marcas de motos sem apagar KM, UF e preço', async () => {
    const user = userEvent.setup();

    render(
      <VehicleInputView
        isSubmitting={false}
        submitError={null}
        onSubmitEvaluation={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(api.fetchFipeBrands).toHaveBeenCalledWith('cars', expect.any(AbortSignal));
    });

    await user.selectOptions(screen.getByLabelText('Marca'), '59');
    await user.type(screen.getByLabelText(/Preço pedido/i), '19.500');
    await user.type(screen.getByLabelText(/Quilometragem/i), '24000');
    await user.selectOptions(screen.getByLabelText(/Estado \(UF\)/i), 'PR');

    await user.click(screen.getByRole('button', { name: 'Motos' }));

    await waitFor(() => {
      expect(api.fetchFipeBrands).toHaveBeenCalledWith('motorcycles', expect.any(AbortSignal));
    });

    // Seleção FIPE limpa, mas dados complementares preservados
    expect(screen.getByLabelText('Marca')).toHaveValue('');
    expect(screen.getByLabelText(/Preço pedido/i)).toHaveValue('19.500');
    expect(screen.getByLabelText(/Quilometragem/i)).toHaveValue('24000');
    expect(screen.getByLabelText(/Estado \(UF\)/i)).toHaveValue('PR');
    expect(screen.getByText('1. Qual é o veículo? (Tabela FIPE)', { selector: 'legend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Avaliar moto/i })).toBeInTheDocument();
  });
});
