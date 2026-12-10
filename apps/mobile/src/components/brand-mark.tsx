import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Logo } from '@/components/logo';
import { ManaOrb } from '@/components/mana-orb';
import { useActivity } from '@/lib/activity';

/** Atividade mais curta que isso não acorda o orbe (o mesmo atraso do site). */
const DELAY = 250;

/**
 * Logotipo com o orbe de mana (como no site): calmo, canaliza enquanto há pedidos à API em
 * andamento por mais de um instante, nas cores que a aura mostra na tela, mudando junto com ela. O orbe é decorativo; o logotipo tem o nome do app.
 */
export function BrandMark() {
  const active = useActivity();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setLate(true), DELAY);
    return () => {
      clearTimeout(id);
      setLate(false);
    };
  }, [active]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ margin: -6 }}>
        <ManaOrb state={active && late ? 'working' : 'idle'} size={36} followAura />
      </View>
      <Logo height={20} />
    </View>
  );
}
