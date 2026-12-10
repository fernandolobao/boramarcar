# Mesa equilibrada (17.4) — 10/12/2026

- **Aviso ao montar a mesa** (site e app): numa região viva (`aria-live="polite"` / `accessibilityLiveRegion`), que só anuncia quando a mesa fica desequilibrada. Ícone de aviso decorativo e o texto por extenso com os brackets ("o deck de Ana é bracket 4–5, e o resto da mesa vai de 1–2 a 3"); a cor não é a pista. A sugestão tem um botão "Usar Elfos" cujo nome acessível diz para quem ("Usar Elfos para Ana"). É só aviso: "Começar" continua liberado.
- **Fim da partida**: "A partida foi equilibrada? (opcional)" num grupo de escolha (`Choices`, rádio com nome) com a dica em texto; sem resposta, a partida é registrada do mesmo jeito. Fora das mesas de torneio.
- No site, o aviso entrou no teste do modo mesa com axe (sem violações). No app, conferido por tipos e lint; entra no ensaio do beta.
