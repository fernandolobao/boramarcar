# Telão do torneio

- `/torneio/<id>/telao`: um `<h1>` (nome do torneio), regiões com título ("Caminho do torneio", "Classificação", a mesa em destaque). A tabela de classificação tem `<th scope>`.
- A mesa em destaque troca a cada 8 s: botão "Pausar a troca de mesas" (`aria-pressed`), WCAG 2.2.2. A barra de progresso e os pontos são decorativos (`aria-hidden`); a posição aparece em texto ("1 de 2"). Sem `aria-live`: o telão é visual e não deve encher o leitor de tela a cada troca.
- Vencedor da mesa: dourado + ícone + "Venceu" (só para leitor de tela no caminho, visível no destaque); quem perdeu, riscado. Cor não é a única pista.
- Caminho das rodadas rola para o lado: região com foco pelo teclado. "Tela cheia" é opcional (falha em silêncio onde o navegador não deixa).
- Sempre no tema escuro (`data-scheme="dark"`, novo nos tokens: área que usa as cores escuras qualquer que seja o tema); axe nos dois temas.
