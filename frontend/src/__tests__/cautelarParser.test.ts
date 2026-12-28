import { describe, expect, it } from 'vitest';
import { MAX_CAUTELAR_TEXT_LENGTH, parseCautelarText } from '../utils/cautelarParser';

describe('parseCautelarText', () => {
  it('retorna nao_feito e listas vazias para texto vazio', () => {
    const result = parseCautelarText('   ');
    expect(result.suggestedStatus).toBe('nao_feito');
    expect(result.flags).toEqual([]);
    expect(result.findings).toEqual([]);
    expect(result.hasAnyDetection).toBe(false);
  });

  it('detecta flags críticos (sinistro, estrutural, adulteração de km) e sugere reprovado', () => {
    const text = `
      Laudo cautelar reprovado.
      Veículo com histórico de sinistro de média monta e reparo estrutural em longarina dianteira esquerda.
      Identificada divergência de hodômetro (km adulterada em relação à última vistoria).
    `;

    const result = parseCautelarText(text);

    expect(result.hasAnyDetection).toBe(true);
    expect(result.suggestedStatus).toBe('reprovado');
    expect(result.flags).toEqual(
      expect.arrayContaining(['sinistro', 'estrutural', 'adulteracao_km']),
    );
  });

  it('detecta leilão, retoque de pintura, observação de motor e achados documentais', () => {
    const text = `
      Aprovado com apontamentos: passagem por leilão de financeira,
      retoque de pintura na porta traseira, motor remarcado com cadastro regularizado,
      gravame ativo, recall pendente e débitos de IPVA em aberto.
    `;

    const result = parseCautelarText(text);

    expect(result.suggestedStatus).toBe('aprovado_com_apontamentos');
    expect(result.flags).toEqual(
      expect.arrayContaining(['leilao', 'retoque_pintura', 'motor_cambio_obs']),
    );
    const codes = result.findings.map((f) => f.code);
    expect(codes).toContain('DOC_GRAVAME');
    expect(codes).toContain('DOC_RECALL');
    expect(codes).toContain('DOC_DEBTS');
  });

  it('classifica restrição judicial RENAJUD e roubo/furto como reprovado', () => {
    const renajud = parseCautelarText('Consulta DETRAN: consta bloqueio judicial RENAJUD ativo.');
    expect(renajud.suggestedStatus).toBe('reprovado');
    expect(renajud.findings.map((f) => f.code)).toContain('DOC_RENAJUD');

    const theft = parseCautelarText('SENATRAN: alerta de roubo/furto registrado na base nacional.');
    expect(theft.suggestedStatus).toBe('reprovado');
    expect(theft.findings.map((f) => f.code)).toContain('DOC_THEFT');
  });

  it('NÃO gera falsos positivos quando termos são precedidos ou seguidos de negações', () => {
    const cleanText = `
      Laudo aprovado sem apontamentos.
      Sem passagem por leilão. Não consta sinistro nem indenização integral.
      Sem apontamento estrutural ou dano em longarina.
      Sem indício de adulteração de hodômetro.
      Sem restrições judiciais ou RENAJUD. Sem gravame ativo.
      Sem recall pendente e sem débitos de IPVA ou multas.
    `;

    const result = parseCautelarText(cleanText);

    expect(result.flags).toEqual([]);
    expect(result.findings).toEqual([]);
    expect(result.suggestedStatus).toBe('aprovado');
    expect(result.hasAnyDetection).toBe(true);
  });

  it('ignora linhas tabulares com NADA CONSTA / NÃO / INEXISTENTE e captura apenas apontamento real', () => {
    const tabularText = `
      Passagem por leilão: NADA CONSTA
      Sinistro: NÃO
      Restrição judicial RENAJUD: INEXISTENTE
      Gravame: QUITADO
      Observações de lataria: repintura identificada no para-lama dianteiro esquerdo.
    `;

    const result = parseCautelarText(tabularText);

    expect(result.flags).toEqual(['retoque_pintura']);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0].code).toBe('CAUTELAR_REPAINT');
    expect(result.suggestedStatus).toBe('aprovado_com_apontamentos');
  });

  it('QA-P01: não deixa negação de campo vizinho na mesma linha anular um campo positivo', () => {
    const case1 = parseCautelarText('Sinistro: SIM, Gravame: NADA CONSTA');
    expect(case1.flags).toEqual(['sinistro']);
    expect(case1.findings.map((f) => f.code)).toEqual(['CAUTELAR_SINISTRO']);
    expect(case1.suggestedStatus).toBe('reprovado');

    const case2 = parseCautelarText('Passagem por leilão: NADA CONSTA, Sinistro: SIM');
    expect(case2.flags).toEqual(['sinistro']);
    expect(case2.findings.map((f) => f.code)).toEqual(['CAUTELAR_SINISTRO']);
    expect(case2.suggestedStatus).toBe('reprovado');

    const case3 = parseCautelarText('Passagem por leilão: SIM   Gravame: INEXISTENTE');
    expect(case3.flags).toEqual(['leilao']);
    expect(case3.findings.map((f) => f.code)).toEqual(['CAUTELAR_AUCTION']);
    expect(case3.suggestedStatus).toBe('aprovado_com_apontamentos');
  });

  it('QA-P02: não gera falso positivo estrutural quando longarina/coluna estão íntegras ou originais', () => {
    const integra = parseCautelarText(
      'Longarina dianteira íntegra, sem reparos. Coluna B original, preservada, sem soldas. Laudo aprovado.',
    );
    expect(integra.flags).toEqual([]);
    expect(integra.findings).toEqual([]);
    expect(integra.suggestedStatus).toBe('aprovado');
  });

  it('QA-P04: reconhece abreviações reais de laudo (peq. monta, méd. monta, histórico de PT)', () => {
    const pt = parseCautelarText('Veículo com histórico de PT em seguradora.');
    expect(pt.flags).toContain('sinistro');
    expect(pt.suggestedStatus).toBe('reprovado');

    const peq = parseCautelarText('Laudo apontou peq. monta na traseira.');
    expect(peq.flags).toContain('sinistro');
    expect(peq.suggestedStatus).toBe('reprovado');

    const med = parseCautelarText('Registro de méd. monta em vistoria anterior.');
    expect(med.flags).toContain('sinistro');
    expect(med.suggestedStatus).toBe('reprovado');
  });

  it('mantém estabilidade em chamadas consecutivas (CLEAN_APPROVED_REGEX) e respeita teto de 20.000 chars', () => {
    // Chamadas consecutivas não devem falhar por estado de lastIndex
    expect(parseCautelarText('Laudo aprovado sem apontamentos.').suggestedStatus).toBe('aprovado');
    expect(parseCautelarText('Laudo aprovado sem apontamentos.').suggestedStatus).toBe('aprovado');
    expect(parseCautelarText('Laudo aprovado sem apontamentos.').suggestedStatus).toBe('aprovado');

    // Termo inserido após o limite de 20.000 caracteres deve ser ignorado pelo truncamento seguro
    const oversized = `${'a '.repeat(MAX_CAUTELAR_TEXT_LENGTH / 2)} sinistro grande monta`;
    const parsedOversized = parseCautelarText(oversized);
    expect(parsedOversized.flags).toEqual([]);
    expect(parsedOversized.suggestedStatus).toBe('nao_feito');
  });

  it('QA-P01-REG: reconhece negação tabular após sigla entre parênteses (ex.: Restrição judicial (RENAJUD): Nenhuma)', () => {
    const cleanTabular = parseCautelarText(
      [
        'Passagem por leilão: NADA CONSTA',
        'Sinistro: NÃO CONSTA',
        'Gravame: INEXISTENTE',
        'Restrição judicial (RENAJUD): Nenhuma',
        'Recall: Sem pendências',
      ].join('\n'),
    );

    expect(cleanTabular.flags).toEqual([]);
    expect(cleanTabular.findings).toEqual([]);
    expect(cleanTabular.suggestedStatus).toBe('aprovado');
  });
});
