import { directionsLinks, type Place } from '@boramarcar/core/places';
import { Linking, View } from 'react-native';
import { Button } from '@/components/ui';
import { t } from '@/lib/i18n';

const APPS = [
  ['google', 'Google Maps'],
  ['apple', 'Apple Maps'],
  ['waze', 'Waze'],
  ['osm', 'OpenStreetMap'],
] as const;

/**
 * Abrir o local nos apps de mapa (como no site): Google Maps, Apple Maps, Waze e OpenStreetMap,
 * pelas coordenadas ou, sem elas, pelo endereço. Cada botão diz no nome acessível para onde é a
 * rota.
 */
export function DirectionsLinks({ place }: { place: Place & { name: string } }) {
  const links = directionsLinks(place);
  if (!links) return null;
  return (
    <View
      accessibilityLabel={t('placesDirectionsTo', { name: place.name })}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
    >
      {APPS.map(([key, label]) => (
        <Button
          key={key}
          label={label}
          icon="directions"
          variant="secondary"
          accessibilityLabel={`${label} (${t('placesRouteTo', { name: place.name })})`}
          onPress={() => void Linking.openURL(links[key])}
        />
      ))}
    </View>
  );
}
