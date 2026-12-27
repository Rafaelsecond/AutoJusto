import { describe, expect, it } from 'vitest';
import { parseAdTextLocally } from '../utils/adParser';

describe('parseAdTextLocally', () => {
  it('retorna resultado vazio para texto em branco', () => {
    const result = parseAdTextLocally('   ');
    expect(result.hasAnyExtractedData).toBe(false);
    expect(result.askingPriceBrl).toBeNull();
    expect(result.alerts).toHaveLength(0);
  });

  it('extrai dados completos de um anúncio estilo Webmotors/OLX', () => {
    const adText = `
      VW Polo 1.0 200 TSI Comfortline Automático 2019/2020
      68.000 km · Flex · Único dono · Todas as revisões na concessionária
      Possui manual e chave reserva. Localização: São Paulo - SP.
      Valor: R$ 71.900,00 (ou entrada de R$ 15.000 + parcelas de R$ 1.490)
    `;

    const result = parseAdTextLocally(adText);

    expect(result.hasAnyExtractedData).toBe(true);
    expect(result.brandHint).toBe('VW - VolksWagen');
    expect(result.modelHint).toBe('Polo');
    expect(result.modelYear).toBe(2020);
    expect(result.mileageKm).toBe(68000);
    expect(result.askingPriceBrl).toBe(71900);
    expect(result.uf).toBe('SP');
    expect(result.historyHints).toEqual({
      singleOwner: true,
      dealershipService: true,
      hasManualSpareKey: true,
    });
    expect(result.alerts).toHaveLength(0);
    expect(result.suggestedInspectionFlags).toHaveLength(0);
  });

  it('entende formato abreviado de WhatsApp ("74,9 mil", "52 mil km", cidade sem sigla)', () => {
    const adText =
      'Vendo Onix LTZ 20/21 turbo, 52 mil km, 1º dono, Curitiba. Pedindo 74,9 mil pra sair hoje.';

    const result = parseAdTextLocally(adText);

    expect(result.brandHint).toBe('GM - Chevrolet');
    expect(result.modelHint).toBe('Onix');
    expect(result.modelYear).toBe(2021);
    expect(result.mileageKm).toBe(52000);
    expect(result.askingPriceBrl).toBe(74900);
    expect(result.uf).toBe('PR');
    expect(result.historyHints.singleOwner).toBe(true);
  });

  it('detecta palavras críticas de leilão, sinistro, média monta e sugere flags de laudo', () => {
    const adText = `
      Jeep Compass Longitude 2021 - R$ 92.000 - KM: 49.500 - Belo Horizonte/MG
      Oportunidade abaixo da FIPE! Passagem por leilão, recuperado de seguradora (média monta).
      Venda de repasse no estado e sem garantia.
    `;

    const result = parseAdTextLocally(adText);

    expect(result.askingPriceBrl).toBe(92000);
    expect(result.mileageKm).toBe(49500);
    expect(result.uf).toBe('MG');

    const alertCodes = result.alerts.map((a) => a.code);
    expect(alertCodes).toContain('AD_AUCTION');
    expect(alertCodes).toContain('AD_SINISTRO');
    expect(alertCodes).toContain('AD_MONTA');
    expect(alertCodes).toContain('AD_REPASSE');
    expect(alertCodes).toContain('AD_BELOW_FIPE');

    expect(result.suggestedInspectionFlags).toEqual(
      expect.arrayContaining(['leilao', 'sinistro', 'estrutural']),
    );
  });

  it('detecta menção a detalhe na lataria e motor feito sugerindo as flags correspondentes', () => {
    const adText =
      'Fiat Argo 2019 110000km R$ 46.500 - RJ. Carro com detalhe na lataria e motor feito recentemente.';

    const result = parseAdTextLocally(adText);

    expect(result.askingPriceBrl).toBe(46500);
    expect(result.mileageKm).toBe(110000);
    expect(result.uf).toBe('RJ');
    expect(result.suggestedInspectionFlags).toEqual(
      expect.arrayContaining(['retoque_pintura', 'motor_cambio_obs']),
    );
  });

  it('não gera falso positivo de UF em frases como "SE interessar" ou "COM AC"', () => {
    const ad1 = parseAdTextLocally('Vendo carro completo, SE interessar chama no privado.');
    const ad2 = parseAdTextLocally('HB20 2020 COMPLETO COM AC E DIRECAO ELETRICA R$ 58.000');

    expect(ad1.uf).toBeNull();
    expect(ad2.uf).toBeNull();
  });

  it('extrai UF apenas com delimitadores explícitos e respeita teto de 1.500.000 km', () => {
    expect(parseAdTextLocally('Carro conservado, Estado: BA').uf).toBe('BA');
    expect(parseAdTextLocally('Carro conservado (SC)').uf).toBe('SC');
    expect(parseAdTextLocally('Polo 2020 1.800.000 km R$ 50.000').mileageKm).toBeNull();
  });

  it('detecta anúncio de moto Yamaha Fazer como motorcycles e extrai campos', () => {
    const result = parseAdTextLocally(
      'Yamaha Fazer FZ25 2022 24.000 km R$ 19.500 - SP. Único dono, revisões em dia.',
    );

    expect(result.detectedVehicleType).toBe('motorcycles');
    expect(result.brandHint).toBe('Yamaha');
    expect(result.modelHint).toBe('Fazer');
    expect(result.modelYear).toBe(2022);
    expect(result.mileageKm).toBe(24000);
    expect(result.askingPriceBrl).toBe(19500);
    expect(result.uf).toBe('SP');
  });

  it('detecta Honda CG moto com alertas típicos de delivery e carenagem ralada', () => {
    const result = parseAdTextLocally(
      'Honda CG 160 Titan 2021 35 mil km R$ 14.200 (MG) usada em delivery, carenagem ralada de queda.',
    );

    expect(result.detectedVehicleType).toBe('motorcycles');
    expect(result.brandHint).toBe('Honda');
    expect(result.modelHint).toBe('CG');
    const codes = result.alerts.map((a) => a.code);
    expect(codes).toContain('AD_MOTO_APP_DELIVERY');
    expect(codes).toContain('AD_MOTO_FALL');
    expect(result.suggestedInspectionFlags).toContain('retoque_pintura');
  });

  it('prioriza o veículo principal quando o anúncio de carro menciona moto na troca', () => {
    const argo = parseAdTextLocally(
      'Fiat Argo Drive 1.0 2021 48.000 km R$ 58.000 - SP. Aceito moto CG 160 na troca.',
    );
    expect(argo.detectedVehicleType).toBe('cars');
    expect(argo.brandHint).toBe('Fiat');
    expect(argo.modelHint).toBe('Argo');

    const civic = parseAdTextLocally(
      'Honda Civic EXL 2020 55.000 km R$ 112.000 - RJ. Aceito Biz na troca.',
    );
    expect(civic.detectedVehicleType).toBe('cars');
    expect(civic.brandHint).toBe('Honda');
    expect(civic.modelHint).toBe('Civic');
  });

  it('não dispara alerta de queda de moto para "queda de preço" em anúncio de carro', () => {
    const onix = parseAdTextLocally(
      'Chevrolet Onix LT 2021 40.000 km R$ 65.000 - MG. Grande queda de preço pra vender hoje.',
    );
    expect(onix.detectedVehicleType).toBe('cars');
    expect(onix.alerts.map((a) => a.code)).not.toContain('AD_MOTO_FALL');
  });
});
