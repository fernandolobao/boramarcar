# App: grade da semana na Disponibilidade — 10/12/2026

A mesma grade do site (7 dias × 8h–23h), adaptada ao toque e aos leitores de tela do celular:

- Cada célula é um botão de alternância (`accessibilityRole="togglebutton"`, estado `checked`) com o nome completo, igual ao do site: "quinta-feira, 17 de dezembro, 20h: 3 pessoas disponíveis (Ana, Bia, Caio). Você está disponível." As da regra semanal ficam `disabled` e dizem onde mudar.
- Os cabeçalhos de dia e de hora ficam escondidos do leitor (o nome de cada célula já diz o dia e a hora); o bloco da grade tem o nome "Disponibilidade de … a …".
- A cor não é a única pista: o número de pessoas aparece em cada célula, "a mesa fecha" tem a legenda, "você está disponível" é uma borda (e o estado no leitor) e a regra semanal tem o símbolo ↻.
- Alvos de toque: células de 32 px de altura e ~35 px de largura num celular de 360 px (≥ 24×24).
- Cores pelo tema: `brand`/`brandText` (a mesa fecha), `brandSoft`/`brandSoftText` (algumas pessoas: brand-100/700 no claro, como no site) e `surfaceMuted`.
- O toque muda a célula na hora; se gravar falhar, ela volta e o erro aparece como `alert`.
- Sem aparelho nesta sessão: conferido por tipos e lint; entra no ensaio do beta (TalkBack/VoiceOver).
