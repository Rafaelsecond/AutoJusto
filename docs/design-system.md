# AutoJusto — Design System (Stitch Reference)

> Extraído do projeto oficial **AutoJusto** no Stitch Design (`projects/13535119262355882065`) após aprovação visual.

## Overview

AutoJusto traduz dados complexos do mercado automotivo brasileiro (Tabela FIPE, depreciação por quilometragem, histórico de manutenção e riscos de vistoria) em decisões calmas, transparentes e fundamentadas. A estética combina rigor editorial com clareza fintech: superfícies claras e respiráveis, hierarquia tipográfica precisa e uso disciplinado de cor semântica — sempre acompanhada de rótulos textuais e ícones para acessibilidade total.

## Colors

```yaml
colors:
  primary: "#29667E"
  on-primary: "#F3FAFF"
  primary-container: "#A9E2FF"
  on-primary-container: "#0D536B"
  primary-95: "#E0F4FF"
  secondary: "#526074"
  on-secondary: "#F8F8FF"
  secondary-container: "#D5E3FC"
  on-secondary-container: "#455367"
  tertiary: "#4F5E85"
  on-tertiary: "#F9F8FF"
  tertiary-container: "#B7C6F2"
  on-tertiary-container: "#303F64"
  background: "#FAFCFF"
  on-background: "#151D21"
  surface: "#FAFCFF"
  surface-bright: "#FFFFFF"
  surface-dim: "#DBE4E9"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F3F6FA"
  surface-container: "#EAF0F5"
  surface-container-high: "#E1E9F0"
  surface-container-highest: "#D7E1EA"
  on-surface: "#151D21"
  on-surface-variant: "#40484D"
  outline: "#576064"
  outline-variant: "#CFD8DF"
  inverse-surface: "#151D21"
  inverse-on-surface: "#F3F6FA"
  inverse-primary: "#95CEEA"
  success: "#006D30"
  on-success: "#FFFFFF"
  success-container: "#E6F6EC"
  on-success-container: "#00210A"
  great-deal: "#006A63"
  on-great-deal: "#FFFFFF"
  great-deal-container: "#E5F7F5"
  on-great-deal-container: "#00201D"
  warning: "#9B4500"
  on-warning: "#FFFFFF"
  warning-container: "#FFF1E8"
  on-warning-container: "#331200"
  error: "#BA1D1D"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#570003"
  suspicious: "#7E22CE"
  on-suspicious: "#FFFFFF"
  suspicious-container: "#F5EBFF"
  on-suspicious-container: "#2C0051"
```

## Typography

- **Títulos principais (`Crimson Pro`, 600):** Desktop `44px / 50px` (`display-lg`), Mobile `32px / 38px` (`display-lg-mobile`), Headline `34px / 40px` desktop e `26px / 32px` mobile.
- **Interface e corpo (`Commissioner`, 400/500/600):** `headline-md` 22px, `title-lg` 18px, `title-md` 16px, `body-lg` 16px, `body-md` 14px, `label-lg` 14px, `label-md` 12px, `label-sm` 12px.
- **Números, valores e FIPE (`Source Code Pro`, 500/600, `tabular-nums`):** `mono-lg` 20px, `mono-md` 14px.

## Layout, Elevation, Shapes & Motion

- **Grid:** Largura máxima `1200px` no desktop, fluido e sem colisões em smartphones (`360px–430px`), escala base `4px` / ritmo `8px`.
- **Elevação:** Camadas tonais e bordas finas `1px` em `outline-variant` (`#CFD8DF`), evitando sombras pesadas ou `backdrop-blur` excessivo.
- **Raios:** `sm: 6px`, `DEFAULT: 8px` (inputs/botões), `md: 12px`, `lg: 16px` (cards), `full: 9999px` (pills/chips).
- **Transições:** `120ms ease-out` para estados de botões/chips/abas; `200ms cubic-bezier(0.2, 0, 0, 1)` para entradas de painel.

## Voice & Approved User Adjustments

- **Tom de voz:** Claro, direto, confiável e levemente conversacional (menos formal).
- **Título exato da Entrada:** `"Descubra se o preço do veículo é justo em 30 segundos"`.
- **Navegação discreta:** Faixa limpa no topo das telas com `← Voltar` (esquerda) e `Avançar →` (direita), sempre em linha própria para nunca atropelar títulos, badges ou botões no smartphone ou desktop.
- **Ética e transparência:** Toda tela de resultado exibe aviso claro informando que as estimativas apoiam a negociação e não substituem vistoria mecânica profissional ou laudo cautelar certificado.
