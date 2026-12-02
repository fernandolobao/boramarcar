# Telão ao vivo (vida e marcadores)

- Na mesa em destaque, a vida em número grande (contraste do tema escuro), com o nome por extenso para leitor de tela ("Vida: 17"); veneno e maior dano de comandante com ícone e rótulo `sr-only`; quem saiu fica esmaecido **e** com o texto "Concedeu"/"Saiu" (cor não é a única pista).
- No caminho do torneio, a vida ao lado do nome ("Vida:" para leitor de tela); quem saiu, riscado.
- Os números mudam com a atualização da página (5 s), sem `aria-live`: o telão é visual e não deve narrar cada ponto de vida.
- Modo mesa: o envio ao telão é silencioso (sem mudança na interface nem no foco).
