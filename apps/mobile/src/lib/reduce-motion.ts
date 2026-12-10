import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** "Reduzir movimento" do sistema ligado (acompanha a mudança com o app aberto). */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/**
 * "Reduzir movimento" agora, sem esperar (para decidir na hora, como no portal). Começa falso e
 * acompanha o sistema desde que o app abriu.
 */
let reduceNow = false;
void AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduceNow = v));
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => (reduceNow = v));
export const reduceMotionNow = () => reduceNow;
